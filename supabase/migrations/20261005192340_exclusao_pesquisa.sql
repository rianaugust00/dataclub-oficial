begin;

-- Preserva a regra de registro publicado imutável; a exclusão só é permitida depois do encerramento.
-- Exclusões em cascata (remoção da conta do dono) passam direto: profundidade de gatilho maior que 1.
create or replace function dataclub_private.proteger_publicacao() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    if pg_trigger_depth() > 1 then return old; end if;
    if old.publicada_em is not null and old.encerrada_em is null and old.fim_em > clock_timestamp()
    then raise exception 'close_before_delete' using errcode='P0001'; end if;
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

create function dataclub_private.excluir_pesquisa(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.pesquisas;
begin
  if auth.uid() is null then raise exception 'not_authorized' using errcode='42501'; end if;
  -- Bloqueia contra publicação, encerramento e novos envios antes de conferir o estado atual.
  select * into r from public.pesquisas where id=p_id and usuario_id=auth.uid() for update;
  if not found then raise exception 'not_authorized' using errcode='42501'; end if;
  if r.publicada_em is not null and r.encerrada_em is null and r.fim_em > clock_timestamp()
  then raise exception 'close_before_delete' using errcode='P0001'; end if;
  -- Uma única instrução: respostas e análise saem em cascata, sem órfãos nem exclusão parcial.
  delete from public.pesquisas where id=p_id and usuario_id=auth.uid();
end; $$;

create function public.excluir_pesquisa(p_id uuid) returns void
language sql security invoker set search_path='' as $$ select dataclub_private.excluir_pesquisa(p_id) $$;
revoke all on function dataclub_private.excluir_pesquisa(uuid),public.excluir_pesquisa(uuid) from public,anon,authenticated;
grant execute on function dataclub_private.excluir_pesquisa(uuid),public.excluir_pesquisa(uuid) to authenticated;
-- Nenhuma permissão direta de DELETE nas tabelas. Dono e ciclo de vida são conferidos na função.
commit;
