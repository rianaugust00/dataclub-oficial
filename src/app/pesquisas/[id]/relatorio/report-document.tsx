import { formatResearchDate, type ResearchResults } from '@/lib/publication'
import { TYPE_LABELS, type Question } from '@/lib/questionnaire'
import { scaleAverage, type AnalysisCoverage, type AnalysisReport, type Evidence } from '@/lib/research-analysis'
import css from './report.module.css'

export type ReportData = {
  research: {
    name: string; type: string; objective: string; decisions: string; company: string; audience: string; region: string
    startsAt: string | null; endsAt: string | null; target: number | null; reward: string
  }
  questions: Question[]
  results: ResearchResults
  analysis: { report: AnalysisReport; evidence: Evidence[]; coverage: AnalysisCoverage | null; responseCount: number; completedAt: string | null; isTest: boolean } | null
}

const percent = (value: number) => value.toLocaleString('pt-BR', { maximumFractionDigits: 1 })

export default function ReportDocument({ research, questions, results, analysis }: ReportData) {
  const report = analysis?.report
  const coverage = analysis?.coverage
  const basis = (ids: string[]) => {
    const items = ids.map(id => analysis?.evidence.find(e => e.id === id)).filter((e): e is Evidence => !!e)
    return items.length ? <div className={css.basis}><p className={css.basisTitle}>Evidências</p><ul>{items.map(item => <li key={item.id}><strong>{item.question}</strong> — {item.description}</li>)}</ul></div> : null
  }
  const missing = <p className={css.notice}>A análise por IA ainda não foi gerada. Gere-a na tela de resultados e abra o relatório de novo para preencher esta seção.</p>
  return <article className={css.report}>
    <header className={css.cover}>
      <p className={css.brand}>DataClub</p>
      <p className={css.eyebrow}>Relatório de pesquisa · {research.type}</p>
      <h1>{research.name}</h1>
      {research.company && <p className={css.company}>{research.company}</p>}
      <dl className={css.facts}>
        <div><dt>Respostas recebidas</dt><dd className={css.factMain}>{results.total}</dd></div>
        <div><dt>Perguntas</dt><dd>{questions.length}</dd></div>
        <div><dt>Coleta</dt><dd>{formatResearchDate(research.startsAt)} a {formatResearchDate(research.endsAt)}</dd></div>
        <div><dt>Análise por IA</dt><dd>{analysis ? 'Gerada em ' + formatResearchDate(analysis.completedAt) : 'Não gerada'}</dd></div>
      </dl>
    </header>
    {analysis?.isTest && <p className={css.warning}><strong>Dados fictícios de teste.</strong> Este relatório não descreve clientes reais.</p>}

    <section aria-labelledby="r-resumo">
      <h2 id="r-resumo">Resumo executivo</h2>
      {report ? <p className={css.lead}>{report.summary}</p> : missing}
    </section>

    <section aria-labelledby="r-objetivo">
      <h2 id="r-objetivo">1. Objetivo e contexto</h2>
      <p className={css.text}>{research.objective}</p>
      {research.decisions && <p className={css.text}><strong>Decisões que a pesquisa apoia:</strong> {research.decisions}</p>}
      <p className={css.text}><strong>Público pretendido:</strong> {research.audience}{research.region && ' · ' + research.region}</p>
    </section>

    <section aria-labelledby="r-metodo">
      <h2 id="r-metodo">2. Metodologia</h2>
      <p>Questionário on-line com {questions.length} perguntas, respondido por link público, sem identificação dos participantes. A plataforma não coleta dados pessoais: o que se sabe sobre quem respondeu vem das perguntas do próprio questionário.</p>
      <dl className={css.details}>
        <div><dt>Início da coleta</dt><dd>{formatResearchDate(research.startsAt)}</dd></div>
        <div><dt>Encerramento</dt><dd>{formatResearchDate(research.endsAt)}</dd></div>
        <div><dt>Respostas</dt><dd>{results.total}</dd></div>
        <div><dt>Meta</dt><dd>{research.target ?? 'Não definida'}</dd></div>
        <div><dt>Recompensa</dt><dd>{research.reward || 'Sem recompensa'}</dd></div>
      </dl>
      <p className={css.muted}>A participação é voluntária e a amostra não é probabilística: os números descrevem quem respondeu, não toda a população. Não há garantia de uma única resposta por pessoa.</p>
      {results.total > 0 && results.total < 30 && <p className={css.warning}>Com {results.total} {results.total === 1 ? 'resposta' : 'respostas'}, os resultados são exploratórios.</p>}
    </section>

    <section aria-labelledby="r-indicadores">
      <h2 id="r-indicadores">3. Indicadores por pergunta</h2>
      <p className={css.muted}>Calculados pelo sistema sobre todas as respostas. Os percentuais consideram quem respondeu a cada pergunta; em múltipla escolha, a soma pode passar de 100%.</p>
      {questions.map((q, i) => {
        const stat = results.questions[q.id] || { answered: 0, counts: [] }
        const average = q.type === 'scale' ? scaleAverage(stat.counts) : null
        const top = Math.max(0, ...stat.counts.map(item => item.count))
        const unanswered = results.total - stat.answered
        return <div key={q.id} className={css.block}>
          <h3>3.{i + 1} {q.title}</h3>
          <p className={css.muted}>{TYPE_LABELS[q.type]} · {stat.answered} {stat.answered === 1 ? 'resposta' : 'respostas'}{unanswered > 0 && ` · ${unanswered} sem resposta`}{average !== null && ' · média ' + average.toLocaleString('pt-BR', { maximumFractionDigits: 2 }) + ' de 5'}</p>
          {q.type === 'text' ? <p className={css.muted}>Os comentários originais não são reproduzidos neste relatório.</p> : <table>
            <thead><tr><th scope="col">Alternativa</th><th scope="col"><span className={css.srOnly}>Proporção</span></th><th scope="col">Respostas</th><th scope="col">%</th></tr></thead>
            <tbody>{stat.counts.map(item => {
              const share = stat.answered ? 100 * item.count / stat.answered : 0
              const leading = top > 0 && item.count === top && stat.counts.length > 1
              return <tr key={item.label} className={leading ? css.leading : undefined}>
                <td>{item.label}</td>
                <td className={css.barCell} aria-hidden="true"><span className={css.barTrack}><span className={css.barFill} style={{ width: share + '%' }} /></span></td>
                <td>{item.count}</td><td>{percent(share)}%</td>
              </tr>
            })}</tbody>
          </table>}
        </div>
      })}
    </section>

    <section aria-labelledby="r-achados">
      <h2 id="r-achados">4. Principais achados</h2>
      {report ? report.findings.map((finding, i) => <div key={i} className={css.block}><h3>4.{i + 1} {finding.title}</h3><p className={css.text}>{finding.interpretation}</p>{basis(finding.evidenceIds)}</div>) : missing}
    </section>

    <section aria-labelledby="r-temas">
      <h2 id="r-temas">5. Temas das respostas abertas</h2>
      {!report ? missing : report.themes.length
        ? report.themes.map((theme, i) => <div key={i} className={css.block}><h3>5.{i + 1} Tema</h3><p className={css.text}>{theme.theme}</p>{basis(theme.evidenceIds)}</div>)
        : <p className={css.muted}>A análise não identificou temas em respostas abertas, ou elas não foram incluídas.</p>}
    </section>

    <section aria-labelledby="r-acoes">
      <h2 id="r-acoes">6. Sugestões de ação</h2>
      {!report ? missing : report.recommendations.length ? <>
        <p className={css.muted}>São hipóteses a testar, não conclusões comprovadas. Valide antes de investir.</p>
        {report.recommendations.map((item, i) => <div key={i} className={css.block}><h3>6.{i + 1} {item.action}</h3><p className={css.text}>{item.rationale}</p>{basis(item.evidenceIds)}</div>)}
      </> : <p className={css.muted}>Os dados não sustentaram sugestões específicas nesta análise.</p>}
    </section>

    <section aria-labelledby="r-limites">
      <h2 id="r-limites">7. Limitações e cuidados</h2>
      {report ? <>
        <ul className={css.list}>{report.limitations.map((item, i) => <li key={i}>{item}</li>)}</ul>
        <p className={css.muted}>{coverage?.includeText
          ? `${coverage.excerpts} excertos de texto considerados. ${coverage.truncated ? 'Os textos foram amostrados ou encurtados; não representam necessariamente todos os comentários.' : ''}`
          : 'Esta análise não incluiu o conteúdo das respostas abertas.'} Os indicadores incluem todas as respostas.</p>
        <p className={css.muted}>Análise gerada por IA em {formatResearchDate(analysis.completedAt)}, com base em {analysis.responseCount} respostas. Conteúdo sujeito a erros: confira as evidências antes de decidir.</p>
      </> : missing}
    </section>
  </article>
}
