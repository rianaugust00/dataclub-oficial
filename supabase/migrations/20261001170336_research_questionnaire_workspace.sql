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
  add column revision integer not null default 0;

alter table public.pesquisas drop constraint pesquisas_status_check;
alter table public.pesquisas add constraint pesquisas_status_check check (status in ('rascunho', 'questionario'));

create function public.valid_research_questions(items jsonb)
returns boolean language plpgsql immutable set search_path = '' as $$
declare item jsonb; option_item jsonb; ids text[] := '{}';
begin
  if jsonb_typeof(items) is distinct from 'array' then return false; end if;
  if jsonb_array_length(items) > 30 then return false; end if;
  for item in select value from jsonb_array_elements(items) loop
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
    for option_item in select value from jsonb_array_elements(item->'options') loop
      if jsonb_typeof(option_item) is distinct from 'string' or char_length(option_item #>> '{}') > 200 then return false; end if;
    end loop;
  end loop;
  return true;
end;
$$;
revoke all on function public.valid_research_questions(jsonb) from public, anon;
grant execute on function public.valid_research_questions(jsonb) to authenticated;
alter table public.pesquisas add constraint pesquisas_questions_valid check (public.valid_research_questions(perguntas));

-- Existing owner-based RLS policies continue to protect every new column.
grant update (nome, empresa, publico, regiao, meta_respostas, contexto, decisoes, perguntas, status)
  on public.pesquisas to authenticated;

create or replace function public.set_research_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  new.revision = old.revision + 1;
  return new;
end;
$$;

-- Persistent per-account limit for the paid generation endpoint.
create table public.research_ai_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index research_ai_requests_owner_time on public.research_ai_requests(user_id, created_at);
alter table public.research_ai_requests enable row level security;
revoke all on public.research_ai_requests from anon, authenticated;
grant select on public.research_ai_requests to authenticated;
grant insert (user_id) on public.research_ai_requests to authenticated;
create policy "Read own generation usage" on public.research_ai_requests
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Register own generation usage" on public.research_ai_requests
  for insert to authenticated with check ((select auth.uid()) = user_id);

create function public.limit_research_generation()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  if auth.uid() is null or new.user_id <> auth.uid() then
    raise exception 'Not authorized' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(new.user_id::text, 0));
  if (select count(*) from public.research_ai_requests
      where user_id = new.user_id and created_at > now() - interval '1 hour') >= 10 then
    raise exception 'Generation limit reached' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
revoke all on function public.limit_research_generation() from public, anon;
create trigger enforce_research_generation_limit before insert on public.research_ai_requests
  for each row execute function public.limit_research_generation();

commit;
