begin;

create table public.pesquisas (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references auth.users(id) on delete cascade,
  tipo text not null check (tipo in ('Satisfação', 'Mercado', 'Clientes', 'Produto', 'Evento', 'Marca', 'Colaboradores', 'Personalizada')),
  objetivo text not null check (char_length(trim(objetivo)) between 1 and 2000),
  status text not null default 'rascunho' check (status = 'rascunho'),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create index pesquisas_usuario_criado_idx on public.pesquisas(usuario_id, criado_em desc);
alter table public.pesquisas enable row level security;
revoke all on public.pesquisas from anon, authenticated;
grant select on public.pesquisas to authenticated;
grant insert (id, usuario_id, tipo, objetivo) on public.pesquisas to authenticated;
grant update (tipo, objetivo) on public.pesquisas to authenticated;

create policy "Donos leem suas pesquisas" on public.pesquisas
  for select to authenticated using ((select auth.uid()) = usuario_id);
create policy "Donos criam suas pesquisas" on public.pesquisas
  for insert to authenticated with check ((select auth.uid()) = usuario_id);
create policy "Donos atualizam suas pesquisas" on public.pesquisas
  for update to authenticated using ((select auth.uid()) = usuario_id)
  with check ((select auth.uid()) = usuario_id);

create function public.definir_atualizado_em()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.atualizado_em = now();
  return new;
end;
$$;

create trigger pesquisas_atualizado_em before update on public.pesquisas
  for each row execute function public.definir_atualizado_em();

commit;
