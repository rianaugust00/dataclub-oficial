import { NextResponse, type NextRequest } from 'next/server'
import { createPublicClient } from '@/lib/supabase/public'
import { UUID_PATTERN } from '@/lib/research-draft'
import { isSameOriginRequest } from '@/lib/request-origin'
import { dbErrorCode, logServerError } from '@/lib/errors'

export async function POST(request: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const reply = (body: object, status = 200) => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } })
  if (!isSameOriginRequest(request.headers, request.url)) return reply({ error: 'Origem não permitida.' }, 403)
  const { token } = await params
  if (!UUID_PATTERN.test(token)) return reply({ error: 'Pesquisa não encontrada.' }, 404)
  if (!request.headers.get('content-type')?.startsWith('application/json')) return reply({ error: 'Formato inválido.' }, 415)
  const reader = request.body?.getReader()
  if (!reader) return reply({ error: 'Respostas inválidas.' }, 400)
  const chunks: Uint8Array[] = []
  let size = 0
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      size += value.byteLength
      if (size > 100000) { await reader.cancel(); return reply({ error: 'As respostas ultrapassam o tamanho permitido.' }, 413) }
      chunks.push(value)
    }
    const body = JSON.parse(Buffer.concat(chunks).toString('utf8'))
    if (!body || typeof body.submission !== 'string' || !UUID_PATTERN.test(body.submission) || !body.answers || typeof body.answers !== 'object' || Array.isArray(body.answers)) return reply({ error: 'Respostas inválidas.' }, 400)
    const { data, error } = await createPublicClient().rpc('enviar_resposta', { p_token: token, p_envio: body.submission, p_respostas: body.answers })
    if (error) {
      const code = dbErrorCode(error)
      if (code === 'unavailable') return reply({ error: 'Esta pesquisa não está recebendo respostas. Ela pode ainda não ter começado ou já ter sido encerrada.' }, 409)
      if (code === 'invalid_answers' || code === 'required_answer') return reply({ error: 'Confira as perguntas obrigatórias e as alternativas selecionadas.' }, 400)
      if (code === 'rate_limited') return NextResponse.json({ error: 'Muitas respostas em pouco tempo. Aguarde alguns instantes e envie de novo.' }, { status: 429, headers: { 'Cache-Control': 'no-store', 'Retry-After': '30' } })
      if (code === 'response_limit') return reply({ error: 'Esta pesquisa atingiu o limite de respostas e não aceita novos envios.' }, 409)
      logServerError('public.respostas.enviar', error)
      return reply({ error: 'Não foi possível registrar sua resposta. Tente novamente.' }, 503)
    }
    return reply({ receipt: data })
  } catch (error) {
    if (error instanceof SyntaxError) return reply({ error: 'Respostas inválidas.' }, 400)
    logServerError('public.respostas.excecao', error)
    return reply({ error: 'Não foi possível conectar. Tente novamente.' }, 503)
  }
}
