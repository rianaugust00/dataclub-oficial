begin;
create table public.analises_pesquisa (
  pesquisa_id uuid primary key references public.pesquisas(id) on delete cascade,
  usuario_id uuid not null references auth.users(id) on delete cascade,
  status text not null check(status in ('gerando','pronta','falhou')),
  execucao_id uuid not null,
  iniciada_em timestamptz not null default now(),
  concluida_em timestamptz,
  total_respostas integer not null check(total_respostas>0),
  incluir_texto boolean not null default false,
  eh_teste boolean not null default false,
  modelo text,
  relatorio jsonb,
  evidencias jsonb,
  cobertura jsonb,
  check(relatorio is null or (jsonb_typeof(relatorio)='object' and octet_length(relatorio::text)<=100000)),
  check(evidencias is null or (jsonb_typeof(evidencias)='array' and octet_length(evidencias::text)<=200000)),
  check(cobertura is null or (jsonb_typeof(cobertura)='object' and octet_length(cobertura::text)<=2000)),
  check(status<>'pronta' or (relatorio is not null and evidencias is not null and concluida_em is not null))
);
-- A política de leitura filtra por usuario_id, e a exclusão de conta percorre esta chave estrangeira.
create index analises_pesquisa_usuario_idx on public.analises_pesquisa(usuario_id);
alter table public.analises_pesquisa enable row level security;
revoke all on public.analises_pesquisa from public,anon,authenticated;
grant select on public.analises_pesquisa to authenticated;
create policy "Donos leem suas análises" on public.analises_pesquisa for select to authenticated
  using(usuario_id=(select auth.uid()));

-- Retorno: { status: 'pronta' | 'ocupada' | 'iniciada', execucao, total, uso }.
-- "uso" é o id do registro em usos_ia, para o app informar modelo e tokens depois da chamada.
create function dataclub_private.iniciar_analise(p_id uuid,p_texto boolean,p_teste boolean,p_modelo text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare r public.pesquisas; a public.analises_pesquisa; n integer; exec_id uuid; uso uuid;
begin
  if auth.uid() is null then raise exception 'not_authorized' using errcode='42501'; end if;
  select * into r from public.pesquisas where id=p_id and usuario_id=auth.uid() for update;
  if not found then raise exception 'not_authorized' using errcode='42501'; end if;
  if r.publicada_em is null or (r.encerrada_em is null and r.fim_em>clock_timestamp()) then raise exception 'not_closed' using errcode='P0001'; end if;
  select * into a from public.analises_pesquisa where pesquisa_id=p_id;
  if found then
    if a.status='pronta' then return jsonb_build_object('status','pronta'); end if;
    if a.status='gerando' and a.iniciada_em>clock_timestamp()-interval '3 minutes' then return jsonb_build_object('status','ocupada'); end if;
  end if;
  select count(*) into n from public.respostas_pesquisa where pesquisa_id=p_id;
  if n=0 then raise exception 'no_responses' using errcode='P0001'; end if;
  -- Compartilha o limite persistente de 10 usos de IA por hora por conta.
  insert into public.usos_ia(usuario_id,tipo,modelo) values(auth.uid(),'analise',left(p_modelo,160)) returning id into uso;
  exec_id:=gen_random_uuid();
  insert into public.analises_pesquisa(pesquisa_id,usuario_id,status,execucao_id,total_respostas,incluir_texto,eh_teste)
    values(p_id,auth.uid(),'gerando',exec_id,n,coalesce(p_texto,false),coalesce(p_teste,false))
    on conflict(pesquisa_id) do update set status='gerando',execucao_id=exec_id,iniciada_em=clock_timestamp(),concluida_em=null,
      total_respostas=n,incluir_texto=coalesce(p_texto,false),eh_teste=coalesce(p_teste,false),relatorio=null,evidencias=null,cobertura=null,modelo=null;
  return jsonb_build_object('status','iniciada','execucao',exec_id,'total',n,'uso',uso);
end; $$;

create function dataclub_private.concluir_analise(p_id uuid,p_execucao uuid,p_relatorio jsonb,p_evidencias jsonb,p_cobertura jsonb,p_modelo text) returns boolean
language plpgsql security definer set search_path='' as $$
declare alteradas integer;
begin
  if auth.uid() is null then raise exception 'not_authorized' using errcode='42501'; end if;
  if p_modelo is not null and length(p_modelo)>160 then raise exception 'invalid_model'; end if;
  update public.analises_pesquisa set status=case when p_relatorio is null then 'falhou' else 'pronta' end,
    relatorio=p_relatorio,evidencias=p_evidencias,cobertura=p_cobertura,modelo=p_modelo,concluida_em=clock_timestamp()
    where pesquisa_id=p_id and usuario_id=auth.uid() and execucao_id=p_execucao and status='gerando';
  get diagnostics alteradas=row_count;
  return alteradas=1;
end; $$;

create function public.iniciar_analise(p_id uuid,p_texto boolean,p_teste boolean,p_modelo text) returns jsonb
language sql security invoker set search_path='' as $$ select dataclub_private.iniciar_analise(p_id,p_texto,p_teste,p_modelo) $$;
create function public.concluir_analise(p_id uuid,p_execucao uuid,p_relatorio jsonb,p_evidencias jsonb,p_cobertura jsonb,p_modelo text) returns boolean
language sql security invoker set search_path='' as $$ select dataclub_private.concluir_analise(p_id,p_execucao,p_relatorio,p_evidencias,p_cobertura,p_modelo) $$;
revoke all on function dataclub_private.iniciar_analise(uuid,boolean,boolean,text),dataclub_private.concluir_analise(uuid,uuid,jsonb,jsonb,jsonb,text),public.iniciar_analise(uuid,boolean,boolean,text),public.concluir_analise(uuid,uuid,jsonb,jsonb,jsonb,text) from public,anon,authenticated;
grant execute on function dataclub_private.iniciar_analise(uuid,boolean,boolean,text),dataclub_private.concluir_analise(uuid,uuid,jsonb,jsonb,jsonb,text),public.iniciar_analise(uuid,boolean,boolean,text),public.concluir_analise(uuid,uuid,jsonb,jsonb,jsonb,text) to authenticated;
commit;
