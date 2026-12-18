import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getSessionUser } from '@/lib/supabase/session'
import { UUID_PATTERN } from '@/lib/research-draft'
import { logServerError } from '@/lib/errors'
import { parseQuestions, TYPE_LABELS } from '@/lib/questionnaire'
import { collectionState, COLLECTION_LABELS, formatDay, formatResearchDate, type ResearchResults, type Answers } from '@/lib/publication'
import CollectionControls from './collection-controls'
import ui from '@/components/forms.module.css'
import css from '../workspace.module.css'

export default async function ResponsesPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ page?: string }> }) {
  const { id } = await params
  if (!UUID_PATTERN.test(id)) notFound()
  const client = await createClient()
  const user = await getSessionUser()
  if (!user) redirect('/login')
  const rawPage = Number((await searchParams).page || 1)
  const requestedPage = Number.isSafeInteger(rawPage) ? Math.max(1, rawPage) : 1
  const fetchRows = (page: number) => client.from('respostas_pesquisa').select('id,criado_em,answers:respostas').eq('pesquisa_id', id)
    .order('criado_em', { ascending: false }).order('id', { ascending: false }).range((page - 1) * 20, page * 20 - 1)
  // Pesquisa, totais e a página pedida de respostas não dependem uns dos outros: uma ida ao banco só.
  const [{ data: research, error }, { data: rawResults, error: resultsError }, firstRows] = await Promise.all([
    client.from('pesquisas').select('*').eq('id', id).eq('usuario_id', user.id).maybeSingle(),
    client.rpc('resultados_pesquisa', { p_id: id }),
    fetchRows(requestedPage),
  ])
  if (error) logServerError('pagina.respostas', error, { pesquisa: id })
  if (error) return <p role="alert">Não foi possível carregar a pesquisa. Atualize a página.</p>
  if (!research) notFound()
  if (!research.publicada_em) redirect('/pesquisas/' + id)
  if (resultsError) logServerError('pagina.respostas.totais', resultsError, { pesquisa: id })
  if (resultsError || !rawResults) return <p role="alert">Não foi possível carregar as respostas. Atualize a página.</p>
  const results = rawResults as ResearchResults
  const lastPage = Math.max(1, Math.ceil(results.total / 20))
  const page = Math.min(lastPage, requestedPage)
  // Sem a migração de recompensas, a coluna não existe e nada é consultado.
  const hasReward = !!research.recompensa && research.recompensa !== 'nenhuma'
  let coupons: { quantity: number; delivered: number; used: number } | null = null
  // Cupons (só se houver recompensa) e, no raro caso de a página pedida passar do fim, as respostas da última página.
  const [couponResult, rowsResult] = await Promise.all([
    hasReward ? client.rpc('resumo_cupons', { p_id: id }) : Promise.resolve(null),
    page === requestedPage ? Promise.resolve(firstRows) : fetchRows(page),
  ])
  if (couponResult) {
    if (couponResult.error) logServerError('pagina.respostas.cupons', couponResult.error, { pesquisa: id })
    coupons = couponResult.data
  }
  const { data: rows, error: responseError } = rowsResult
  if (responseError) logServerError('pagina.respostas.lista', responseError, { pesquisa: id })
  const questions = parseQuestions(research.perguntas) || []
  const state = collectionState(research)
  const responses = (rows || []) as { id: string; criado_em: string; answers: Answers }[]
  return <div className={ui.editor}>
    <Link href="/pesquisas" className={css.returnLink}>← Minhas pesquisas</Link>
    <header className={ui.editorHeader}><p className={css.eyebrow}>Coleta e acompanhamento</p><h1 className={ui.title}>{research.nome}</h1><p className={ui.description}>Respostas da sua pesquisa · {COLLECTION_LABELS[state]}</p></header>
    {state==='closed' && <div className={css.toolbar}><Link className={ui.primary} href={'/pesquisas/'+id+'/resultados'}>Ver resultados e análise por IA →</Link></div>}
    <section className={css.configurationSummary} aria-label="Visão geral da coleta">
      <dl className={css.summaryList}>
        <div><dt>Respostas recebidas</dt><dd className={css.responseTotal}>{results.total.toLocaleString('pt-BR')}</dd></div>
        <div><dt>Meta</dt><dd>{research.meta_respostas ?? 'Não definida'}</dd></div>
        <div><dt>Status</dt><dd>{COLLECTION_LABELS[state]}</dd></div>
        <div><dt>Início</dt><dd>{formatResearchDate(research.inicio_em || research.publicada_em)}</dd></div>
        <div><dt>Encerramento</dt><dd>{formatResearchDate(research.encerrada_em || research.fim_em)}</dd></div>
        <div><dt>Horários</dt><dd>Brasília · UTC−03:00</dd></div>
      </dl>
      {research.meta_respostas && <div><label htmlFor="response-progress" className={ui.label}>{Math.round(results.total / research.meta_respostas * 100)}% da meta</label><progress id="response-progress" className={css.responseProgress} max={research.meta_respostas} value={Math.min(results.total, research.meta_respostas)} /></div>}
      <p className={ui.hint}>A coleta respeita o período escolhido, mesmo que a meta seja alcançada antes.</p>
    </section>
    <div className={css.stack}><CollectionControls id={id} token={research.token_publico} closed={state === 'closed'} questions={questions.map(q => ({ type: q.type }))} opensAt={state === 'scheduled' ? formatResearchDate(research.inicio_em) : undefined} reward={hasReward && coupons && coupons.delivered < coupons.quantity ? research.recompensa_nome : undefined} /></div>
    {hasReward && <section className={css.configurationSummary} aria-labelledby="coupons-heading">
      <h2 id="coupons-heading" className={css.sectionTitle}>Cupons · {research.recompensa_nome}</h2>
      {coupons ? <dl className={css.summaryList}>
        <div><dt>Disponíveis</dt><dd>{coupons.quantity - coupons.delivered}</dd></div>
        <div><dt>Entregues</dt><dd>{coupons.delivered}</dd></div>
        <div><dt>Utilizados</dt><dd>{coupons.used}</dd></div>
        <div><dt>Válidos até</dt><dd>{formatDay(research.recompensa_validade)}</dd></div>
      </dl> : <p role="alert">Não foi possível carregar os cupons.</p>}
      <div className={css.toolbar}><Link className={css.outline} href="/pesquisas/cupons">Validar um cupom →</Link></div>
    </section>}
    <nav className={css.toolbar} aria-label="Seções das respostas"><a className={css.returnLink} href="#summary">Resumo por pergunta</a><a className={css.returnLink} href="#individual">Respostas individuais</a></nav>
    {!results.total && <div className={css.empty}><h2>A primeira resposta começa com um convite</h2><p>{state === 'scheduled' ? 'Sua pesquisa está agendada. Compartilhe o link; as respostas serão liberadas no início do período.' : state === 'closed' ? 'Esta pesquisa foi encerrada sem respostas.' : 'Compartilhe o link e use “Atualizar respostas” para acompanhar a participação.'}</p></div>}
    <section id="summary" className={css.stack} aria-labelledby="summary-heading">
      <h2 id="summary-heading" className={css.sectionTitle}>Resumo por pergunta</h2>
      <p className={ui.hint}>Contagens de toda a coleta. Percentuais calculados entre quem respondeu a cada pergunta. Em múltipla escolha, a soma pode ultrapassar 100%.</p>
      {questions.map((q, i) => {
        const summary = results.questions[q.id] || { answered: 0, counts: [] }
        return <article key={q.id} className={css.question}>
          <h3 className={css.sectionTitle}>{i + 1}. {q.title}</h3><p className={ui.hint}>{TYPE_LABELS[q.type]} · {summary.answered} respostas · {q.required ? 'Obrigatória' : 'Opcional'}</p>
          {q.type === 'text' ? <p className={ui.hint}>Leia os textos completos em “Respostas individuais” abaixo.</p> : summary.counts.map(item => {
            const percent = summary.answered ? Math.round(item.count / summary.answered * 100) : 0
            return <div key={item.label} className={css.answerDistribution}><div><span>{item.label}</span><span>{item.count} · {percent}%</span></div><progress className={css.responseProgress} max={100} value={percent} aria-label={item.label + ': ' + percent + '%'} /></div>
          })}
        </article>
      })}
    </section>
    <section id="individual" className={css.stack} aria-labelledby="individual-heading">
      <h2 id="individual-heading" className={css.sectionTitle}>Respostas individuais</h2>
      <p className={ui.hint}>Mais recentes primeiro · até 20 por página. A pesquisa não exige identificação do participante.</p>
      {responseError ? <p role="alert">Não foi possível carregar esta página de respostas.</p> : responses.map((response, index) => <details key={response.id} className={css.responseDetail}>
        <summary>Resposta {results.total - (page - 1) * 20 - index} · {formatResearchDate(response.criado_em)}</summary>
        <dl>{questions.map(q => <div key={q.id}><dt>{q.title}</dt><dd>{Array.isArray(response.answers[q.id]) ? (response.answers[q.id] as string[]).join('; ') : response.answers[q.id] ?? 'Não respondida'}</dd></div>)}</dl>
      </details>)}
      <nav className={css.toolbar} aria-label="Páginas de respostas">
        {page > 1 && <Link className={css.outline} href={'?page=' + (page - 1) + '#individual'}>← Anteriores</Link>}
        <span className={ui.hint}>Página {page} de {lastPage}</span>
        {page < lastPage && <Link className={css.outline} href={'?page=' + (page + 1) + '#individual'}>Próximas →</Link>}
      </nav>
    </section>
  </div>
}
