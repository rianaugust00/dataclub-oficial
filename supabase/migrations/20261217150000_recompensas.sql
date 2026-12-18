-- Recompensas com cupom individual.
--   * o dono configura a recompensa antes de publicar; depois de publicada, o bloqueio já existente vale também aqui;
--   * cada resposta nova recebe um cupom, enquanto houver quantidade disponível;
--   * só o dono consulta e dá baixa, sempre pelo código. Ninguém lê a tabela direto: assim não dá para ligar um
--     cupom a uma resposta (o que revelaria, no balcão, o que aquela pessoa respondeu).

begin;

alter table public.pesquisas
  drop constraint pesquisas_recompensa_check,
  add constraint pesquisas_recompensa_check check (recompensa in ('nenhuma','cupom','voucher','desconto','codigo')),
  add column recompensa_nome text not null default '' check (length(recompensa_nome) <= 120),
  add column recompensa_descricao text not null default '' check (length(recompensa_descricao) <= 500),
  add column recompensa_local text not null default '' check (length(recompensa_local) <= 160),
  add column recompensa_validade date check (isfinite(recompensa_validade)),
  add column recompensa_quantidade integer check (recompensa_quantidade between 1 and 10000),
  add column recompensa_regras text not null default '' check (length(recompensa_regras) <= 1000);

grant update (recompensa_nome, recompensa_descricao, recompensa_local, recompensa_validade, recompensa_quantidade, recompensa_regras)
  on public.pesquisas to authenticated;

create function dataclub_private.validar_recompensa() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if old.publicada_em is null and new.publicada_em is not null and new.recompensa <> 'nenhuma' and (
    length(btrim(new.recompensa_nome)) = 0 or length(btrim(new.recompensa_local)) = 0
    or new.recompensa_quantidade is null or new.recompensa_validade is null
    -- O cupom precisa valer pelo menos até o fim da coleta.
    or new.recompensa_validade < (new.fim_em at time zone 'America/Sao_Paulo')::date
  ) then raise exception 'invalid_publication' using errcode='P0001'; end if;
  return new;
end; $$;
create trigger validar_recompensa_trg before update on public.pesquisas
  for each row execute function dataclub_private.validar_recompensa();

create table public.cupons (
  id uuid primary key default gen_random_uuid(),
  pesquisa_id uuid not null references public.pesquisas(id) on delete cascade,
  resposta_id uuid not null unique references public.respostas_pesquisa(id) on delete cascade,
  codigo text not null unique,
  criado_em timestamptz not null default clock_timestamp(),
  utilizado_em timestamptz
);
create index cupons_pesquisa on public.cupons(pesquisa_id);
alter table public.cupons enable row level security;
revoke all on public.cupons from public, anon, authenticated;

create function dataclub_private.emitir_cupom() returns trigger
language plpgsql security definer set search_path = '' as $$
declare r public.pesquisas; bytes bytea; novo text;
  -- Sem 0/O e 1/I/L, que se confundem quando o código é ditado ou digitado.
  alfabeto constant text := '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
begin
  select * into r from public.pesquisas where id=new.pesquisa_id;
  if r.recompensa = 'nenhuma' then return new; end if;
  -- Uma emissão por vez em cada pesquisa, para respostas simultâneas não passarem da quantidade.
  perform pg_advisory_xact_lock(hashtextextended(new.pesquisa_id::text, 0));
  if (select count(*) from public.cupons where pesquisa_id=r.id) >= r.recompensa_quantidade then return new; end if;
  loop
    bytes := decode(replace(gen_random_uuid()::text,'-',''),'hex');
    novo := 'DC-';
    -- Só os bytes totalmente aleatórios do UUID (os de índice 6 e 8 carregam versão e variante).
    for i in 0..7 loop
      novo := novo || substr(alfabeto, 1 + get_byte(bytes, (array[0,1,2,3,4,5,9,10])[i+1]) % length(alfabeto), 1);
    end loop;
    insert into public.cupons(pesquisa_id,resposta_id,codigo) values(r.id,new.id,novo) on conflict (codigo) do nothing;
    exit when found;
  end loop;
  return new;
end; $$;
create trigger emitir_cupom_trg after insert on public.respostas_pesquisa
  for each row execute function dataclub_private.emitir_cupom();

-- Participante: só quem tem o identificador aleatório do próprio envio recupera o cupom.
create function dataclub_private.cupom_do_envio(p_token uuid, p_envio uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare r public.pesquisas; resposta uuid; c public.cupons;
begin
  select * into r from public.pesquisas where token_publico=p_token and publicada_em is not null;
  if not found then return null; end if;
  select id into resposta from public.respostas_pesquisa where pesquisa_id=r.id and envio_id=p_envio;
  if not found or r.recompensa = 'nenhuma' then return null; end if;
  select * into c from public.cupons where resposta_id=resposta;
  if not found then return jsonb_build_object('code',null); end if;
  return jsonb_build_object('code',c.codigo,'name',r.recompensa_nome,'place',r.recompensa_local,
    'validUntil',r.recompensa_validade,'rules',r.recompensa_regras);
end; $$;

create function dataclub_private.situacao_cupom(p_codigo text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('code',c.codigo,'name',p.recompensa_nome,'research',p.nome,'rules',p.recompensa_regras,
    'validUntil',p.recompensa_validade,'usedAt',c.utilizado_em,
    'status',case when c.utilizado_em is not null then 'used'
      when p.recompensa_validade < (now() at time zone 'America/Sao_Paulo')::date then 'expired' else 'valid' end)
  from public.cupons c join public.pesquisas p on p.id=c.pesquisa_id
  where c.codigo=p_codigo and p.usuario_id=auth.uid();
$$;

create function dataclub_private.consultar_cupom(p_codigo text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_authorized' using errcode='42501'; end if;
  return dataclub_private.situacao_cupom(p_codigo);
end; $$;

-- A baixa é um único update condicionado: dois cliques ou dois caixas ao mesmo tempo não usam o cupom duas vezes.
create function dataclub_private.utilizar_cupom(p_codigo text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare baixados integer;
begin
  if auth.uid() is null then raise exception 'not_authorized' using errcode='42501'; end if;
  update public.cupons c set utilizado_em=clock_timestamp() from public.pesquisas p
    where p.id=c.pesquisa_id and p.usuario_id=auth.uid() and c.codigo=p_codigo and c.utilizado_em is null
      and p.recompensa_validade >= (now() at time zone 'America/Sao_Paulo')::date;
  get diagnostics baixados = row_count;
  if baixados = 1 then return dataclub_private.situacao_cupom(p_codigo) || jsonb_build_object('status','redeemed'); end if;
  return dataclub_private.situacao_cupom(p_codigo);
end; $$;

create function dataclub_private.resumo_cupons(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare r public.pesquisas;
begin
  select * into r from public.pesquisas where id=p_id and usuario_id=auth.uid();
  if not found then raise exception 'not_authorized' using errcode='42501'; end if;
  return (select jsonb_build_object('quantity',coalesce(r.recompensa_quantidade,0),'delivered',count(*),'used',count(utilizado_em))
    from public.cupons where pesquisa_id=p_id);
end; $$;

-- A página pública passa a anunciar a recompensa. Sem recompensa, o retorno é o mesmo de antes.
create or replace function dataclub_private.pesquisa_publica(p_token uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare r public.pesquisas; estado text; dados jsonb;
begin
  select * into r from public.pesquisas where token_publico=p_token and publicada_em is not null;
  if not found then return null; end if;
  estado := case when r.encerrada_em is not null or r.fim_em<=now() then 'closed'
    when coalesce(r.inicio_em,r.publicada_em)>now() then 'scheduled' else 'active' end;
  dados := jsonb_build_object('name',r.nome,'state',estado,'startsAt',coalesce(r.inicio_em,r.publicada_em),'endsAt',r.fim_em,
    'questions',case when estado='active' then r.perguntas else '[]'::jsonb end);
  if r.recompensa <> 'nenhuma' then
    dados := dados || jsonb_build_object('reward',jsonb_build_object('name',r.recompensa_nome,'description',r.recompensa_descricao,
      'place',r.recompensa_local,'validUntil',r.recompensa_validade,'rules',r.recompensa_regras,
      'available',(select count(*) from public.cupons where pesquisa_id=r.id) < r.recompensa_quantidade));
  end if;
  return dados;
end; $$;

-- A cópia leva a recompensa, menos a validade, que precisa ser escolhida de novo junto com as datas.
create or replace function dataclub_private.duplicar_pesquisa(p_id uuid, p_novo_id uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare r public.pesquisas;
begin
  if auth.uid() is null or p_novo_id is null or p_novo_id=p_id then raise exception 'not_authorized' using errcode='42501'; end if;
  select * into r from public.pesquisas where id=p_id and usuario_id=auth.uid();
  if not found then raise exception 'not_authorized' using errcode='42501'; end if;
  insert into public.pesquisas(id,usuario_id,tipo,objetivo,nome,empresa,publico,regiao,meta_respostas,contexto,decisoes,perguntas,status,
    recompensa,recompensa_nome,recompensa_descricao,recompensa_local,recompensa_quantidade,recompensa_regras)
  values(p_novo_id,auth.uid(),r.tipo,r.objetivo,left(r.nome,152)||' (cópia)',r.empresa,r.publico,r.regiao,r.meta_respostas,r.contexto,r.decisoes,r.perguntas,'questionario',
    r.recompensa,r.recompensa_nome,r.recompensa_descricao,r.recompensa_local,r.recompensa_quantidade,r.recompensa_regras)
  on conflict (id) do nothing;
  if not exists(select 1 from public.pesquisas where id=p_novo_id and usuario_id=auth.uid()) then raise exception 'not_authorized' using errcode='42501'; end if;
  return p_novo_id;
end; $$;

create function public.cupom_do_envio(p_token uuid,p_envio uuid) returns jsonb language sql stable security invoker set search_path='' as $$ select dataclub_private.cupom_do_envio(p_token,p_envio) $$;
create function public.consultar_cupom(p_codigo text) returns jsonb language sql stable security invoker set search_path='' as $$ select dataclub_private.consultar_cupom(p_codigo) $$;
create function public.utilizar_cupom(p_codigo text) returns jsonb language sql security invoker set search_path='' as $$ select dataclub_private.utilizar_cupom(p_codigo) $$;
create function public.resumo_cupons(p_id uuid) returns jsonb language sql stable security invoker set search_path='' as $$ select dataclub_private.resumo_cupons(p_id) $$;

revoke all on function dataclub_private.validar_recompensa(), dataclub_private.emitir_cupom(), dataclub_private.situacao_cupom(text),
  dataclub_private.cupom_do_envio(uuid,uuid), dataclub_private.consultar_cupom(text), dataclub_private.utilizar_cupom(text), dataclub_private.resumo_cupons(uuid)
  from public, anon, authenticated;
grant execute on function dataclub_private.cupom_do_envio(uuid,uuid) to anon, authenticated;
grant execute on function dataclub_private.consultar_cupom(text), dataclub_private.utilizar_cupom(text), dataclub_private.resumo_cupons(uuid) to authenticated;
revoke all on function public.cupom_do_envio(uuid,uuid), public.consultar_cupom(text), public.utilizar_cupom(text), public.resumo_cupons(uuid)
  from public, anon, authenticated;
grant execute on function public.cupom_do_envio(uuid,uuid) to anon, authenticated;
grant execute on function public.consultar_cupom(text), public.utilizar_cupom(text), public.resumo_cupons(uuid) to authenticated;

commit;
