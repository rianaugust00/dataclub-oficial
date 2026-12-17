import { formatResearchDate, type ResearchResults } from '@/lib/publication'
import { TYPE_LABELS, type Question } from '@/lib/questionnaire'
import { scaleAverage, type AnalysisReport, type Evidence } from '@/lib/research-analysis'
import css from './report.module.css'

export type ReportData = {
  research: {
    name: string; type: string; objective: string; decisions: string; company: string; audience: string; region: string
    startsAt: string | null; endsAt: string | null; target: number | null; reward: string
  }
  questions: Question[]
  results: ResearchResults
  analysis: { report: AnalysisReport; evidence: Evidence[]; responseCount: number; completedAt: string | null; isTest: boolean } | null
}

export default function ReportDocument({ research, questions, results, analysis }: ReportData) {
  const report = analysis?.report
  const basis = (ids: string[]) => <ul className={css.basis}>{ids.map(id => {
    const item = analysis?.evidence.find(e => e.id === id)
    return item ? <li key={id}>{item.question} — {item.description}</li> : null
  })}</ul>
  const missing = <p className={css.muted}>A análise por IA ainda não foi gerada. Gere-a na tela de resultados para preencher esta seção.</p>
  return <article className={css.report}>
    <header>
      <p className={css.eyebrow}>Relatório de pesquisa · {research.type}</p>
      <h1>{research.name}</h1>
      {research.company && <p className={css.muted}>{research.company}</p>}
    </header>
    {analysis?.isTest && <p className={css.warning}>Dados fictícios de teste. Este relatório não descreve clientes reais.</p>}

    <section>
      <h2>1. Objetivo da pesquisa</h2>
      <p className={css.text}>{research.objective}</p>
      {research.decisions && <p className={css.text}><strong>Decisões que a pesquisa apoia:</strong> {research.decisions}</p>}
    </section>

    <section>
      <h2>2. Metodologia</h2>
      <p>Questionário on-line com {questions.length} perguntas, respondido por link público, sem identificação dos participantes.</p>
      <dl className={css.facts}>
        <div><dt>Início da coleta</dt><dd>{formatResearchDate(research.startsAt)}</dd></div>
        <div><dt>Encerramento</dt><dd>{formatResearchDate(research.endsAt)}</dd></div>
        <div><dt>Respostas</dt><dd>{results.total}</dd></div>
        <div><dt>Meta</dt><dd>{research.target ?? 'Não definida'}</dd></div>
        <div><dt>Recompensa</dt><dd>{research.reward || 'Sem recompensa'}</dd></div>
      </dl>
      <p className={css.muted}>A participação é voluntária e a amostra não é probabilística: os números descrevem quem respondeu, não toda a população. Não há garantia de uma única resposta por pessoa.</p>
      {results.total > 0 && results.total < 30 && <p className={css.warning}>Com {results.total} respostas, os resultados são exploratórios.</p>}
    </section>

    <section>
      <h2>3. Perfil dos participantes</h2>
      <p className={css.text}><strong>Público pretendido:</strong> {research.audience}{research.region && ' · ' + research.region}</p>
      <p className={css.muted}>A plataforma não coleta dados de identificação. O que se sabe sobre quem respondeu vem das perguntas do próprio questionário, apresentadas a seguir.</p>
    </section>

    <section>
      <h2>4. Principais resultados</h2>
      {questions.map((q, i) => {
        const stat = results.questions[q.id] || { answered: 0, counts: [] }
        const average = q.type === 'scale' ? scaleAverage(stat.counts) : null
        return <div key={q.id} className={css.block}>
          <h3>{i + 1}. {q.title}</h3>
          <p className={css.muted}>{TYPE_LABELS[q.type]} · {stat.answered} respostas{average !== null && ' · média ' + average.toLocaleString('pt-BR', { maximumFractionDigits: 2 }) + ' de 5'}</p>
          {q.type === 'text' ? <p className={css.muted}>Os comentários originais não são reproduzidos neste relatório.</p> : <table>
            <thead><tr><th scope="col">Alternativa</th><th scope="col">Respostas</th><th scope="col">%</th></tr></thead>
            <tbody>{stat.counts.map(item => <tr key={item.label}><td>{item.label}</td><td>{item.count}</td><td>{(stat.answered ? 100 * item.count / stat.answered : 0).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%</td></tr>)}</tbody>
          </table>}
        </div>
      })}
    </section>

    <section>
      <h2>5. Análises</h2>
      {report ? report.findings.map((finding, i) => <div key={i} className={css.block}><h3>{finding.title}</h3><p className={css.text}>{finding.interpretation}</p>{basis(finding.evidenceIds)}</div>) : missing}
    </section>

    <section>
      <h2>6. Insights das respostas abertas</h2>
      {!report ? missing : report.themes.length ? <ul>{report.themes.map((theme, i) => <li key={i}>{theme.theme}</li>)}</ul>
        : <p className={css.muted}>A análise não identificou temas em respostas abertas, ou elas não foram incluídas.</p>}
    </section>

    <section>
      <h2>7. Recomendações</h2>
      {!report ? missing : report.recommendations.length ? <>
        <p className={css.muted}>Hipóteses de ação a testar, não conclusões comprovadas.</p>
        {report.recommendations.map((item, i) => <div key={i} className={css.block}><h3>{item.action}</h3><p className={css.text}>{item.rationale}</p>{basis(item.evidenceIds)}</div>)}
      </> : <p className={css.muted}>Os dados não sustentaram sugestões específicas.</p>}
    </section>

    <section>
      <h2>8. Conclusão</h2>
      {report ? <>
        <p className={css.text}>{report.summary}</p>
        <h3>Limitações</h3>
        <ul>{report.limitations.map((item, i) => <li key={i}>{item}</li>)}</ul>
        <p className={css.muted}>Seções 5 a 8 geradas por IA em {formatResearchDate(analysis.completedAt)}, com base em {analysis.responseCount} respostas. Podem conter erros: confira antes de decidir.</p>
      </> : missing}
    </section>
  </article>
}
