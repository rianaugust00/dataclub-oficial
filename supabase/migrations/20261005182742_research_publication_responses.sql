  begin;

  create schema if not exists dataclub_private;
  revoke all on schema dataclub_private from public;
  grant usage on schema dataclub_private to anon, authenticated;

  alter table public.pesquisas
    add column public_token uuid unique,
    add column published_at timestamptz,
    add column closed_at timestamptz;
  alter table public.pesquisas drop constraint pesquisas_status_check;
  alter table public.pesquisas add constraint pesquisas_status_check
    check (status in ('rascunho','questionario','configuracao','publicada'));
  alter table public.pesquisas add constraint pesquisas_publication_state check (
    (status = 'publicada' and public_token is not null and published_at is not null and fim_em is not null)
    or (status <> 'publicada' and public_token is null and published_at is null and closed_at is null)
  );

  create function dataclub_private.ready_questions(items jsonb) returns boolean
  language plpgsql immutable security invoker set search_path = '' as $$
  declare q jsonb;
  begin
    if not public.valid_research_questions(items) or jsonb_array_length(items) = 0 then return false; end if;
    for q in select value from jsonb_array_elements(items) loop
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

  create function dataclub_private.guard_publication() returns trigger
  language plpgsql security invoker set search_path = '' as $$
  begin
    if tg_op = 'DELETE' then
      if old.published_at is not null then raise exception 'published_locked' using errcode='P0001'; end if;
      return old;
    end if;
    if old.published_at is not null then
      if (to_jsonb(new) - array['updated_at','revision','closed_at']) is distinct from
        (to_jsonb(old) - array['updated_at','revision','closed_at'])
        or (old.closed_at is not null and new.closed_at is distinct from old.closed_at)
        or (new.closed_at is distinct from old.closed_at and
          (new.closed_at is null or new.closed_at < old.published_at or new.closed_at > clock_timestamp()))
      then raise exception 'published_locked' using errcode='P0001'; end if;
    elsif new.published_at is not null then
      if new.status <> 'publicada' or length(btrim(new.nome)) = 0 or length(btrim(new.publico)) = 0
        or not dataclub_private.ready_questions(new.perguntas)
        or new.fim_em is null or new.fim_em <= clock_timestamp()
        or (new.inicio_modo='scheduled' and (new.inicio_em is null or new.inicio_em <= clock_timestamp()))
      then raise exception 'invalid_publication' using errcode='P0001'; end if;
    end if;
    return new;
  end; $$;
  create trigger guard_research_publication before update or delete on public.pesquisas
    for each row execute function dataclub_private.guard_publication();

  create table public.research_responses (
    id uuid primary key default gen_random_uuid(),
    research_id uuid not null references public.pesquisas(id),
    submission_id uuid not null,
    answers jsonb not null check (jsonb_typeof(answers)='object' and octet_length(answers::text)<=100000),
    created_at timestamptz not null default clock_timestamp(),
    unique (research_id, submission_id)
  );
  create index research_responses_page on public.research_responses(research_id,created_at desc,id);
  alter table public.research_responses enable row level security;
  revoke all on public.research_responses from public, anon, authenticated;
  grant select on public.research_responses to authenticated;
  create policy "Owners read responses" on public.research_responses for select to authenticated
  using (exists(select 1 from public.pesquisas p where p.id=research_id and p.user_id=(select auth.uid())));

  -- Definer operations deliberately cross column grants / RLS for narrow operations.
  -- Private schema, empty search_path, explicit owner checks and minimal public wrappers.
  create function dataclub_private.publish_research(p_id uuid, p_revision integer) returns uuid
  language plpgsql security definer set search_path = '' as $$
  declare r public.pesquisas; token uuid;
  begin
    if auth.uid() is null then raise exception 'not_authorized' using errcode='42501'; end if;
    select * into r from public.pesquisas where id=p_id and user_id=auth.uid() for update;
    if not found then raise exception 'not_authorized' using errcode='42501'; end if;
    if r.published_at is not null then return r.public_token; end if;
    if r.revision <> p_revision or p_revision is null then raise exception 'stale_revision' using errcode='P0001'; end if;
    token := gen_random_uuid();
    update public.pesquisas set status='publicada',public_token=token,published_at=clock_timestamp() where id=p_id;
    return token;
  end; $$;

  create function dataclub_private.close_research(p_id uuid) returns void
  language plpgsql security definer set search_path = '' as $$
  begin
    if auth.uid() is null or not exists(select 1 from public.pesquisas where id=p_id and user_id=auth.uid() and published_at is not null)
    then raise exception 'not_authorized' using errcode='42501'; end if;
    update public.pesquisas set closed_at=clock_timestamp() where id=p_id and user_id=auth.uid() and closed_at is null;
  end; $$;

  create function dataclub_private.duplicate_research(p_id uuid, p_new_id uuid) returns uuid
  language plpgsql security definer set search_path = '' as $$
  declare r public.pesquisas;
  begin
    if auth.uid() is null or p_new_id is null or p_new_id=p_id then raise exception 'not_authorized' using errcode='42501'; end if;
    select * into r from public.pesquisas where id=p_id and user_id=auth.uid();
    if not found then raise exception 'not_authorized' using errcode='42501'; end if;
    insert into public.pesquisas(id,user_id,tipo,objetivo,nome,empresa,publico,regiao,meta_respostas,contexto,decisoes,perguntas,status)
    values(p_new_id,auth.uid(),r.tipo,r.objetivo,left(r.nome,152)||' (cópia)',r.empresa,r.publico,r.regiao,r.meta_respostas,r.contexto,r.decisoes,r.perguntas,'questionario')
    on conflict (id) do nothing;
    if not exists(select 1 from public.pesquisas where id=p_new_id and user_id=auth.uid()) then raise exception 'not_authorized' using errcode='42501'; end if;
    return p_new_id;
  end; $$;

  -- Anonymous participation is intentional: possession of the unpredictable public token
  -- grants only the projection below and append-only, validated submission. No private data.
  create function dataclub_private.public_research(p_token uuid) returns jsonb
  language plpgsql stable security definer set search_path = '' as $$
  declare r public.pesquisas; state text;
  begin
    select * into r from public.pesquisas where public_token=p_token and published_at is not null;
    if not found then return null; end if;
    state := case when r.closed_at is not null or r.fim_em<=now() then 'closed'
      when coalesce(r.inicio_em,r.published_at)>now() then 'scheduled' else 'active' end;
    return jsonb_build_object('name',r.nome,'state',state,'startsAt',coalesce(r.inicio_em,r.published_at),'endsAt',r.fim_em,
      'questions',case when state='active' then r.perguntas else '[]'::jsonb end);
  end; $$;

  create function dataclub_private.submit_response(p_token uuid,p_submission uuid,p_answers jsonb) returns uuid
  language plpgsql security definer set search_path = '' as $$
  declare r public.pesquisas; q jsonb; a jsonb; item jsonb; receipt uuid; key text;
  begin
    if p_submission is null or p_answers is null or jsonb_typeof(p_answers)<>'object' or octet_length(p_answers::text)>100000
    then raise exception 'invalid_answers' using errcode='P0001'; end if;
    -- Share lock serializes against closing/editing without serializing different participants.
    select * into r from public.pesquisas where public_token=p_token and published_at is not null for share;
    if not found then raise exception 'unavailable' using errcode='P0001'; end if;
    select id into receipt from public.research_responses where research_id=r.id and submission_id=p_submission;
    if found then return receipt; end if;
    if r.closed_at is not null or r.fim_em<=clock_timestamp() or coalesce(r.inicio_em,r.published_at)>clock_timestamp()
    then raise exception 'unavailable' using errcode='P0001'; end if;
    for key in select jsonb_object_keys(p_answers) loop
      if not exists(select 1 from jsonb_array_elements(r.perguntas) as question_item where question_item->>'id'=key)
      then raise exception 'invalid_answers' using errcode='P0001'; end if;
    end loop;
    for q in select value from jsonb_array_elements(r.perguntas) loop
      a := p_answers->(q->>'id');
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
    insert into public.research_responses(research_id,submission_id,answers) values(r.id,p_submission,p_answers)
      on conflict(research_id,submission_id) do nothing returning id into receipt;
    if receipt is null then select id into receipt from public.research_responses where research_id=r.id and submission_id=p_submission; end if;
    return receipt;
  end; $$;

  create function public.publish_research(p_id uuid,p_revision integer) returns uuid language sql security invoker set search_path='' as $$ select dataclub_private.publish_research(p_id,p_revision) $$;
  create function public.close_research(p_id uuid) returns void language sql security invoker set search_path='' as $$ select dataclub_private.close_research(p_id) $$;
  create function public.duplicate_research(p_id uuid,p_new_id uuid) returns uuid language sql security invoker set search_path='' as $$ select dataclub_private.duplicate_research(p_id,p_new_id) $$;
  create function public.public_research(p_token uuid) returns jsonb language sql stable security invoker set search_path='' as $$ select dataclub_private.public_research(p_token) $$;
  create function public.submit_response(p_token uuid,p_submission uuid,p_answers jsonb) returns uuid language sql security invoker set search_path='' as $$ select dataclub_private.submit_response(p_token,p_submission,p_answers) $$;

  -- Aggregation uses the caller's RLS permissions and includes all responses, not only a page.
  create function public.research_results(p_id uuid) returns jsonb
  language plpgsql stable security invoker set search_path='' as $$
  declare r public.pesquisas; q jsonb; opt jsonb; opts jsonb; n bigint; answered bigint; total bigint; counts jsonb; result jsonb := '{}'::jsonb;
  begin
    if auth.uid() is null then raise exception 'not_authorized' using errcode='42501'; end if;
    select * into r from public.pesquisas where id=p_id and user_id=auth.uid();
    if not found then raise exception 'not_authorized' using errcode='42501'; end if;
    select count(*) into total from public.research_responses where research_id=p_id;
    for q in select value from jsonb_array_elements(r.perguntas) loop
      select count(*) into answered from public.research_responses where research_id=p_id and answers ? (q->>'id');
      counts := '[]'::jsonb;
      opts := case when q->>'type'='scale' then '[1,2,3,4,5]'::jsonb else q->'options' end;
      for opt in select value from jsonb_array_elements(opts) loop
        select count(*) into n from public.research_responses where research_id=p_id and
          case when q->>'type'='multiple' then answers->(q->>'id') @> jsonb_build_array(opt) else answers->(q->>'id')=opt end;
        counts := counts || jsonb_build_array(jsonb_build_object('label',opt #>> '{}','count',n));
      end loop;
      result := result || jsonb_build_object(q->>'id',jsonb_build_object('answered',answered,'counts',counts));
    end loop;
    return jsonb_build_object('total',total,'questions',result);
  end; $$;

  revoke all on all functions in schema dataclub_private from public, anon, authenticated;
  grant execute on function dataclub_private.ready_questions(jsonb) to authenticated;
  grant execute on function dataclub_private.publish_research(uuid,integer),dataclub_private.close_research(uuid),dataclub_private.duplicate_research(uuid,uuid) to authenticated;
  grant execute on function dataclub_private.public_research(uuid),dataclub_private.submit_response(uuid,uuid,jsonb) to anon,authenticated;
  revoke all on function public.publish_research(uuid,integer),public.close_research(uuid),public.duplicate_research(uuid,uuid),public.research_results(uuid) from public,anon,authenticated;
  grant execute on function public.publish_research(uuid,integer),public.close_research(uuid),public.duplicate_research(uuid,uuid),public.research_results(uuid) to authenticated;
  revoke all on function public.public_research(uuid),public.submit_response(uuid,uuid,jsonb) from public,anon,authenticated;
  grant execute on function public.public_research(uuid),public.submit_response(uuid,uuid,jsonb) to anon,authenticated;
  commit;
