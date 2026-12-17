import { NextResponse, type NextRequest } from 'next/server'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { UUID_PATTERN } from '@/lib/research-draft'
import { isSameOriginRequest } from '@/lib/request-origin'
import { collectionState, type ResearchResults } from '@/lib/publication'
import { parseQuestions } from '@/lib/questionnaire'
import { buildAnalysisInput } from '@/lib/research-analysis'
import { generateResearchAnalysis } from '@/lib/research-analysis-ai'
import { analysisModel, claudeConfigured } from '@/lib/claude'
import { finishAiUse } from '@/lib/ai-usage'
import { dbErrorCode, logServerError, UNAVAILABLE_ERROR } from '@/lib/errors'

export const runtime='nodejs'
export const maxDuration=90
// Apelidos mantêm o formato JSON enviado à tela (started_at, report...) mesmo com as colunas em português.
const columns='status,started_at:iniciada_em,completed_at:concluida_em,response_count:total_respostas,include_text:incluir_texto,is_test:eh_teste,model:modelo,report:relatorio,evidence:evidencias,coverage:cobertura'
const reply=(body:object,status=200)=>NextResponse.json(body,{status,headers:{'Cache-Control':'private, no-store'}})
type Context={params:Promise<{id:string}>}

export async function GET(_request:NextRequest,{params}:Context) {
  const {id}=await params
  if(!UUID_PATTERN.test(id)) return reply({error:'Pesquisa inválida.'},400)
  try {
    const client=await createClient()
    const {data:{user}}=await client.auth.getUser()
    if(!user) return reply({error:'Entre novamente para consultar a análise.'},401)
    const {data,error}=await client.from('analises_pesquisa').select(columns).eq('pesquisa_id',id).eq('usuario_id',user.id).maybeSingle()
    if(error) {logServerError('analise.consultar',error,{pesquisa:id}); return reply({error:'Não foi possível consultar a análise.'},503)}
    if(!data) return reply({error:'Análise não encontrada.'},404)
    if(data.status==='gerando' && Date.now()-Date.parse(data.started_at)>180000) return reply({analysis:{...data,status:'falhou'}})
    return reply({analysis:data})
  } catch(error) {
    logServerError('analise.consultar.excecao',error,{pesquisa:id})
    return reply({error:'Não foi possível consultar a análise.'},503)
  }
}

export async function POST(request:NextRequest,{params}:Context) {
  if(!isSameOriginRequest(request.headers,request.url)) return reply({error:'Origem não permitida.'},403)
  const {id}=await params
  if(!UUID_PATTERN.test(id)) return reply({error:'Pesquisa inválida.'},400)
  let options:{includeText:boolean;isTest:boolean}
  try {
    const reader=request.body?.getReader()
    if(!reader) return reply({error:'Opções inválidas.'},400)
    const chunks:Uint8Array[]=[]; let size=0
    while(true) {const {value,done}=await reader.read(); if(done) break; size+=value.length; if(size>1024) {await reader.cancel(); return reply({error:'Opções inválidas.'},413)} chunks.push(value)}
    options=JSON.parse(Buffer.concat(chunks).toString('utf8'))
    if(!options || typeof options.includeText!=='boolean' || typeof options.isTest!=='boolean') return reply({error:'Opções inválidas.'},400)
  } catch {return reply({error:'Opções inválidas.'},400)}
  const client=await createClient()
  const {data:{user}}=await client.auth.getUser()
  if(!user) return reply({error:'Entre novamente para gerar a análise.'},401)
  const {data:research,error:readError}=await client.from('pesquisas').select('*').eq('id',id).eq('usuario_id',user.id).maybeSingle()
  if(readError) {logServerError('analise.carregar_pesquisa',readError,{pesquisa:id}); return reply({error:'Não foi possível carregar a pesquisa.'},503)}
  if(!research) return reply({error:'Pesquisa não encontrada.'},404)
  if(collectionState(research)!=='closed') return reply({error:'Encerre a pesquisa antes de gerar a análise.'},409)
  const {data:saved,error:savedError}=await client.from('analises_pesquisa').select(columns).eq('pesquisa_id',id).eq('usuario_id',user.id).maybeSingle()
  if(savedError) {logServerError('analise.carregar_salva',savedError,{pesquisa:id}); return reply({error:UNAVAILABLE_ERROR},503)}
  if(saved?.status==='pronta') return reply({analysis:saved})
  if(!claudeConfigured()) return reply({error:'A geração por IA precisa ser configurada no servidor.'},503)
  const model=analysisModel()
  const {data:claim,error:claimError}=await client.rpc('iniciar_analise',{p_id:id,p_texto:options.includeText,p_teste:options.isTest,p_modelo:model})
  if(claimError) {
    const code=dbErrorCode(claimError)
    if(code==='no_responses') return reply({error:'A pesquisa precisa ter pelo menos uma resposta.'},400)
    if(code==='generation_limit') return reply({error:'Limite de gerações por hora atingido. Tente mais tarde.'},429)
    if(code==='not_closed') return reply({error:'Encerre a pesquisa antes de gerar a análise.'},409)
    logServerError('analise.iniciar',claimError,{pesquisa:id})
    return reply({error:'Não foi possível iniciar a análise. Atualize a página e tente novamente.'},503)
  }
  if(claim.status!=='iniciada') return reply({pending:true},202)
  let usage:{input:number;output:number}|undefined
  try {
    const {data:results,error:resultsError}=await client.rpc('resultados_pesquisa',{p_id:id})
    if(resultsError || !results || results.total!==claim.total) throw new Error('results_unavailable')
    const questions=parseQuestions(research.perguntas)
    if(!questions?.length) throw new Error('invalid_questions')
    let rows:{answers:Record<string,string|number|string[]>}[]=[]
    if(options.includeText && questions.some(q=>q.type==='text')) {
      // "answers:respostas" mantém o nome usado por buildAnalysisInput.
      const {data,error}=await client.from('respostas_pesquisa').select('answers:respostas').eq('pesquisa_id',id).order('criado_em',{ascending:true}).order('id',{ascending:true}).range(0,199)
      if(error) throw new Error('responses_unavailable')
      rows=data||[]
    }
    const input=buildAnalysisInput(questions,results as ResearchResults,rows,research.objetivo,research.decisoes,options.includeText,options.isTest)
    const report=await generateResearchAnalysis(input,model,research.tipo,value=>{usage=value})
    const {data:finished,error:finishError}=await client.rpc('concluir_analise',{p_id:id,p_execucao:claim.execucao,p_relatorio:report,p_evidencias:input.evidence,p_cobertura:input.coverage,p_modelo:model})
    if(finishError || !finished) throw new Error('save_failed')
    const {data:analysis,error:loadError}=await client.from('analises_pesquisa').select(columns).eq('pesquisa_id',id).eq('usuario_id',user.id).single()
    if(loadError) {logServerError('analise.recarregar',loadError,{pesquisa:id}); return reply({pending:true},202)}
    revalidatePath('/pesquisas/'+id+'/resultados')
    return reply({analysis})
  } catch(error) {
    logServerError('analise.gerar',error,{pesquisa:id,modelo:model})
    // Marca a execução como falha para liberar uma nova tentativa sem esperar os 3 minutos.
    try {
      const {error:releaseError}=await client.rpc('concluir_analise',{p_id:id,p_execucao:claim.execucao,p_relatorio:null,p_evidencias:null,p_cobertura:null,p_modelo:model})
      if(releaseError) logServerError('analise.liberar',releaseError,{pesquisa:id})
    } catch(releaseError) {logServerError('analise.liberar',releaseError,{pesquisa:id})}
    return reply({error:'Não foi possível concluir a análise. As respostas estão preservadas. Tente novamente em alguns instantes.'},502)
  } finally {
    await finishAiUse(client,claim.uso,usage)
  }
}
