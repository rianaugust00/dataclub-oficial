import { NextResponse, type NextRequest } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { UUID_PATTERN } from '@/lib/research-draft'
import { briefIssues, parseBrief, parseQuestions, questionnaireErrors } from '@/lib/questionnaire'
import { claudeConfigured, questionnaireModel } from '@/lib/claude'
import { finishAiUse, startAiUse } from '@/lib/ai-usage'
import { reviewQuestionnaireWithAI } from '@/lib/questionnaire-review-ai'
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
  if (!user) return reply({ error: 'Entre na sua conta para revisar o questionário.' }, 401)
  const { data, error } = await supabase.from('pesquisas').select('*').eq('id', id).eq('usuario_id', user.id).maybeSingle()
  if (error) { logServerError('revisao.carregar', error, { pesquisa: id }); return reply({ error: 'Não foi possível carregar sua pesquisa.' }, 503) }
  if (!data) return reply({ error: 'Pesquisa não encontrada.' }, 404)
  if (data.publicada_em) return reply({ error: 'Esta pesquisa já foi publicada e não pode mais ser alterada.' }, 409)
  const brief = parseBrief({ name: data.nome, company: data.empresa, audience: data.publico, region: data.regiao, target: data.meta_respostas, context: data.contexto, decisions: data.decisoes })
  if (!brief || briefIssues(brief, data.objetivo).length) return reply({ error: 'Salve o nome, o objetivo e o público da pesquisa antes de revisar.' }, 400)
  const questions = parseQuestions(data.perguntas)
  if (!questions?.length || questionnaireErrors(questions).length) return reply({ error: 'Complete as perguntas antes de pedir a revisão.' }, 400)
  if (!claudeConfigured()) return reply({ error: 'A revisão por IA ainda não está habilitada.' }, 503)
  const { id: useId, error: limitError } = await startAiUse(supabase, user.id, 'revisao', questionnaireModel())
  if (limitError) {
    if (dbErrorCode(limitError) === 'generation_limit') return reply({ error: 'Você atingiu o limite de 10 usos de IA por hora. Tente novamente mais tarde.' }, 429)
    logServerError('revisao.registrar_uso', limitError, { pesquisa: id })
    return reply({ error: 'A revisão está temporariamente indisponível.' }, 503)
  }
  let usage: { input: number; output: number } | undefined
  try {
    return reply({ review: await reviewQuestionnaireWithAI(brief, data.tipo, data.objetivo, questions, value => { usage = value }) })
  } catch (error) {
    logServerError('revisao.ia', error, { pesquisa: id })
    return reply({ error: 'Não foi possível revisar agora. Suas perguntas foram preservadas. Tente novamente em instantes.' }, 502)
  } finally {
    await finishAiUse(supabase, useId, usage)
  }
}
