"use client";
import { useEffect, useState } from 'react'
import { formatResearchDate } from '@/lib/publication'
import type { AnalysisReport, Evidence, AnalysisCoverage } from '@/lib/research-analysis'
import AiProgress, { ANALYSIS_PROGRESS } from '@/components/ai-progress'
import ui from '@/components/forms.module.css'
import css from '../workspace.module.css'
import r from './results.module.css'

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
  const sources=(ids:string[])=>{
    const items=ids.map(ref=>evidence.find(e=>e.id===ref)).filter((e):e is Evidence=>!!e)
    return items.length>0?<details className={r.evidence}><summary>Conferir evidências ({items.length})</summary>{items.map(item=><div key={item.id}><strong>{item.question}</strong><p>{item.description}</p></div>)}</details>:null
  }
  return <section className={r.section} aria-labelledby="ai-heading">
    <div className={r.sectionHead}>
      <h2 id="ai-heading" className={r.sectionTitle}>Análise por IA</h2>
      {report ? <ul className={r.meta} aria-label="Dados da análise">
        <li>Gerada em {formatResearchDate(analysis!.completed_at)}</li><li>{analysis!.response_count} respostas</li><li>Salva na sua conta</li>
        {analysis?.is_test && <li className={r.metaTest}>Dados fictícios de teste</li>}
      </ul> : <p className={r.sectionNote}>Um resumo, achados e sugestões de ação ligados ao objetivo da pesquisa.</p>}
    </div>
    {report ? <>
      {analysis?.is_test && <p className={r.footnote} role="note">Esta análise usa dados fictícios de teste e não descreve clientes reais.</p>}
      <article className={r.summary}><h3 className={r.summaryLabel}><span>Resumo executivo</span></h3><p className={r.summaryText}>{report.summary}</p></article>
      <div className={r.block}>
        <h3 className={r.subTitle}>Principais achados</h3>
        <ol className={r.items}>{report.findings.map((f,i)=><li key={i} className={r.item}><span className={r.itemNumber} aria-hidden="true">{i+1}</span><div className={r.itemBody}><h4 className={r.itemTitle}>{f.title}</h4><p className={r.itemText}>{f.interpretation}</p>{sources(f.evidenceIds)}</div></li>)}</ol>
      </div>
      {report.themes.length>0 && <div className={r.block}>
        <h3 className={r.subTitle}>Temas das respostas abertas</h3>
        <ul className={r.items}>{report.themes.map((t,i)=><li key={i} className={r.item}><span className={r.itemNumber} aria-hidden="true">{i+1}</span><div className={r.itemBody}><p className={r.itemText+' '+r.themeText}>{t.theme}</p>{sources(t.evidenceIds)}</div></li>)}</ul>
      </div>}
      <div className={r.block}>
        <div><h3 className={r.subTitle}>Sugestões de ação</h3><p className={r.subNote}>São hipóteses para testar, não conclusões. Valide antes de investir.</p></div>
        {report.recommendations.length===0
          ? <p className={r.footnote}>Os dados não sustentaram sugestões específicas nesta análise.</p>
          : <ul className={r.items}>{report.recommendations.map((rec,i)=><li key={i} className={r.item}><span className={r.itemNumber} aria-hidden="true">{i+1}</span><div className={r.itemBody}><p className={r.itemHypothesis}>Hipótese a testar</p><h4 className={r.itemTitle}>{rec.action}</h4><p className={r.itemText}>{rec.rationale}</p>{sources(rec.evidenceIds)}</div></li>)}</ul>}
      </div>
      <aside className={css.alerts+' '+r.limits}><h3>Limitações e cuidados</h3><ul>{report.limitations.map((l,i)=><li key={i}>{l}</li>)}</ul><p>Conteúdo gerado por IA, sujeito a erros. Confira as evidências antes de decidir.</p></aside>
      <p className={r.footnote}>{analysis?.coverage?.includeText ? `${analysis.coverage.excerpts} excertos de texto considerados. ${analysis.coverage.truncated?'Os textos foram amostrados ou encurtados; não representam necessariamente todos os comentários.':''}` : 'Esta análise não incluiu o conteúdo das respostas abertas.'} Os indicadores incluem todas as respostas.</p>
    </> : <div className={r.generate}>
      <div className={r.generateIntro}>
        <h3 className={r.subTitle}>Transforme os números em decisões</h3>
        <p>A IA lê o objetivo da pesquisa e os indicadores calculados e entrega:</p>
        <ul className={r.deliverables}><li>Um resumo executivo</li><li>Os principais achados, cada um com as evidências</li><li>Sugestões de ação, apresentadas como hipóteses a testar</li><li>Limitações e cuidados na leitura</li></ul>
        <p>A análise é salva na sua conta: você consulta quando quiser, sem gerar outra chamada.</p>
      </div>
      <div className={r.generateForm}>
      {!available ? <p role="alert" className={ui.hint}>A análise por IA está temporariamente indisponível. Tente novamente mais tarde.</p> : !hasResponses ? <p className={ui.hint}>Não há respostas para analisar.</p> : <>
        <fieldset className={css.editorFieldset} disabled={waiting}>
          <label className={css.check}><input type="checkbox" checked={includeText} onChange={e=>setIncludeText(e.target.checked)} />Incluir respostas abertas na análise</label>
          <p className={r.privacy}>Objetivo, decisões, perguntas e indicadores serão enviados à Anthropic (Claude), que processa o conteúdo para gerar a análise. Ao incluir comentários, revise-os antes para evitar dados pessoais. E-mails, telefones e documentos comuns são filtrados, mas a filtragem não garante anonimização completa.</p>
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
      </div>
    </div>}
  </section>
}
