"use server";
import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { UUID_PATTERN } from '@/lib/research-draft'
import { publicationError } from '@/lib/publication'
import { GENERIC_ERROR, logServerError, type ErrorLike } from '@/lib/errors'

function failure(scope: string, error: ErrorLike, id: string): { error: string } {
  const known = publicationError(error)
  if (!known) logServerError(scope, error, { pesquisa: id })
  return { error: known ?? GENERIC_ERROR }
}

export async function publishResearch(id: string, revision: number, confirmed: boolean): Promise<{ token?: string; error?: string }> {
  if (!UUID_PATTERN.test(id) || !Number.isSafeInteger(revision) || revision < 0 || confirmed !== true) return { error: 'Revise a pesquisa e confirme o bloqueio de edição.' }
  const client = await createClient()
  const { data: { user } } = await client.auth.getUser()
  if (!user) return { error: 'Entre na sua conta para publicar.' }
  const { data, error } = await client.rpc('publicar_pesquisa', { p_id: id, p_revisao: revision })
  if (error) return failure('pesquisa.publicar', error, id)
  revalidatePath('/pesquisas')
  revalidatePath('/pesquisas/' + id)
  return { token: data as string }
}

export async function closeResearch(id: string): Promise<{ success?: boolean; error?: string }> {
  if (!UUID_PATTERN.test(id)) return { error: 'Pesquisa inválida.' }
  const client = await createClient()
  const { data: { user } } = await client.auth.getUser()
  if (!user) return { error: 'Entre na sua conta para encerrar.' }
  const { error } = await client.rpc('encerrar_pesquisa', { p_id: id })
  if (error) return failure('pesquisa.encerrar', error, id)
  revalidatePath('/pesquisas')
  revalidatePath('/pesquisas/' + id)
  return { success: true }
}

export async function duplicateResearch(id: string, newId: string): Promise<{ id?: string; error?: string }> {
  if (!UUID_PATTERN.test(id) || !UUID_PATTERN.test(newId) || id === newId) return { error: 'Pesquisa inválida.' }
  const client = await createClient()
  const { data: { user } } = await client.auth.getUser()
  if (!user) return { error: 'Entre na sua conta para duplicar.' }
  const { data, error } = await client.rpc('duplicar_pesquisa', { p_id: id, p_novo_id: newId })
  if (error) return failure('pesquisa.duplicar', error, id)
  revalidatePath('/pesquisas')
  return { id: data as string }
}
