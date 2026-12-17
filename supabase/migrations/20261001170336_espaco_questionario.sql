begin;

alter table public.pesquisas
  add column nome text not null default '' check (char_length(nome) <= 160),
  add column empresa text not null default '' check (char_length(empresa) <= 160),
  add column publico text not null default '' check (char_length(publico) <= 500),
  add column regiao text not null default '' check (char_length(regiao) <= 160),
  add column meta_respostas integer check (meta_respostas between 1 and 1000000),
  add column contexto text not null default '' check (char_length(contexto) <= 2000),
  add column decisoes text not null default '' check (char_length(decisoes) <= 1000),
  add column perguntas jsonb not null default '[]'::jsonb,
  add column revisao integer not null default 0;

alter table public.pesquisas drop constraint pesquisas_status_check;
alter table public.pesquisas add constraint pesquisas_status_check check (status in ('rascunho', 'questionario'));

-- Estrutura de cada pergunta: id, title, type (single|multiple|scale|text), required, options.
-- Essas chaves dentro do JSON são um contrato compartilhado com o app e com a IA; não são colunas.
create function public.perguntas_validas(itens jsonb)
returns boolean language plpgsql immutable set search_path = '' as $$
declare item jsonb; opcao jsonb; ids text[] := '{}';
begin
  if jsonb_typeof(itens) is distinct from 'array' then return false; end if;
  if jsonb_array_length(itens) > 30 then return false; end if;
  for item in select value from jsonb_array_elements(itens) loop
    if jsonb_typeof(item) is distinct from 'object'
      or jsonb_typeof(item->'id') is distinct from 'string'
      or coalesce(item->>'id', '') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
      or (item->>'id') = any(ids)
      or jsonb_typeof(item->'title') is distinct from 'string'
      or char_length(item->>'title') > 500
      or coalesce(item->>'type', '') not in ('single','multiple','scale','text')
      or jsonb_typeof(item->'required') is distinct from 'boolean'
      or jsonb_typeof(item->'options') is distinct from 'array'
    then return false; end if;
    ids := array_append(ids, item->>'id');
    if jsonb_array_length(item->'options') > 10 then return false; end if;
    if item->>'type' in ('scale','text') and jsonb_array_length(item->'options') <> 0 then return false; end if;
    for opcao in select value from jsonb_array_elements(item->'options') loop
      if jsonb_typeof(opcao) is distinct from 'string' or char_length(opcao #>> '{}') > 200 then return false; end if;
    end loop;
  end loop;
  return true;
end;
$$;
revoke all on function public.perguntas_validas(jsonb) from public, anon;
grant execute on function public.perguntas_validas(jsonb) to authenticated;
alter table public.pesquisas add constraint pesquisas_perguntas_validas check (public.perguntas_validas(perguntas));

-- As políticas de dono existentes continuam protegendo todas as colunas novas.
grant update (nome, empresa, publico, regiao, meta_respostas, contexto, decisoes, perguntas, status)
  on public.pesquisas to authenticated;

create or replace function public.definir_atualizado_em()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.atualizado_em = now();
  new.revisao = old.revisao + 1;
  return new;
end;
$$;

-- Registro de cada uso de IA (gerar, revisar, analisar). Serve a dois propósitos:
-- 1) limite persistente por conta (10 por hora); 2) acompanhar custo por tipo, modelo e tokens.
create table public.usos_ia (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references auth.users(id) on delete cascade,
  tipo text not null check (tipo in ('geracao', 'revisao', 'analise')),
  modelo text check (modelo is null or char_length(modelo) <= 160),
  tokens_entrada integer check (tokens_entrada is null or tokens_entrada >= 0),
  tokens_saida integer check (tokens_saida is null or tokens_saida >= 0),
  criado_em timestamptz not null default now()
);
create index usos_ia_usuario_tempo_idx on public.usos_ia(usuario_id, criado_em);
alter table public.usos_ia enable row level security;
revoke all on public.usos_ia from anon, authenticated;
grant select on public.usos_ia to authenticated;
grant insert (usuario_id, tipo, modelo) on public.usos_ia to authenticated;
-- Os tokens são informados depois da resposta do provedor; o dono só altera os próprios registros.
grant update (tokens_entrada, tokens_saida) on public.usos_ia to authenticated;
create policy "Donos leem seus usos de IA" on public.usos_ia
  for select to authenticated using ((select auth.uid()) = usuario_id);
create policy "Donos registram seus usos de IA" on public.usos_ia
  for insert to authenticated with check ((select auth.uid()) = usuario_id);
create policy "Donos informam tokens dos seus usos de IA" on public.usos_ia
  for update to authenticated using ((select auth.uid()) = usuario_id)
  with check ((select auth.uid()) = usuario_id);

create function public.limitar_uso_ia()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  if auth.uid() is null or new.usuario_id <> auth.uid() then
    raise exception 'Not authorized' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(new.usuario_id::text, 0));
  if (select count(*) from public.usos_ia
      where usuario_id = new.usuario_id and criado_em > now() - interval '1 hour') >= 10 then
    raise exception 'Generation limit reached' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
revoke all on function public.limitar_uso_ia() from public, anon;
create trigger limitar_uso_ia_trg before insert on public.usos_ia
  for each row execute function public.limitar_uso_ia();

commit;
