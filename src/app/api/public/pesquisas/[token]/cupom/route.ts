import { NextResponse, type NextRequest } from 'next/server'
import { createPublicClient } from '@/lib/supabase/public'
import { UUID_PATTERN } from '@/lib/research-draft'
import { isSameOriginRequest } from '@/lib/request-origin'
import { logServerError } from '@/lib/errors'

// POST, e não GET, para o identificador do envio não ficar no endereço nem nos logs de acesso.
export async function POST(request: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const reply = (body: object, status = 200) => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } })
  if (!isSameOriginRequest(request.headers, request.url)) return reply({ error: 'Origem não permitida.' }, 403)
  const { token } = await params
  const body = await request.json().catch(() => null)
  if (!UUID_PATTERN.test(token) || typeof body?.submission !== 'string' || !UUID_PATTERN.test(body.submission)) return reply({ error: 'Pedido inválido.' }, 400)
  try {
    const { data, error } = await createPublicClient().rpc('cupom_do_envio', { p_token: token, p_envio: body.submission })
    if (error) { logServerError('public.cupom', error); return reply({ error: 'Não foi possível carregar seu cupom.' }, 503) }
    if (!data) return reply({ error: 'Cupom não encontrado.' }, 404)
    return reply({ coupon: data })
  } catch (error) {
    logServerError('public.cupom.excecao', error)
    return reply({ error: 'Não foi possível carregar seu cupom.' }, 503)
  }
}
