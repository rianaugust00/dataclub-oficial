begin;

create schema if not exists dataclub_private;
revoke all on schema dataclub_private from public;
grant usage on schema dataclub_private to anon, authenticated;

alter table public.pesquisas
  add column token_publico uuid unique,
  add column publicada_em timestamptz,
  add column encerrada_em timestamptz;
alter table public.pesquisas drop constraint pesquisas_status_check;
alter table public.pesquisas add constraint pesquisas_status_check
  check (status in ('rascunho','questionario','configuracao','publicada'));
alter table public.pesquisas add constraint pesquisas_estado_publicacao check (
  (status = 'publicada' and token_publico is not null and publicada_em is not null and fim_em is not null)
  or (status <> 'publicada' and token_publico is null and publicada_em is null and encerrada_em is null)
);

create function dataclub_private.perguntas_prontas(itens jsonb) returns boolean
language plpgsql immutable security invoker set search_path = '' as $$
declare q jsonb;
begin
  if not public.perguntas_validas(itens) or jsonb_array_length(itens) = 0 then return false; end if;
  for q in select value from jsonb_array_elements(itens) loop
    if length(btrim(q->>'title')) = 0 then return false; end if;
    if q->>'type' in ('single','multiple') then
      if jsonb_array_length(q->'options') < 2
        or exists(select 1 from jsonb_array_elements_text(q->'options') o where length(btrim(o)) = 0)
        or (select count(distinct lower(btrim(o))) from jsonb_array_elements_text(q->'options') o) <> jsonb_array_length(q->'options')
      then return false; end if;
    end if;
  end loop;
  return true;
end; $$;

create function dataclub_private.proteger_publicacao() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    -- Exclusão em cascata (por exemplo, remoção da conta do dono) roda dentro do gatilho de integridade
    -- referencial (profundidade maior que 1). Nesse caso a pesquisa sai junto com a conta.
    if pg_trigger_depth() > 1 then return old; end if;
    if old.publicada_em is not null then raise exception 'published_locked' using errcode='P0001'; end if;
    return old;
  end if;
  if old.publicada_em is not null then
    if (to_jsonb(new) - array['atualizado_em','revisao','encerrada_em']) is distinct from
      (to_jsonb(old) - array['atualizado_em','revisao','encerrada_em'])
      or (old.encerrada_em is not null and new.encerrada_em is distinct from old.encerrada_em)
      or (new.encerrada_em is distinct from old.encerrada_em and
        (new.encerrada_em is null or new.encerrada_em < old.publicada_em or new.encerrada_em > clock_timestamp()))
    then raise exception 'published_locked' using errcode='P0001'; end if;
  elsif new.publicada_em is not null then
    if new.status <> 'publicada' or length(btrim(new.nome)) = 0 or length(btrim(new.publico)) = 0
      or not dataclub_private.perguntas_prontas(new.perguntas)
      or new.fim_em is null or new.fim_em <= clock_timestamp()
      or (new.inicio_modo='agendado' and (new.inicio_em is null or new.inicio_em <= clock_timestamp()))
    then raise exception 'invalid_publication' using errcode='P0001'; end if;
  end if;
  return new;
end; $$;
create trigger proteger_publicacao_trg before update or delete on public.pesquisas
  for each row execute function dataclub_private.proteger_publicacao();

create table public.respostas_pesquisa (
  id uuid primary key default gen_random_uuid(),
  pesquisa_id uuid not null references public.pesquisas(id) on delete cascade,
  envio_id uuid not null,
  respostas jsonb not null check (jsonb_typeof(respostas)='object' and octet_length(respostas::text)<=100000),
  criado_em timestamptz not null default clock_timestamp(),
  unique (pesquisa_id, envio_id)
);
create index respostas_pesquisa_pagina on public.respostas_pesquisa(pesquisa_id,criado_em desc,id);
alter table public.respostas_pesquisa enable row level security;
revoke all on public.respostas_pesquisa from public, anon, authenticated;
grant select on public.respostas_pesquisa to authenticated;
create policy "Donos leem as respostas" on public.respostas_pesquisa for select to authenticated
using (exists(select 1 from public.pesquisas p where p.id=pesquisa_id and p.usuario_id=(select auth.uid())));

-- As funções com security definer cruzam as permissões por coluna e a RLS para operações estreitas.
-- Esquema privado, search_path vazio, checagem explícita do dono e wrappers públicos mínimos.
create function dataclub_private.publicar_pesquisa(p_id uuid, p_revisao integer) returns uuid
language plpgsql security definer set search_path = '' as $$
declare r public.pesquisas; token uuid;
begin
  if auth.uid() is null then raise exception 'not_authorized' using errcode='42501'; end if;
  select * into r from public.pesquisas where id=p_id and usuario_id=auth.uid() for update;
  if not found then raise exception 'not_authorized' using errcode='42501'; end if;
  if r.publicada_em is not null then return r.token_publico; end if;
  if r.revisao <> p_revisao or p_revisao is null then raise exception 'stale_revision' using errcode='P0001'; end if;
  token := gen_random_uuid();
  update public.pesquisas set status='publicada',token_publico=token,publicada_em=clock_timestamp() where id=p_id;
  return token;
end; $$;

create function dataclub_private.encerrar_pesquisa(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not exists(select 1 from public.pesquisas where id=p_id and usuario_id=auth.uid() and publicada_em is not null)
  then raise exception 'not_authorized' using errcode='42501'; end if;
  update public.pesquisas set encerrada_em=clock_timestamp() where id=p_id and usuario_id=auth.uid() and encerrada_em is null;
end; $$;

create function dataclub_private.duplicar_pesquisa(p_id uuid, p_novo_id uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare r public.pesquisas;
begin
  if auth.uid() is null or p_novo_id is null or p_novo_id=p_id then raise exception 'not_authorized' using errcode='42501'; end if;
  select * into r from public.pesquisas where id=p_id and usuario_id=auth.uid();
  if not found then raise exception 'not_authorized' using errcode='42501'; end if;
  insert into public.pesquisas(id,usuario_id,tipo,objetivo,nome,empresa,publico,regiao,meta_respostas,contexto,decisoes,perguntas,status)
  values(p_novo_id,auth.uid(),r.tipo,r.objetivo,left(r.nome,152)||' (cópia)',r.empresa,r.publico,r.regiao,r.meta_respostas,r.contexto,r.decisoes,r.perguntas,'questionario')
  on conflict (id) do nothing;
  if not exists(select 1 from public.pesquisas where id=p_novo_id and usuario_id=auth.uid()) then raise exception 'not_authorized' using errcode='42501'; end if;
  return p_novo_id;
end; $$;

-- A participação anônima é intencional: quem tem o token público, imprevisível, recebe apenas a projeção
-- abaixo e pode enviar respostas validadas, sem alterar nada. Nenhum dado privado é exposto.
create function dataclub_private.pesquisa_publica(p_token uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare r public.pesquisas; estado text;
begin
  select * into r from public.pesquisas where token_publico=p_token and publicada_em is not null;
  if not found then return null; end if;
  estado := case when r.encerrada_em is not null or r.fim_em<=now() then 'closed'
    when coalesce(r.inicio_em,r.publicada_em)>now() then 'scheduled' else 'active' end;
  return jsonb_build_object('name',r.nome,'state',estado,'startsAt',coalesce(r.inicio_em,r.publicada_em),'endsAt',r.fim_em,
    'questions',case when estado='active' then r.perguntas else '[]'::jsonb end);
end; $$;

create function dataclub_private.enviar_resposta(p_token uuid,p_envio uuid,p_respostas jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare r public.pesquisas; q jsonb; a jsonb; item jsonb; recibo uuid; chave text;
begin
  if p_envio is null or p_respostas is null or jsonb_typeof(p_respostas)<>'object' or octet_length(p_respostas::text)>100000
  then raise exception 'invalid_answers' using errcode='P0001'; end if;
  -- O bloqueio compartilhado serializa contra encerramento/edição sem serializar participantes diferentes.
  select * into r from public.pesquisas where token_publico=p_token and publicada_em is not null for share;
  if not found then raise exception 'unavailable' using errcode='P0001'; end if;
  select id into recibo from public.respostas_pesquisa where pesquisa_id=r.id and envio_id=p_envio;
  if found then return recibo; end if;
  if r.encerrada_em is not null or r.fim_em<=clock_timestamp() or coalesce(r.inicio_em,r.publicada_em)>clock_timestamp()
  then raise exception 'unavailable' using errcode='P0001'; end if;
  for chave in select jsonb_object_keys(p_respostas) loop
    if not exists(select 1 from jsonb_array_elements(r.perguntas) as pergunta where pergunta->>'id'=chave)
    then raise exception 'invalid_answers' using errcode='P0001'; end if;
  end loop;
  for q in select value from jsonb_array_elements(r.perguntas) loop
    a := p_respostas->(q->>'id');
    if a is null then
      if (q->>'required')::boolean then raise exception 'required_answer' using errcode='P0001'; end if;
      continue;
    end if;
    if q->>'type'='text' then
      if jsonb_typeof(a)<>'string' or length(btrim(a #>> '{}'))=0 or length(a #>> '{}')>2000
      then raise exception 'invalid_answers' using errcode='P0001'; end if;
    elsif q->>'type'='scale' then
      if jsonb_typeof(a)<>'number' or a::text not in ('1','2','3','4','5') then raise exception 'invalid_answers' using errcode='P0001'; end if;
    elsif q->>'type'='single' then
      if jsonb_typeof(a)<>'string' or not (q->'options' @> jsonb_build_array(a)) then raise exception 'invalid_answers' using errcode='P0001'; end if;
    else
      if jsonb_typeof(a)<>'array' then raise exception 'invalid_answers' using errcode='P0001'; end if;
      if jsonb_array_length(a)=0 or jsonb_array_length(a)>10 or
        (select count(distinct value) from jsonb_array_elements(a))<>jsonb_array_length(a)
      then raise exception 'invalid_answers' using errcode='P0001'; end if;
      for item in select value from jsonb_array_elements(a) loop
        if jsonb_typeof(item)<>'string' or not (q->'options' @> jsonb_build_array(item)) then raise exception 'invalid_answers' using errcode='P0001'; end if;
      end loop;
    end if;
  end loop;
  insert into public.respostas_pesquisa(pesquisa_id,envio_id,respostas) values(r.id,p_envio,p_respostas)
    on conflict(pesquisa_id,envio_id) do nothing returning id into recibo;
  if recibo is null then select id into recibo from public.respostas_pesquisa where pesquisa_id=r.id and envio_id=p_envio; end if;
  return recibo;
end; $$;

create function public.publicar_pesquisa(p_id uuid,p_revisao integer) returns uuid language sql security invoker set search_path='' as $$ select dataclub_private.publicar_pesquisa(p_id,p_revisao) $$;
create function public.encerrar_pesquisa(p_id uuid) returns void language sql security invoker set search_path='' as $$ select dataclub_private.encerrar_pesquisa(p_id) $$;
create function public.duplicar_pesquisa(p_id uuid,p_novo_id uuid) returns uuid language sql security invoker set search_path='' as $$ select dataclub_private.duplicar_pesquisa(p_id,p_novo_id) $$;
create function public.pesquisa_publica(p_token uuid) returns jsonb language sql stable security invoker set search_path='' as $$ select dataclub_private.pesquisa_publica(p_token) $$;
create function public.enviar_resposta(p_token uuid,p_envio uuid,p_respostas jsonb) returns uuid language sql security invoker set search_path='' as $$ select dataclub_private.enviar_resposta(p_token,p_envio,p_respostas) $$;

-- A agregação usa as permissões de quem chama e considera todas as respostas, não só uma página.
-- Formato do resultado: { total, questions: { <id>: { answered, counts: [{ label, count }] } } }.
create function public.resultados_pesquisa(p_id uuid) returns jsonb
language plpgsql stable security invoker set search_path='' as $$
declare r public.pesquisas; q jsonb; opcao jsonb; opcoes jsonb; n bigint; respondidas bigint; total bigint; contagens jsonb; resultado jsonb := '{}'::jsonb;
begin
  if auth.uid() is null then raise exception 'not_authorized' using errcode='42501'; end if;
  select * into r from public.pesquisas where id=p_id and usuario_id=auth.uid();
  if not found then raise exception 'not_authorized' using errcode='42501'; end if;
  select count(*) into total from public.respostas_pesquisa where pesquisa_id=p_id;
  for q in select value from jsonb_array_elements(r.perguntas) loop
    select count(*) into respondidas from public.respostas_pesquisa where pesquisa_id=p_id and respostas ? (q->>'id');
    contagens := '[]'::jsonb;
    opcoes := case when q->>'type'='scale' then '[1,2,3,4,5]'::jsonb else q->'options' end;
    for opcao in select value from jsonb_array_elements(opcoes) loop
      select count(*) into n from public.respostas_pesquisa where pesquisa_id=p_id and
        case when q->>'type'='multiple' then respostas->(q->>'id') @> jsonb_build_array(opcao) else respostas->(q->>'id')=opcao end;
      contagens := contagens || jsonb_build_array(jsonb_build_object('label',opcao #>> '{}','count',n));
    end loop;
    resultado := resultado || jsonb_build_object(q->>'id',jsonb_build_object('answered',respondidas,'counts',contagens));
  end loop;
  return jsonb_build_object('total',total,'questions',resultado);
end; $$;

revoke all on all functions in schema dataclub_private from public, anon, authenticated;
grant execute on function dataclub_private.perguntas_prontas(jsonb) to authenticated;
grant execute on function dataclub_private.publicar_pesquisa(uuid,integer),dataclub_private.encerrar_pesquisa(uuid),dataclub_private.duplicar_pesquisa(uuid,uuid) to authenticated;
grant execute on function dataclub_private.pesquisa_publica(uuid),dataclub_private.enviar_resposta(uuid,uuid,jsonb) to anon,authenticated;
revoke all on function public.publicar_pesquisa(uuid,integer),public.encerrar_pesquisa(uuid),public.duplicar_pesquisa(uuid,uuid),public.resultados_pesquisa(uuid) from public,anon,authenticated;
grant execute on function public.publicar_pesquisa(uuid,integer),public.encerrar_pesquisa(uuid),public.duplicar_pesquisa(uuid,uuid),public.resultados_pesquisa(uuid) to authenticated;
revoke all on function public.pesquisa_publica(uuid),public.enviar_resposta(uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.pesquisa_publica(uuid),public.enviar_resposta(uuid,uuid,jsonb) to anon,authenticated;
commit;
