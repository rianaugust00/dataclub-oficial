begin;

-- Preserve the immutable published record rule, allowing deletion only after closure.
create or replace function dataclub_private.guard_publication() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    if old.published_at is not null and old.closed_at is null and old.fim_em > clock_timestamp()
    then raise exception 'close_before_delete' using errcode='P0001'; end if;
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

create function dataclub_private.delete_research(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.pesquisas;
begin
  if auth.uid() is null then raise exception 'not_authorized' using errcode='42501'; end if;
  -- Lock against publication, closing and new submissions before checking current state.
  select * into r from public.pesquisas where id=p_id and user_id=auth.uid() for update;
  if not found then raise exception 'not_authorized' using errcode='42501'; end if;
  if r.published_at is not null and r.closed_at is null and r.fim_em > clock_timestamp()
  then raise exception 'close_before_delete' using errcode='P0001'; end if;
  -- One transaction: no orphan answers or partially deleted research.
  delete from public.research_responses where research_id=p_id;
  delete from public.pesquisas where id=p_id and user_id=auth.uid();
end; $$;

create function public.delete_research(p_id uuid) returns void
language sql security invoker set search_path='' as $$ select dataclub_private.delete_research(p_id) $$;
revoke all on function dataclub_private.delete_research(uuid),public.delete_research(uuid) from public,anon,authenticated;
grant execute on function dataclub_private.delete_research(uuid),public.delete_research(uuid) to authenticated;
-- No direct DELETE grant on either table. Ownership and lifecycle are checked in the RPC.
commit;
