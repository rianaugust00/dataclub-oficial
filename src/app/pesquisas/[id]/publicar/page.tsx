import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getSessionUser } from '@/lib/supabase/session'
import { UUID_PATTERN } from '@/lib/research-draft'
import { logServerError } from '@/lib/errors'
import { parseQuestions, questionnaireErrors, TYPE_LABELS } from '@/lib/questionnaire'
import { configurationIssues, REWARD_LABELS, rewardFromRow, startModeFromDb, toConfigurationTime } from '@/lib/research-configuration'
import { formatDay, formatResearchDate } from '@/lib/publication'
import PublishConfirmation from './publish-confirmation'
import ui from '@/components/forms.module.css'
import css from '../workspace.module.css'

export default async function PublishPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!UUID_PATTERN.test(id)) notFound()
  const client = await createClient()
  const user = await getSessionUser()
  if (!user) redirect('/login')
  const { data, error } = await client.from('pesquisas').select('*').eq('id', id).eq('usuario_id', user.id).maybeSingle()
  if (error) { logServerError('pagina.publicar', error, { pesquisa: id }); return <p role="alert">Não foi possível carregar a revisão. Atualize a página.</p> }
  if (!data) notFound()
  if (data.publicada_em) redirect('/pesquisas/' + id + '/respostas')
  if (data.token_publico === undefined) { logServerError('pagina.publicar.esquema', 'coluna token_publico ausente: migração não aplicada', { pesquisa: id }); return <p role="alert">Esta função está temporariamente indisponível. Seu rascunho está preservado; tente novamente mais tarde.</p> }
  const questions = parseQuestions(data.perguntas) || []
  const reward = rewardFromRow(data)
  const issues = [...questionnaireErrors(questions), ...configurationIssues({ startMode: startModeFromDb(data.inicio_modo), startsAt: toConfigurationTime(data.inicio_em), endsAt: toConfigurationTime(data.fim_em), ...reward })]
  if (!data.nome?.trim() || !data.publico?.trim()) issues.push('Preencha o nome e o público da pesquisa.')
  return <div className={ui.editor}>
    <Link href={'/pesquisas/' + id} className={css.returnLink}>← Voltar à edição</Link>
    <header className={ui.editorHeader}><p className={css.eyebrow}>04 · Publicação</p><h1 className={ui.title}>Revise antes de publicar</h1><p className={ui.description}>Confira o que seus participantes vão receber.</p></header>
    <section className={css.configurationSummary}>
      <h2 className={css.sectionTitle}>{data.nome}</h2>
      <dl className={css.summaryList}>
        <div><dt>Público</dt><dd>{data.publico}</dd></div><div><dt>Início</dt><dd>{formatResearchDate(data.inicio_em)}</dd></div>
        <div><dt>Encerramento</dt><dd>{formatResearchDate(data.fim_em)}</dd></div><div><dt>Meta</dt><dd>{data.meta_respostas ?? 'Sem meta'} respostas</dd></div>
        <div><dt>Recompensa</dt><dd>{reward.rewardDetails ? `${REWARD_LABELS[reward.reward]}: ${reward.rewardDetails.name} · ${reward.rewardDetails.quantity ?? 0} disponíveis · válido até ${formatDay(reward.rewardDetails.validUntil)} · ${reward.rewardDetails.place}` : 'Sem recompensa'}</dd></div><div><dt>Horário</dt><dd>Brasília · UTC−03:00</dd></div>
      </dl><p className={ui.hint}>A meta serve para acompanhamento; ela não encerra a coleta automaticamente.</p>
    </section>
    <div className={css.stack}>{questions.map((q, i) => <section key={q.id} className={css.question}>
      <h2 className={css.sectionTitle}>{i + 1}. {q.title}</h2><p className={ui.hint}>{TYPE_LABELS[q.type]} · {q.required ? 'Obrigatória' : 'Opcional'}</p>
      {q.options.length > 0 && <ul>{q.options.map(option => <li key={option}>{option}</li>)}</ul>}
      {q.type === 'scale' && <p className={ui.hint}>Escala de 1 a 5</p>}
    </section>)}</div>
    {issues.length > 0 && <div role="alert" className={css.alerts}><h2>Antes de publicar</h2><ul>{issues.map((issue, i) => <li key={i}>{issue}</li>)}</ul></div>}
    <PublishConfirmation id={id} revision={data.revisao} blocked={issues.length > 0} />
  </div>
}
