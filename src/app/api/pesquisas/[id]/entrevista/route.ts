import { NextResponse, type NextRequest } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { UUID_PATTERN } from '@/lib/research-draft'
import { briefIssues, parseBrief } from '@/lib/questionnaire'
import { generateInterview } from '@/lib/interview-ai'
import { claudeConfigured, questionnaireModel } from '@/lib/claude'
import { finishAiUse, startAiUse } from '@/lib/ai-usage'
import { isSameOriginRequest } from '@/lib/request-origin'
import { dbErrorCode, logServerError } from '@/lib/errors'

export const runtime = 'nodejs'
export const maxDuration = 60
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const reply = (body: object, status = 200) => NextResponse.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } })
  if (!isSameOriginRequest(request.headers, request.url)) return reply({ error: 'Origem não permitida.' }, 403)
  const { id } = await params
  if (!UUID_PATTERN.test(id)) return reply({ error: 'Pesquisa inválida.' }, 400)
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return reply({ error: 'Entre na sua conta para fazer a entrevista.' }, 401)
  const { data, error } = await supabase.from('pesquisas').select('*').eq('id', id).eq('usuario_id', user.id).maybeSingle()
  if (error) { logServerError('entrevista.carregar', error, { pesquisa: id }); return reply({ error: 'Não foi possível carregar sua pesquisa.' }, 503) }
  if (!data) return reply({ error: 'Pesquisa não encontrada.' }, 404)
  if (data.publicada_em) return reply({ error: 'Esta pesquisa já foi publicada. Crie uma cópia para gerar novas perguntas.' }, 409)
  const brief = parseBrief({ name: data.nome, company: data.empresa, audience: data.publico, region: data.regiao, target: data.meta_respostas, context: data.contexto, decisions: data.decisoes })
  if (!brief || briefIssues(brief, data.objetivo).length) return reply({ error: 'Salve o nome, o objetivo e o público da pesquisa antes da entrevista.' }, 400)
  if (!claudeConfigured()) return reply({ error: 'A entrevista por IA ainda não está habilitada. Você pode usar o modelo inicial e editar as perguntas.' }, 503)
  // A entrevista conta como um uso de geração no limite por hora.
  const { id: useId, error: limitError } = await startAiUse(supabase, user.id, 'geracao', questionnaireModel())
  if (limitError) {
    if (dbErrorCode(limitError) === 'generation_limit') return reply({ error: 'Você atingiu o limite de 10 usos de IA por hora. Tente novamente mais tarde.' }, 429)
    logServerError('entrevista.registrar_uso', limitError, { pesquisa: id })
    return reply({ error: 'A entrevista está temporariamente indisponível.' }, 503)
  }
  let usage: { input: number; output: number } | undefined
  try {
    const questions = await generateInterview(brief, data.tipo, data.objetivo, value => { usage = value })
    return reply({ questions })
  } catch (error) {
    logServerError('entrevista.ia', error, { pesquisa: id })
    return reply({ error: 'Não foi possível preparar a entrevista agora. Tente novamente ou gere o questionário direto.' }, 502)
  } finally {
    await finishAiUse(supabase, useId, usage)
  }
}
