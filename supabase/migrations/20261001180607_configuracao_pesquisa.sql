begin;

alter table public.pesquisas
  add column inicio_modo text not null default 'imediato' check (inicio_modo in ('imediato', 'agendado')),
  add column inicio_em timestamptz,
  add column fim_em timestamptz,
  add column recompensa text not null default 'nenhuma' check (recompensa = 'nenhuma'),
  add constraint pesquisas_inicio_imediato check (inicio_modo <> 'imediato' or inicio_em is null),
  add constraint pesquisas_ordem_periodo check (inicio_em is null or fim_em is null or fim_em > inicio_em),
  add constraint pesquisas_datas_finitas check (
    (inicio_em is null or isfinite(inicio_em)) and (fim_em is null or isfinite(fim_em))
  );

alter table public.pesquisas drop constraint pesquisas_status_check;
alter table public.pesquisas add constraint pesquisas_status_check
  check (status in ('rascunho', 'questionario', 'configuracao'));

-- Configuração parcial é sempre rascunho, nunca uma publicação ativa ou agendada.
-- As políticas de dono e o gatilho de revisão também cobrem estas colunas.
grant update (inicio_modo, inicio_em, fim_em, recompensa) on public.pesquisas to authenticated;

commit;
