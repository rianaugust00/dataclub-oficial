-- Limites de proteção na coleta pública (rota anônima, qualquer pessoa com o link pode chamar):
--   * rate_limited:   no máximo 120 respostas por minuto em cada pesquisa;
--   * response_limit: no máximo 10.000 respostas por pesquisa.
-- Sem eles, um script poderia encher a pesquisa de lixo e esgotar o armazenamento do banco.
-- As contagens usam o índice respostas_pesquisa_pagina (pesquisa_id, criado_em). As permissões da função não
-- mudam: create or replace preserva os grants.

create or replace function dataclub_private.enviar_resposta(p_token uuid,p_envio uuid,p_respostas jsonb) returns uuid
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
  -- Proteção contra abuso do link público: limite de ritmo e de volume por pesquisa.
  -- A repetição de um envio já registrado (acima) continua devolvendo o recibo, mesmo com o limite ativo.
  if (select count(*) from public.respostas_pesquisa where pesquisa_id=r.id and criado_em>clock_timestamp()-interval '1 minute')>=120
  then raise exception 'rate_limited' using errcode='P0001'; end if;
  if (select count(*) from public.respostas_pesquisa where pesquisa_id=r.id)>=10000
  then raise exception 'response_limit' using errcode='P0001'; end if;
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
