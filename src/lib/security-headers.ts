// Content-Security-Policy com nonce por requisição.
//
// O middleware gera um nonce novo a cada página e o envia no cabeçalho da requisição; o Next lê esse cabeçalho
// e marca os próprios <script> com o nonce. Com 'strict-dynamic', só rodam scripts com o nonce (e os que eles
// carregam): um <script> injetado por XSS não tem o nonce e é bloqueado.
// Por isso as páginas precisam ser renderizadas a cada requisição (ver connection() no layout raiz).

export function createNonce(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  return btoa(String.fromCharCode(...bytes))
}

export function buildContentSecurityPolicy({ nonce, supabaseUrl, dev = false }: { nonce: string; supabaseUrl?: string; dev?: boolean }): string {
  let supabaseOrigin = ''
  try { supabaseOrigin = supabaseUrl ? new URL(supabaseUrl).origin : '' } catch { /* URL inválida: fica só 'self'. */ }
  const directives: [string, string[]][] = [
    ['default-src', ["'self'"]],
    // 'unsafe-eval' só em desenvolvimento: o React usa eval para reconstruir pilhas de erro no navegador.
    ['script-src', ["'self'", `'nonce-${nonce}'`, "'strict-dynamic'", ...(dev ? ["'unsafe-eval'"] : [])]],
    // Estilos inline (atributos style do React e do next/font) não executam código.
    ['style-src', ["'self'", "'unsafe-inline'"]],
    ['img-src', ["'self'", 'data:', 'blob:']],
    ['font-src', ["'self'"]],
    // O navegador fala direto com o Supabase só para entrar, cadastrar e sair. Em desenvolvimento, o recarregamento automático usa WebSocket.
    ['connect-src', ["'self'", ...(supabaseOrigin ? [supabaseOrigin] : []), ...(dev ? ['ws:'] : [])]],
    ['object-src', ["'none'"]],
    ['base-uri', ["'self'"]],
    ['form-action', ["'self'"]],
    ['frame-ancestors', ["'none'"]],
  ]
  // Sem upgrade-insecure-requests: quebraria o `npm start` acessado por IP da rede local (http). Em produção o
  // HTTPS já é garantido pelo Strict-Transport-Security (next.config.ts).
  return directives.map(([name, values]) => `${name} ${values.join(' ')}`).join('; ')
}
