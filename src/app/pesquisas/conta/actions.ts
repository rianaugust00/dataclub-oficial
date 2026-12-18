"use server";
import { createClient } from '@/lib/supabase/server'
import { ACCOUNT_DELETION_PHRASE, matchesDeletionPhrase } from '@/lib/account'
import { dbErrorCode, logServerError } from '@/lib/errors'

export async function deleteAccount(confirmation: unknown): Promise<{ success?: boolean; error?: string; needsLogin?: boolean }> {
  if (!matchesDeletionPhrase(confirmation)) return { error: 'Digite “' + ACCOUNT_DELETION_PHRASE + '” para confirmar.' }
  const client = await createClient()
  const { data: { user } } = await client.auth.getUser()
  if (!user) return { error: 'Sua sessão expirou. Entre novamente para excluir a conta.', needsLogin: true }
  const { error } = await client.rpc('excluir_conta', { p_confirmacao: ACCOUNT_DELETION_PHRASE })
  if (error) {
    if (dbErrorCode(error) === 'not_authorized') return { error: 'Sua sessão expirou. Entre novamente para excluir a conta.', needsLogin: true }
    logServerError('conta.excluir', error)
    return { error: 'Não foi possível excluir a conta agora. Nada foi apagado. Tente novamente em instantes.' }
  }
  // A conta já não existe: encerrar a sessão só limpa os cookies deste navegador.
  try { await client.auth.signOut({ scope: 'local' }) } catch (signOutError) { logServerError('conta.sair', signOutError) }
  return { success: true }
}
