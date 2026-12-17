import { NextResponse, type NextRequest } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { UUID_PATTERN } from '@/lib/research-draft'
import { briefIssues, parseBrief } from '@/lib/questionnaire'
import { generateQuestionnaire } from '@/lib/questionnaire-ai'
import { parseInterview, type InterviewAnswer } from '@/lib/interview'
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
  // O corpo é opcional: só vem quando a pessoa respondeu à entrevista.
  let interview: InterviewAnswer[] | null = []
  const sent = await request.text()
  if (sent) {
    try { interview = sent.length <= 10000 ? parseInterview(JSON.parse(sent).interview) : null } catch { interview = null }
  }
  if (!interview) return reply({ error: 'Não foi possível ler as respostas da entrevista.' }, 400)
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return reply({ error: 'Entre na sua conta para gerar o questionário.' }, 401)
  const { data, error } = await supabase.from('pesquisas').select('*').eq('id', id).eq('usuario_id', user.id).maybeSingle()
  if (error) { logServerError('geracao.carregar', error, { pesquisa: id }); return reply({ error: 'Não foi possível carregar sua pesquisa.' }, 503) }
  if (!data) return reply({ error: 'Pesquisa não encontrada.' }, 404)
  if (data.publicada_em) return reply({ error: 'Esta pesquisa já foi publicada. Crie uma cópia para gerar novas perguntas.' }, 409)
  const brief = parseBrief({ name: data.nome, company: data.empresa, audience: data.publico, region: data.regiao, target: data.meta_respostas, context: data.contexto, decisions: data.decisoes })
  if (!brief || briefIssues(brief, data.objetivo).length) return reply({ error: 'Salve o nome, o objetivo e o público da pesquisa antes de gerar.' }, 400)
  if (!claudeConfigured()) return reply({ error: 'A geração por IA ainda não está habilitada. Você pode usar o modelo inicial e editar as perguntas.' }, 503)
  const { id: useId, error: limitError } = await startAiUse(supabase, user.id, 'geracao', questionnaireModel())
  if (limitError) {
    if (dbErrorCode(limitError) === 'generation_limit') return reply({ error: 'Você atingiu o limite de 10 gerações por hora. Tente novamente mais tarde.' }, 429)
    logServerError('geracao.registrar_uso', limitError, { pesquisa: id })
    return reply({ error: 'A geração está temporariamente indisponível.' }, 503)
  }
  let usage: { input: number; output: number } | undefined
  try {
    const questions = await generateQuestionnaire(brief, data.tipo, data.objetivo, value => { usage = value }, interview)
    return reply({ questions })
  } catch (error) {
    logServerError('geracao.ia', error, { pesquisa: id })
    return reply({ error: 'Não foi possível gerar agora. Suas perguntas atuais foram preservadas. Tente novamente ou use o modelo inicial.' }, 502)
  } finally {
    await finishAiUse(supabase, useId, usage)
  }
}
