begin;

create table public.pesquisas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  tipo text not null check (tipo in ('Satisfação', 'Mercado', 'Clientes', 'Produto', 'Evento', 'Marca', 'Colaboradores', 'Personalizada')),
  objetivo text not null check (char_length(trim(objetivo)) between 1 and 2000),
  status text not null default 'rascunho' check (status = 'rascunho'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index pesquisas_user_created_idx on public.pesquisas(user_id, created_at desc);
alter table public.pesquisas enable row level security;
revoke all on public.pesquisas from anon, authenticated;
grant select on public.pesquisas to authenticated;
grant insert (id, user_id, tipo, objetivo) on public.pesquisas to authenticated;
grant update (tipo, objetivo) on public.pesquisas to authenticated;

create policy "Owners read their research" on public.pesquisas
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Owners create their research" on public.pesquisas
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Owners update their research" on public.pesquisas
  for update to authenticated using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create function public.set_research_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger research_updated_at before update on public.pesquisas
  for each row execute function public.set_research_updated_at();

commit;
