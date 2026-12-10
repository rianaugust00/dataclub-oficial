begin;
create table public.research_analyses (
  research_id uuid primary key references public.pesquisas(id) on delete cascade,
  user_id uuid not null references auth.users(id),
  status text not null check(status in ('generating','ready','failed')),
  run_id uuid not null,
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  response_count integer not null check(response_count>0),
  include_text boolean not null default false,
  is_test boolean not null default false,
  model text,
  report jsonb,
  evidence jsonb,
  coverage jsonb,
  check(report is null or (jsonb_typeof(report)='object' and octet_length(report::text)<=100000)),
  check(evidence is null or (jsonb_typeof(evidence)='array' and octet_length(evidence::text)<=200000)),
  check(coverage is null or (jsonb_typeof(coverage)='object' and octet_length(coverage::text)<=2000)),
  check(status<>'ready' or (report is not null and evidence is not null and completed_at is not null))
);
alter table public.research_analyses enable row level security;
revoke all on public.research_analyses from public,anon,authenticated;
grant select on public.research_analyses to authenticated;
create policy "Owners read analyses" on public.research_analyses for select to authenticated
  using(user_id=(select auth.uid()));

create function dataclub_private.begin_analysis(p_id uuid,p_text boolean,p_test boolean) returns jsonb
language plpgsql security definer set search_path='' as $$
declare r public.pesquisas; a public.research_analyses; n integer; run uuid;
begin
  if auth.uid() is null then raise exception 'not_authorized' using errcode='42501'; end if;
  select * into r from public.pesquisas where id=p_id and user_id=auth.uid() for update;
  if not found then raise exception 'not_authorized' using errcode='42501'; end if;
  if r.published_at is null or (r.closed_at is null and r.fim_em>clock_timestamp()) then raise exception 'not_closed' using errcode='P0001'; end if;
  select * into a from public.research_analyses where research_id=p_id;
  if found then
    if a.status='ready' then return jsonb_build_object('status','ready'); end if;
    if a.status='generating' and a.started_at>clock_timestamp()-interval '3 minutes' then return jsonb_build_object('status','busy'); end if;
  end if;
  select count(*) into n from public.research_responses where research_id=p_id;
  if n=0 then raise exception 'no_responses' using errcode='P0001'; end if;
  -- Shares the existing persistent 10/hour generation budget per account.
  insert into public.research_ai_requests(user_id) values(auth.uid());
  run:=gen_random_uuid();
  insert into public.research_analyses(research_id,user_id,status,run_id,response_count,include_text,is_test)
    values(p_id,auth.uid(),'generating',run,n,coalesce(p_text,false),coalesce(p_test,false))
    on conflict(research_id) do update set status='generating',run_id=run,started_at=clock_timestamp(),completed_at=null,
      response_count=n,include_text=coalesce(p_text,false),is_test=coalesce(p_test,false),report=null,evidence=null,coverage=null,model=null;
  return jsonb_build_object('status','started','run',run,'count',n);
end; $$;

create function dataclub_private.finish_analysis(p_id uuid,p_run uuid,p_report jsonb,p_evidence jsonb,p_coverage jsonb,p_model text) returns boolean
language plpgsql security definer set search_path='' as $$
declare changed integer;
begin
  if auth.uid() is null then raise exception 'not_authorized' using errcode='42501'; end if;
  if p_model is not null and length(p_model)>160 then raise exception 'invalid_model'; end if;
  update public.research_analyses set status=case when p_report is null then 'failed' else 'ready' end,
    report=p_report,evidence=p_evidence,coverage=p_coverage,model=p_model,completed_at=clock_timestamp()
    where research_id=p_id and user_id=auth.uid() and run_id=p_run and status='generating';
  get diagnostics changed=row_count;
  return changed=1;
end; $$;

create function public.begin_analysis(p_id uuid,p_text boolean,p_test boolean) returns jsonb
language sql security invoker set search_path='' as $$ select dataclub_private.begin_analysis(p_id,p_text,p_test) $$;
create function public.finish_analysis(p_id uuid,p_run uuid,p_report jsonb,p_evidence jsonb,p_coverage jsonb,p_model text) returns boolean
language sql security invoker set search_path='' as $$ select dataclub_private.finish_analysis(p_id,p_run,p_report,p_evidence,p_coverage,p_model) $$;
revoke all on function dataclub_private.begin_analysis(uuid,boolean,boolean),dataclub_private.finish_analysis(uuid,uuid,jsonb,jsonb,jsonb,text),public.begin_analysis(uuid,boolean,boolean),public.finish_analysis(uuid,uuid,jsonb,jsonb,jsonb,text) from public,anon,authenticated;
grant execute on function dataclub_private.begin_analysis(uuid,boolean,boolean),dataclub_private.finish_analysis(uuid,uuid,jsonb,jsonb,jsonb,text),public.begin_analysis(uuid,boolean,boolean),public.finish_analysis(uuid,uuid,jsonb,jsonb,jsonb,text) to authenticated;
commit;
