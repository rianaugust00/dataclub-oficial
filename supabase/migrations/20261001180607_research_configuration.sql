begin;

alter table public.pesquisas
  add column inicio_modo text not null default 'immediate' check (inicio_modo in ('immediate', 'scheduled')),
  add column inicio_em timestamptz,
  add column fim_em timestamptz,
  add column recompensa text not null default 'none' check (recompensa = 'none'),
  add constraint pesquisas_immediate_start check (inicio_modo <> 'immediate' or inicio_em is null),
  add constraint pesquisas_period_order check (inicio_em is null or fim_em is null or fim_em > inicio_em),
  add constraint pesquisas_finite_dates check (
    (inicio_em is null or isfinite(inicio_em)) and (fim_em is null or isfinite(fim_em))
  );

alter table public.pesquisas drop constraint pesquisas_status_check;
alter table public.pesquisas add constraint pesquisas_status_check
  check (status in ('rascunho', 'questionario', 'configuracao'));

-- Partial configuration is a draft, never an active or scheduled publication.
-- Existing owner-only policies and the revision trigger also cover these columns.
grant update (inicio_modo, inicio_em, fim_em, recompensa) on public.pesquisas to authenticated;

commit;
