import { cache } from 'react'
import { createClient } from './server'

export type SessionUser = { id: string; email: string | undefined }

/**
 * Usuário da sessão para PÁGINAS (leitura). Valida o JWT localmente (assinatura e validade, com as chaves
 * públicas em cache por 10 min), sem ir ao servidor de autenticação: `auth.getUser()` custa uma ida e volta
 * ao Supabase (centenas de ms) em toda navegação. O middleware já renovou o token desta requisição.
 *
 * Não confirma se a sessão foi revogada antes de expirar, mas as consultas da página usam o mesmo JWT e
 * seguem sujeitas às regras de RLS. Ações que alteram dados e rotas de IA continuam usando `auth.getUser()`.
 */
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  const supabase = await createClient()
  const { data, error } = await supabase.auth.getClaims()
  const claims = data?.claims
  if (error || !claims?.sub) return null
  return { id: claims.sub, email: typeof claims.email === 'string' ? claims.email : undefined }
})
