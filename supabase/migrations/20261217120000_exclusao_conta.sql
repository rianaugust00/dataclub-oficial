begin;

-- Exclusão da própria conta (LGPD: direito de eliminação dos dados).
-- Apaga somente a conta de quem chama (auth.uid()); pesquisas, respostas, análises e usos de IA saem em cascata
-- pelas chaves estrangeiras "on delete cascade" (ver tests/account-deletion.test.mjs). Pesquisas em andamento
-- também são removidas: a pessoa é avisada na tela antes de confirmar.
-- Roda como dono da função para alcançar auth.users, sem exigir a chave secreta (service role) no servidor do app.
create function dataclub_private.excluir_conta(p_confirmacao text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_authorized' using errcode='42501'; end if;
  -- A frase é conferida também aqui: uma chamada direta à API não apaga a conta sem ela.
  if p_confirmacao is distinct from 'excluir minha conta' then raise exception 'confirmation_required' using errcode='P0001'; end if;
  delete from auth.users where id = auth.uid();
end; $$;

create function public.excluir_conta(p_confirmacao text) returns void
language sql security invoker set search_path='' as $$ select dataclub_private.excluir_conta(p_confirmacao) $$;
revoke all on function dataclub_private.excluir_conta(text), public.excluir_conta(text) from public, anon, authenticated;
grant execute on function dataclub_private.excluir_conta(text), public.excluir_conta(text) to authenticated;
commit;
