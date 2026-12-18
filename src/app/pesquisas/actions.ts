"use server";

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { parseDraft } from '@/lib/research-draft'
import { logServerError } from '@/lib/errors'

export async function saveResearch(input: unknown, update = false): Promise<{ id?: string; error?: string; needsLogin?: boolean }> {
  const draft = parseDraft(input)
  if (!draft) return { error: 'Confira o tipo e o objetivo da pesquisa (até 2.000 caracteres).' }
  const supabase = await createClient()
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user) return { error: 'Entre na sua conta para continuar.', needsLogin: true }
  if (update) {
    const { data, error } = await supabase.from('pesquisas')
      .update({ tipo: draft.type, objetivo: draft.objective })
      .eq('id', draft.id).eq('usuario_id', user.id).in('status', ['rascunho', 'questionario', 'configuracao']).select('id').maybeSingle()
    if (error) logServerError('pesquisa.atualizar', error, { pesquisa: draft.id })
    if (error || !data) return { error: 'Não foi possível salvar as alterações. Tente novamente.' }
  } else {
    // Retries never duplicate or overwrite an existing research.
    const { error } = await supabase.from('pesquisas').upsert({
      id: draft.id, usuario_id: user.id, tipo: draft.type, objetivo: draft.objective,
    }, { onConflict: 'id', ignoreDuplicates: true })
    if (error) {
      logServerError('pesquisa.criar', error, { pesquisa: draft.id })
      return { error: 'Não foi possível salvar a pesquisa na sua conta. Seu rascunho foi preservado; tente novamente.' }
    }
    const { data, error: readError } = await supabase.from('pesquisas').select('id')
      .eq('id', draft.id).eq('usuario_id', user.id).maybeSingle()
    if (readError) logServerError('pesquisa.ler', readError, { pesquisa: draft.id })
    if (readError || !data) return { error: 'Não foi possível acessar este rascunho. Volte ao site e inicie uma nova pesquisa.' }
  }
  revalidatePath('/pesquisas')
  revalidatePath('/pesquisas/' + draft.id)
  return { id: draft.id }
}
