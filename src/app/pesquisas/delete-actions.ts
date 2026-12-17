"use server";
import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { UUID_PATTERN } from '@/lib/research-draft'

export async function deleteResearch(id: string, confirmed: boolean): Promise<{ success?: boolean; error?: string; mustClose?: boolean }> {
  if (!UUID_PATTERN.test(id) || confirmed !== true) return { error: 'Confirme a exclusão da pesquisa.' }
  const client = await createClient()
  const { data: { user } } = await client.auth.getUser()
  if (!user) return { error: 'Entre novamente na sua conta para excluir a pesquisa.' }
  const { error } = await client.rpc('excluir_pesquisa', { p_id: id })
  if (error) {
    if (error.message.includes('close_before_delete')) return { error: 'Encerre primeiro a pesquisa em andamento ou agendada antes de excluí-la.', mustClose: true }
    if (error.code === 'PGRST202' || error.code === '42883') return { error: 'A exclusão ainda precisa ser habilitada. Aplique a migração de exclusão no Supabase.' }
    if (error.code === '42501') return { error: 'Esta pesquisa não está disponível para exclusão na sua conta. Atualize a página.' }
    return { error: 'Não foi possível excluir a pesquisa. Tente novamente.' }
  }
  revalidatePath('/pesquisas')
  revalidatePath('/pesquisas/' + id, 'layout')
  return { success: true }
}
