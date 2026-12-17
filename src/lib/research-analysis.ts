import type { Question } from './questionnaire'
import type { Answers, ResearchResults } from './publication'

export type Evidence = { id: string; question: string; description: string; kind: 'metric' | 'text' }
export type AnalysisReport = {
  summary: string
  findings: { title: string; interpretation: string; evidenceIds: string[] }[]
  themes: { theme: string; evidenceIds: string[] }[]
  recommendations: { action: string; rationale: string; evidenceIds: string[] }[]
  limitations: string[]
}
export type AnalysisCoverage = { total: number; responsesReviewed: number; excerpts: number; includeText: boolean; isTest: boolean; truncated: boolean }
export type AnalysisInput = { objective: string; decisions: string; coverage: AnalysisCoverage; evidence: Evidence[] }

// Best-effort redaction, not anonymization. Raw text inclusion requires an explicit choice.
export function redactAnalysisText(value: string): string {
  return value.replace(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/gi,'[e-mail removido]')
    .replace(/https?:\/\/\S+|www\.\S+/gi,'[link removido]')
    .replace(/\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/g,'[documento removido]')
    .replace(/\b\d{2}\.?\d{3}\.?\d{3}\/?\d{4}-?\d{2}\b/g,'[documento removido]')
    .replace(/(?:\+?55[\s.-]?)?\(?\d{2}\)?[\s.-]?\d{4,5}[\s.-]?\d{4}\b/g,'[telefone removido]')
    .replace(/\b(?:me chamo|meu nome é)\s+[^,.;\n]+/gi,'[nome removido]')
}

export function scaleAverage(counts: { label: string; count: number }[]): number | null {
  const n = counts.reduce((sum, item) => sum + item.count, 0)
  return n ? counts.reduce((sum, item) => sum + Number(item.label) * item.count, 0) / n : null
}

export function buildAnalysisInput(questions: Question[], results: ResearchResults, rows: { answers: Answers }[], objective: string, decisions: string, includeText: boolean, isTest: boolean): AnalysisInput {
  const evidence: Evidence[] = []
  questions.forEach((q, index) => {
    const stats = results.questions[q.id] || { answered: 0, counts: [] }
    const question = redactAnalysisText(q.title)
    evidence.push({ id: `q${index + 1}`, question, kind:'metric', description: `${stats.answered} de ${results.total} participantes responderam a esta pergunta.` })
    stats.counts.forEach((option, i) => evidence.push({ id:`q${index+1}o${i+1}`, question, kind:'metric', description:`${redactAnalysisText(option.label)}: ${option.count} de ${stats.answered} respostas (${stats.answered ? (100*option.count/stats.answered).toFixed(1) : '0'}%).${q.type==='multiple' ? ' Múltipla escolha; percentuais podem somar mais de 100%.' : ''}` }))
    if(q.type==='scale') {
      const average=scaleAverage(stats.counts)
      if(average!==null) evidence.push({id:`q${index+1}mean`, question, kind:'metric',description:`Média da escala de 1 a 5: ${average.toFixed(2)}. Interprete os extremos conforme o enunciado; não é NPS.`})
    }
  })
  let excerpts=0, budget=40000, truncated=false
  if(includeText) for(const row of rows.slice(0,200)) for(const q of questions.filter(q=>q.type==='text')) {
    const answer=row.answers[q.id]
    if(typeof answer!=='string' || !answer.trim()) continue
    if(excerpts>=100 || budget<=0) {truncated=true; continue}
    const clean=redactAnalysisText(answer)
    const text=clean.slice(0,Math.min(1000,budget))
    if(text.length<clean.length) truncated=true
    budget-=text.length; excerpts++
    evidence.push({id:`t${excerpts}`, question:redactAnalysisText(q.title), kind:'text', description:text})
  }
  if(includeText && questions.some(q=>q.type==='text') && rows.length<results.total) truncated=true
  return { objective:redactAnalysisText(objective), decisions:redactAnalysisText(decisions), evidence,
    coverage:{total:results.total,responsesReviewed:includeText?Math.min(rows.length,200):0,excerpts,includeText,isTest,truncated} }
}

// Sobras de quantidade são cortadas (a API não recebe esses limites no schema). Conteúdo errado é rejeitado.
export const ANALYSIS_LIMITS = { findings: 8, themes: 6, recommendations: 6, limitations: 8, evidenceIds: 10 } as const
function trimExcess(value: unknown): unknown {
  if(!value || typeof value!=='object') return value
  const report={...(value as Record<string,unknown>)}
  for(const key of ['findings','themes','recommendations','limitations'] as const) {
    const list=report[key]
    if(!Array.isArray(list)) continue
    report[key]=list.slice(0,ANALYSIS_LIMITS[key]).map(item=>item && typeof item==='object' && Array.isArray(item.evidenceIds)
      ? {...item,evidenceIds:[...new Set(item.evidenceIds)].slice(0,ANALYSIS_LIMITS.evidenceIds)} : item)
  }
  return report
}

export function parseAnalysisReport(value: unknown, evidence: Evidence[]): AnalysisReport {
  if(!value || typeof value!=='object') throw new Error('invalid_output')
  const r=trimExcess(value) as AnalysisReport
  const text=(v:unknown,max=2000):v is string=>typeof v==='string' && v.trim().length>0 && v.length<=max
  const ids=(v:unknown,kind?:string)=>Array.isArray(v) && v.length>0 && v.length<=10 && new Set(v).size===v.length && v.every(id=>typeof id==='string' && evidence.some(e=>e.id===id && (!kind || e.kind===kind)))
  if(!text(r.summary,3000) || !Array.isArray(r.findings) || r.findings.length<1 || r.findings.length>8
    || r.findings.some(f=>!f || !text(f.title,200) || !text(f.interpretation) || !ids(f.evidenceIds))
    || !Array.isArray(r.themes) || r.themes.length>6 || r.themes.some(t=>!t || !text(t.theme,1000) || !ids(t.evidenceIds,'text'))
    || !Array.isArray(r.recommendations) || r.recommendations.length>6 || r.recommendations.some(a=>!a || !text(a.action,500) || !text(a.rationale,1500) || !ids(a.evidenceIds))
    || !Array.isArray(r.limitations) || r.limitations.length<1 || r.limitations.length>8 || r.limitations.some(l=>!text(l,1000))) throw new Error('invalid_output')
  return r
}
