"use client";
import { useEffect, useState } from 'react'
import { formatResearchDate } from '@/lib/publication'
import type { AnalysisReport, Evidence, AnalysisCoverage } from '@/lib/research-analysis'
import AiProgress, { ANALYSIS_PROGRESS } from '@/components/ai-progress'
import ui from '@/components/forms.module.css'
import css from '../workspace.module.css'

export type SavedAnalysis={status:'gerando'|'pronta'|'falhou';started_at:string;completed_at:string|null;response_count:number;include_text:boolean;is_test:boolean;report:AnalysisReport|null;evidence:Evidence[]|null;coverage:AnalysisCoverage|null}
export default function AnalysisPanel({id,initial,available,hasResponses,aiAvailable}:{id:string;initial:SavedAnalysis|null;available:boolean;hasResponses:boolean;aiAvailable:boolean}) {
  const [analysis,setAnalysis]=useState(initial)
  const [pending,setPending]=useState(false)
  const [includeText,setIncludeText]=useState(initial?.include_text??false)
  const [isTest,setIsTest]=useState(initial?.is_test??false)
  const [error,setError]=useState('')
  const generating=analysis?.status==='gerando' && Date.now()-Date.parse(analysis.started_at)<180000
  const waiting=pending||generating
  useEffect(()=>{
    if(!waiting) return
    const controller=new AbortController()
    let loading=false
    const timer=window.setInterval(async()=>{
      if(loading) return
      loading=true
      try {
        const response=await fetch('/api/pesquisas/'+id+'/analise',{cache:'no-store',signal:controller.signal})
        const body=await response.json()
        if(response.ok && body.analysis) {setAnalysis(body.analysis); if(body.analysis.status!=='gerando') setPending(false)}
      } catch { /* The original request or a manual retry can recover. */ }
      finally {loading=false}
    },5000)
    return ()=>{window.clearInterval(timer);controller.abort()}
  },[id,waiting])
  const report=analysis?.status==='pronta'?analysis.report:null
  const evidence=analysis?.evidence||[]
  const sources=(ids:string[])=><details className={css.analysisEvidence}><summary>Conferir evidências</summary>{ids.map(ref=>{
    const item=evidence.find(e=>e.id===ref)
    return item?<div key={ref}><strong>{item.question}</strong><p>{item.description}</p></div>:null
  })}</details>
  return <section className={css.stack} aria-labelledby="ai-heading">
    <h2 id="ai-heading" className={css.sectionTitle}>Análise por IA</h2>
    {report ? <>
      <p className={ui.hint}>Gerada em {formatResearchDate(analysis!.completed_at)} · {analysis!.response_count} respostas · Salva na sua conta.</p>
      {analysis?.is_test && <p className={ui.feedback}>Dados fictícios de teste. Esta análise não descreve clientes reais.</p>}
      <article className={css.configurationSummary}><h3 className={css.sectionTitle}>Resumo executivo</h3><p className={css.analysisText}>{report.summary}</p></article>
      <h3 className={css.sectionTitle}>Principais achados</h3>
      {report.findings.map((f,i)=><article key={i} className={css.configurationCard}><h4 className={css.sectionTitle}>{f.title}</h4><p className={css.analysisText}>{f.interpretation}</p>{sources(f.evidenceIds)}</article>)}
      {report.themes.length>0 && <><h3 className={css.sectionTitle}>Temas das respostas abertas</h3>{report.themes.map((t,i)=><article key={i} className={css.configurationCard}><p className={css.analysisText}>{t.theme}</p>{sources(t.evidenceIds)}</article>)}</>}
      <h3 className={css.sectionTitle}>Sugestões de ação — hipóteses a testar</h3>
      {report.recommendations.length===0 && <p className={ui.hint}>Os dados não sustentaram sugestões específicas nesta análise.</p>}
      {report.recommendations.map((r,i)=><article key={i} className={css.configurationCard}><h4 className={css.sectionTitle}>{r.action}</h4><p className={css.analysisText}>{r.rationale}</p>{sources(r.evidenceIds)}</article>)}
      <aside className={css.alerts}><h3>Limitações e cuidados</h3><ul>{report.limitations.map((l,i)=><li key={i}>{l}</li>)}</ul><p>Conteúdo gerado por IA, sujeito a erros. Confira as evidências antes de decidir.</p></aside>
      <p className={ui.hint}>{analysis?.coverage?.includeText ? `${analysis.coverage.excerpts} excertos de texto considerados. ${analysis.coverage.truncated?'Os textos foram amostrados ou encurtados; não representam necessariamente todos os comentários.':''}` : 'Esta análise não incluiu o conteúdo das respostas abertas.'} Os indicadores incluem todas as respostas.</p>
    </> : <div className={css.configurationCard}>
      <p className={css.analysisText}>Transforme os resultados em um resumo, achados e sugestões de ação ligados ao seu objetivo. A análise será salva para consultar novamente sem gerar outra chamada.</p>
      {!available ? <p role="alert" className={ui.hint}>A análise por IA está temporariamente indisponível. Tente novamente mais tarde.</p> : !hasResponses ? <p className={ui.hint}>Não há respostas para analisar.</p> : <>
        <fieldset className={css.editorFieldset} disabled={waiting}>
          <label className={css.check}><input type="checkbox" checked={includeText} onChange={e=>setIncludeText(e.target.checked)} />Incluir respostas abertas na análise</label>
          <p className={ui.hint}>Objetivo, decisões, perguntas e indicadores serão enviados à Anthropic (Claude), que processa o conteúdo para gerar a análise. Ao incluir comentários, revise-os antes para evitar dados pessoais. E-mails, telefones e documentos comuns são filtrados, mas a filtragem não garante anonimização completa.</p>
          <label className={css.check}><input type="checkbox" checked={isTest} onChange={e=>setIsTest(e.target.checked)} />Esta pesquisa usa dados fictícios para teste</label>
        </fieldset>
        {(analysis?.status==='falhou' || (analysis?.status==='gerando' && !generating)) && <p role="status" className={ui.hint}>A tentativa anterior não foi concluída. Você pode tentar novamente.</p>}
        <button className={ui.primary} disabled={waiting||!aiAvailable} onClick={async()=>{
          setPending(true);setError('')
          try {
            const response=await fetch('/api/pesquisas/'+id+'/analise',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({includeText,isTest}),signal:AbortSignal.timeout(90000)})
            const body=await response.json()
            if(!response.ok){setError(body.error||'Não foi possível gerar.');return}
            if(body.analysis)setAnalysis(body.analysis)
            else if(body.pending)setAnalysis({status:'gerando',started_at:new Date().toISOString(),completed_at:null,response_count:0,include_text:includeText,is_test:isTest,report:null,evidence:null,coverage:null})
          } catch {setError('A conexão foi interrompida. Atualize a página para consultar o resultado antes de tentar novamente.')}
          finally {setPending(false)}
        }}>{waiting?'Analisando respostas…':'Gerar análise com IA'}</button>
        {waiting && <><AiProgress plan={ANALYSIS_PROGRESS} since={analysis?.status==='gerando'?Date.parse(analysis.started_at):undefined} /><p className={ui.hint}>O resultado é salvo na sua conta. Você pode sair desta página e voltar depois para ver a análise.</p></>}
        {!aiAvailable && <p className={ui.hint}>Configure a chave da Anthropic (ANTHROPIC_API_KEY) no servidor para gerar a análise.</p>}
      </>}
      {error && <p role="alert" className={ui.feedback+' '+ui.error}>{error}</p>}
    </div>}
  </section>
}
