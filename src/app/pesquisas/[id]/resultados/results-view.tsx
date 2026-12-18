import Link from 'next/link'
import { formatResearchDate, type ResearchResults } from '@/lib/publication'
import { TYPE_LABELS, type Question } from '@/lib/questionnaire'
import { scaleAverage } from '@/lib/research-analysis'
import AnalysisPanel, { type SavedAnalysis } from './analysis-panel'
import ui from '@/components/forms.module.css'
import css from '../workspace.module.css'
import r from './results.module.css'

export type ResultsViewProps = {
  id: string
  name: string
  objective: string
  closedAt: string | null
  questions: Question[]
  results: ResearchResults
  analysis: SavedAnalysis | null
  analysisAvailable: boolean
  aiAvailable: boolean
}

const percentFormat = (value: number) => value.toLocaleString('pt-BR', { maximumFractionDigits: 1 })

export default function ResultsView({ id, name, objective, closedAt, questions, results, analysis, analysisAvailable, aiAvailable }: ResultsViewProps) {
  return <div className={r.page} data-wide>
    <header className={r.top}>
      <Link className={r.back} href="/pesquisas">← Minhas pesquisas</Link>
      <div className={r.topRow}>
        <div>
          <p className={r.eyebrow}>Da coleta às decisões</p>
          <h1 className={r.pageTitle}>Resultados · {name}</h1>
        </div>
        <nav className={r.topActions} aria-label="Ações da pesquisa">
          <Link className={css.outline} href={'/pesquisas/' + id + '/respostas'}>Respostas individuais</Link>
          <Link className={ui.primary} href={'/pesquisas/' + id + '/relatorio?imprimir=1'}>Relatório em PDF</Link>
        </nav>
      </div>
    </header>

    <section className={r.hero} aria-label="Visão geral da pesquisa">
      <div>
        <p className={r.heroLabel}>Objetivo da pesquisa</p>
        <p className={r.objective}>{objective}</p>
      </div>
      <dl className={r.stats}>
        <div className={r.stat + ' ' + r.statMain}><dt>Respostas recebidas</dt><dd>{results.total}</dd></div>
        <div className={r.stat}><dt>Perguntas</dt><dd>{questions.length}</dd></div>
        <div className={r.stat}><dt>Coleta encerrada em</dt><dd>{formatResearchDate(closedAt)}</dd></div>
      </dl>
    </section>

    {results.total > 0 && results.total < 30 && <aside className={css.alerts} role="note">
      <h2 className={r.noteTitle}>Amostra pequena</h2>
      Há apenas {results.total} {results.total === 1 ? 'resposta' : 'respostas'}. Interprete os resultados como exploratórios; eles não demonstram o comportamento de todos os clientes.
    </aside>}

    <div className={r.layout}>
      <aside className={r.rail} aria-label="Nesta página">
        <p className={r.railTitle}>Nesta página</p>
        <ul className={r.railNav + ' ' + r.railMain}>
          <li><a href="#ai-heading">Análise por IA</a></li>
          <li><a href="#metrics-heading">Indicadores</a></li>
        </ul>
        {questions.length > 0 && <ol className={r.railNav + ' ' + r.railQuestions} aria-label="Perguntas">
          {questions.map((q, i) => <li key={q.id}><a href={'#pergunta-' + (i + 1)}><span className={r.railNumber}>{i + 1}</span><span className={r.railText}>{q.title}</span></a></li>)}
        </ol>}
      </aside>

      <div className={r.content}>
        <AnalysisPanel id={id} initial={analysis} available={analysisAvailable} hasResponses={results.total > 0} aiAvailable={aiAvailable} />

        <section className={r.section} aria-labelledby="metrics-heading">
          <div className={r.sectionHead}>
            <h2 id="metrics-heading" className={r.sectionTitle}>Indicadores por pergunta</h2>
            <p className={r.sectionNote}>Calculados pelo sistema sobre todas as respostas da coleta. Os percentuais consideram quem respondeu a cada pergunta; em múltipla escolha, a soma pode passar de 100%.</p>
          </div>
          <div className={r.metricGrid}>
            {questions.map((q, i) => {
              const stat = results.questions[q.id] || { answered: 0, counts: [] }
              const average = q.type === 'scale' ? scaleAverage(stat.counts) : null
              const top = Math.max(0, ...stat.counts.map(item => item.count))
              const unanswered = results.total - stat.answered
              return <article key={q.id} id={'pergunta-' + (i + 1)} className={r.metric}>
                <div className={r.metricHead}>
                  <span className={r.itemNumber} aria-hidden="true">{i + 1}</span>
                  <div>
                    <h3 className={r.metricTitle}><span className="sr-only">Pergunta {i + 1}: </span>{q.title}</h3>
                    <p className={r.metricMeta}>{TYPE_LABELS[q.type]} · {stat.answered} {stat.answered === 1 ? 'resposta' : 'respostas'}{unanswered > 0 ? ` · ${unanswered} sem resposta` : ''}</p>
                  </div>
                </div>
                {average !== null && <p className={r.average}><strong>{average.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}</strong> média em 5</p>}
                {q.type === 'text'
                  ? <Link className={r.openLink} href={'/pesquisas/' + id + '/respostas#individual'}>Ler comentários originais →</Link>
                  : <ul className={r.bars}>{stat.counts.map(item => {
                    const percent = stat.answered ? 100 * item.count / stat.answered : 0
                    const leading = top > 0 && item.count === top && stat.counts.length > 1
                    return <li key={item.label} data-top={leading}>
                      <div className={r.barTop}><span className={r.barLabel}>{item.label}</span><span className={r.barValue}><strong>{percentFormat(percent)}%</strong> · {item.count}</span></div>
                      <progress className={r.progress} data-top={leading} value={percent} max={100} aria-label={item.label + ': ' + item.count + ' respostas'} />
                    </li>
                  })}</ul>}
              </article>
            })}
          </div>
        </section>
      </div>
    </div>
  </div>
}
