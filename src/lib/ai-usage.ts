import type { SupabaseClient } from '@supabase/supabase-js'
import { logServerError } from './errors'

// Cada uso de IA vira uma linha em usos_ia: o insert aciona o limite de 10 por hora e guarda tipo e modelo;
// depois da chamada, os tokens consumidos são informados na mesma linha (acompanhamento de custo).
export type AiUseKind = 'geracao' | 'revisao' | 'analise'

export async function startAiUse(client: SupabaseClient, userId: string, tipo: AiUseKind, modelo: string) {
  const { data, error } = await client.from('usos_ia').insert({ usuario_id: userId, tipo, modelo }).select('id').single()
  return { id: data?.id as string | undefined, error }
}

// Melhor esforço: falhar ao gravar tokens nunca deve derrubar uma resposta que o usuário já pagou.
export async function finishAiUse(client: SupabaseClient, id: string | undefined, usage: { input: number; output: number } | undefined) {
  if (!id || !usage) return
  try {
    const { error } = await client.from('usos_ia').update({ tokens_entrada: usage.input, tokens_saida: usage.output }).eq('id', id)
    if (error) logServerError('uso_ia.tokens', error)
  } catch (error) { logServerError('uso_ia.tokens', error) }
}
