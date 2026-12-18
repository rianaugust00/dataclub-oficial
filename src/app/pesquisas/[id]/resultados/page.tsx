import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getSessionUser } from '@/lib/supabase/session'
import { UUID_PATTERN } from '@/lib/research-draft'
import { logServerError } from '@/lib/errors'
import { collectionState, type ResearchResults } from '@/lib/publication'
import { parseQuestions } from '@/lib/questionnaire'
import { claudeConfigured } from '@/lib/claude'
import { type SavedAnalysis } from './analysis-panel'
import ResultsView from './results-view'
import ui from '@/components/forms.module.css'
import css from '../workspace.module.css'

export default async function ResultsPage({params}:{params:Promise<{id:string}>}) {
  const {id}=await params
  if(!UUID_PATTERN.test(id)) notFound()
  const client=await createClient()
  const user=await getSessionUser()
  if(!user)redirect('/login')
  // As três consultas não dependem umas das outras (o RLS e o filtro de dono valem para todas): rodam juntas, uma ida ao banco só.
  const [{data:research,error},{data:raw,error:resultsError},{data:analysis,error:analysisError}]=await Promise.all([
    client.from('pesquisas').select('*').eq('id',id).eq('usuario_id',user.id).maybeSingle(),
    client.rpc('resultados_pesquisa',{p_id:id}),
    client.from('analises_pesquisa').select('status,started_at:iniciada_em,completed_at:concluida_em,response_count:total_respostas,include_text:incluir_texto,is_test:eh_teste,report:relatorio,evidence:evidencias,coverage:cobertura').eq('pesquisa_id',id).eq('usuario_id',user.id).maybeSingle(),
  ])
  if(error)logServerError('pagina.resultados',error,{pesquisa:id})
  if(error)return <p role="alert">Não foi possível carregar os resultados.</p>
  if(!research)notFound()
  if(collectionState(research)!=='closed')return <div className={ui.editor}><h1 className={ui.title}>Resultados disponíveis após o encerramento</h1><p className={ui.description}>Encerre a coleta para analisar o conjunto final de respostas.</p><Link className={css.returnLink} href={'/pesquisas/'+id+'/respostas'}>Voltar à coleta →</Link></div>
  if(resultsError)logServerError('pagina.resultados.calcular',resultsError,{pesquisa:id})
  if(resultsError||!raw)return <p role="alert">Não foi possível calcular os resultados. Tente novamente.</p>
  const results=raw as ResearchResults
  if(analysisError)logServerError('pagina.resultados.analise',analysisError,{pesquisa:id})
  const questions=parseQuestions(research.perguntas)||[]
  return <ResultsView id={id} name={research.nome} objective={research.objetivo} closedAt={research.encerrada_em||research.fim_em} questions={questions} results={results} analysis={analysis as SavedAnalysis|null} analysisAvailable={!analysisError} aiAvailable={claudeConfigured()} />
}
