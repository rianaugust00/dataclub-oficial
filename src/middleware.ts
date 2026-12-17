import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { buildContentSecurityPolicy, createNonce } from '@/lib/security-headers'

// Rotas que dependem da sessão: o Supabase renova o token e grava os cookies aqui.
const SESSION_PATHS = /^\/(login|cadastro|redefinir-senha|auth(\/|$)|pesquisas(\/|$)|api\/pesquisas(\/|$))/

export async function middleware(request: NextRequest) {
  // Nonce novo a cada requisição; o Next lê o CSP do cabeçalho da requisição e aplica o nonce aos próprios scripts.
  const nonce = createNonce()
  const csp = buildContentSecurityPolicy({ nonce, supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL, dev: process.env.NODE_ENV === 'development' })
  request.headers.set('x-nonce', nonce)
  request.headers.set('content-security-policy', csp)

  let response = NextResponse.next({ request })
  if (SESSION_PATHS.test(request.nextUrl.pathname)) {
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
      {
        cookies: {
          getAll: () => request.cookies.getAll(),
          setAll(cookiesToSet, headers) {
            cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
            response = NextResponse.next({ request })
            cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options))
            Object.entries(headers).forEach(([name, value]) => response.headers.set(name, value))
          },
        },
      },
    )
    await supabase.auth.getClaims()
    response.headers.set('Cache-Control', 'private, no-store')
  }
  response.headers.set('Content-Security-Policy', csp)
  return response
}

export const config = {
  // Todas as páginas e rotas, menos arquivos estáticos (que não executam scripts nem dependem da sessão).
  matcher: ['/((?!_next/static|_next/image|favicon.ico|icon.png|.*\\.(?:png|jpg|jpeg|svg|webp|ico|txt|xml)$).*)'],
}
