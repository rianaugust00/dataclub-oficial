import { NextResponse, type NextRequest } from 'next/server'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { UUID_PATTERN } from '@/lib/research-draft'
import { isSameOriginRequest } from '@/lib/request-origin'
import { collectionState, type ResearchResults } from '@/lib/publication'
import { parseQuestions } from '@/lib/questionnaire'
import { buildAnalysisInput } from '@/lib/research-analysis'
import { generateResearchAnalysis } from '@/lib/research-analysis-ai'

export const runtime='nodejs'
export const maxDuration=90
const columns='status,started_at,completed_at,response_count,include_text,is_test,model,report,evidence,coverage'
const reply=(body:object,status=200)=>NextResponse.json(body,{status,headers:{'Cache-Control':'private, no-store'}})
type Context={params:Promise<{id:string}>}

export async function GET(_request:NextRequest,{params}:Context) {
  const {id}=await params
  if(!UUID_PATTERN.test(id)) return reply({error:'Pesquisa inválida.'},400)
  const client=await createClient()
  const {data:{user}}=await client.auth.getUser()
  if(!user) return reply({error:'Entre novamente para consultar a análise.'},401)
  const {data,error}=await client.from('research_analyses').select(columns).eq('research_id',id).eq('user_id',user.id).maybeSingle()
  if(error) return reply({error:'Não foi possível consultar a análise.'},503)
  if(!data) return reply({error:'Análise não encontrada.'},404)
  if(data.status==='generating' && Date.now()-Date.parse(data.started_at)>180000) return reply({analysis:{...data,status:'failed'}})
  return reply({analysis:data})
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
  const {data:research,error:readError}=await client.from('pesquisas').select('*').eq('id',id).eq('user_id',user.id).maybeSingle()
  if(readError) return reply({error:'Não foi possível carregar a pesquisa.'},503)
  if(!research) return reply({error:'Pesquisa não encontrada.'},404)
  if(collectionState(research)!=='closed') return reply({error:'Encerre a pesquisa antes de gerar a análise.'},409)
  const {data:saved,error:savedError}=await client.from('research_analyses').select(columns).eq('research_id',id).eq('user_id',user.id).maybeSingle()
  if(savedError) return reply({error:'Aplique a migração de análise no Supabase para habilitar esta função.'},503)
  if(saved?.status==='ready') return reply({analysis:saved})
  if(!process.env.OPENAI_API_KEY) return reply({error:'A geração por IA precisa ser configurada no servidor.'},503)
  const {data:claim,error:claimError}=await client.rpc('begin_analysis',{p_id:id,p_text:options.includeText,p_test:options.isTest})
  if(claimError) {
    if(claimError.message.includes('no_responses')) return reply({error:'A pesquisa precisa ter pelo menos uma resposta.'},400)
    if(claimError.message.includes('Generation limit')) return reply({error:'Limite de gerações por hora atingido. Tente mais tarde.'},429)
    if(claimError.message.includes('not_closed')) return reply({error:'Encerre a pesquisa antes de gerar a análise.'},409)
    return reply({error:'Não foi possível iniciar a análise. Atualize a página e tente novamente.'},503)
  }
  if(claim.status!=='started') return reply({pending:true},202)
  const model=process.env.OPENAI_ANALYSIS_MODEL || process.env.OPENAI_MODEL || 'gpt-4.1-mini-2025-04-14'
  try {
    const {data:results,error:resultsError}=await client.rpc('research_results',{p_id:id})
    if(resultsError || !results || results.total!==claim.count) throw new Error('results_unavailable')
    const questions=parseQuestions(research.perguntas)
    if(!questions?.length) throw new Error('invalid_questions')
    let rows:{answers:Record<string,string|number|string[]>}[]=[]
    if(options.includeText && questions.some(q=>q.type==='text')) {
      const {data,error}=await client.from('research_responses').select('answers').eq('research_id',id).order('created_at',{ascending:true}).order('id',{ascending:true}).range(0,199)
      if(error) throw new Error('responses_unavailable')
      rows=data||[]
    }
    const input=buildAnalysisInput(questions,results as ResearchResults,rows,research.objetivo,research.decisoes,options.includeText,options.isTest)
    const report=await generateResearchAnalysis(input,model)
    const {data:finished,error:finishError}=await client.rpc('finish_analysis',{p_id:id,p_run:claim.run,p_report:report,p_evidence:input.evidence,p_coverage:input.coverage,p_model:model})
    if(finishError || !finished) throw new Error('save_failed')
    const {data:analysis,error:loadError}=await client.from('research_analyses').select(columns).eq('research_id',id).eq('user_id',user.id).single()
    if(loadError) return reply({pending:true},202)
    revalidatePath('/pesquisas/'+id+'/resultados')
    return reply({analysis})
  } catch {
    await client.rpc('finish_analysis',{p_id:id,p_run:claim.run,p_report:null,p_evidence:null,p_coverage:null,p_model:model})
    return reply({error:'Não foi possível concluir a análise. As respostas estão preservadas. Tente novamente em alguns instantes.'},502)
  }
}
