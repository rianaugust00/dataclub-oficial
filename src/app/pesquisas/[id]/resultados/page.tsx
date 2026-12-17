import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { UUID_PATTERN } from '@/lib/research-draft'
import { logServerError } from '@/lib/errors'
import { collectionState, formatResearchDate, type ResearchResults } from '@/lib/publication'
import { parseQuestions, TYPE_LABELS } from '@/lib/questionnaire'
import { scaleAverage } from '@/lib/research-analysis'
import { claudeConfigured } from '@/lib/claude'
import AnalysisPanel, { type SavedAnalysis } from './analysis-panel'
import ui from '@/components/forms.module.css'
import css from '../workspace.module.css'

export default async function ResultsPage({params}:{params:Promise<{id:string}>}) {
  const {id}=await params
  if(!UUID_PATTERN.test(id)) notFound()
  const client=await createClient()
  const {data:{user}}=await client.auth.getUser()
  if(!user)redirect('/login')
  const {data:research,error}=await client.from('pesquisas').select('*').eq('id',id).eq('usuario_id',user.id).maybeSingle()
  if(error)logServerError('pagina.resultados',error,{pesquisa:id})
  if(error)return <p role="alert">Não foi possível carregar os resultados.</p>
  if(!research)notFound()
  if(collectionState(research)!=='closed')return <div className={ui.editor}><h1 className={ui.title}>Resultados disponíveis após o encerramento</h1><p className={ui.description}>Encerre a coleta para analisar o conjunto final de respostas.</p><Link className={css.returnLink} href={'/pesquisas/'+id+'/respostas'}>Voltar à coleta →</Link></div>
  const {data:raw,error:resultsError}=await client.rpc('resultados_pesquisa',{p_id:id})
  if(resultsError)logServerError('pagina.resultados.calcular',resultsError,{pesquisa:id})
  if(resultsError||!raw)return <p role="alert">Não foi possível calcular os resultados. Tente novamente.</p>
  const results=raw as ResearchResults
  const {data:analysis,error:analysisError}=await client.from('analises_pesquisa').select('status,started_at:iniciada_em,completed_at:concluida_em,response_count:total_respostas,include_text:incluir_texto,is_test:eh_teste,report:relatorio,evidence:evidencias,coverage:cobertura').eq('pesquisa_id',id).eq('usuario_id',user.id).maybeSingle()
  if(analysisError)logServerError('pagina.resultados.analise',analysisError,{pesquisa:id})
  const questions=parseQuestions(research.perguntas)||[]
  return <div className={ui.editor}>
    <Link className={css.returnLink} href="/pesquisas">← Minhas pesquisas</Link>
    <header className={ui.editorHeader}><p className={css.eyebrow}>Da coleta às decisões</p><h1 className={ui.title}>Resultados · {research.nome}</h1></header>
    <nav className={css.toolbar} aria-label="Pesquisa"><Link className={css.outline} href={'/pesquisas/'+id+'/respostas'}>Respostas individuais</Link><a className={css.outline} href="#ai-heading">Análise por IA</a><Link className={css.outline} href={'/pesquisas/'+id+'/relatorio'}>Relatório em PDF</Link></nav>
    <section className={css.configurationSummary}><h2 className={css.sectionTitle}>Objetivo da pesquisa</h2><p className={css.analysisText}>{research.objetivo}</p><dl className={css.summaryList}>
      <div><dt>Respostas</dt><dd className={css.responseTotal}>{results.total}</dd></div><div><dt>Perguntas</dt><dd>{questions.length}</dd></div><div><dt>Encerramento</dt><dd>{formatResearchDate(research.encerrada_em||research.fim_em)}</dd></div>
    </dl></section>
    {results.total>0 && results.total<30 && <p className={ui.feedback}>Há apenas {results.total} respostas. Interprete os resultados como exploratórios; eles não demonstram o comportamento de todos os clientes.</p>}
    <section className={css.stack} aria-labelledby="metrics-heading"><h2 id="metrics-heading" className={css.sectionTitle}>Indicadores calculados</h2><p className={ui.hint}>Todas as respostas da coleta. Percentuais por pergunta respondida; múltipla escolha pode ultrapassar 100%. Esses números são calculados pelo sistema.</p>
      {questions.map((q,i)=>{
        const stat=results.questions[q.id]||{answered:0,counts:[]}
        const average=q.type==='scale'?scaleAverage(stat.counts):null
        return <article key={q.id} className={css.question}><h3 className={css.sectionTitle}>{i+1}. {q.title}</h3><p className={ui.hint}>{TYPE_LABELS[q.type]} · {stat.answered} respostas · {results.total-stat.answered} não responderam</p>
          {average!==null && <p>Média: <strong>{average.toLocaleString('pt-BR',{maximumFractionDigits:2})} / 5</strong></p>}
          {q.type==='text'?<Link className={css.returnLink} href={'/pesquisas/'+id+'/respostas#individual'}>Ler comentários originais →</Link>:stat.counts.map(item=>{
            const percent=stat.answered?100*item.count/stat.answered:0
            return <div key={item.label} className={css.answerDistribution}><div><span>{item.label}</span><span>{item.count} · {percent.toLocaleString('pt-BR',{maximumFractionDigits:1})}%</span></div><progress className={css.responseProgress} value={percent} max={100} aria-label={item.label+': '+item.count+' respostas'} /></div>
          })}</article>
      })}
    </section>
    <AnalysisPanel id={id} initial={analysis as SavedAnalysis|null} available={!analysisError} hasResponses={results.total>0} aiAvailable={claudeConfigured()} />
  </div>
}
