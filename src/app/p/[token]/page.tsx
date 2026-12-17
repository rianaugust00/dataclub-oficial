import { notFound } from 'next/navigation'
import { createPublicClient } from '@/lib/supabase/public'
import { UUID_PATTERN } from '@/lib/research-draft'
import { logServerError } from '@/lib/errors'
import { formatDay, formatResearchDate, type PublicResearch } from '@/lib/publication'
import Logo from '@/components/logo'
import ResponseForm from './response-form'
import { ReturningCoupon } from './coupon'
import ui from '@/components/forms.module.css'
import css from '@/app/pesquisas/[id]/workspace.module.css'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Responda à pesquisa | DataClub', robots: { index: false, follow: false } }
export default async function PublicSurvey({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  if (!UUID_PATTERN.test(token)) notFound()
  const { data, error } = await createPublicClient().rpc('pesquisa_publica', { p_token: token })
  if (error) logServerError('pagina.publica', error)
  if (error) return <main className={ui.authPage}><p role="alert">Não foi possível carregar a pesquisa. Atualize a página em alguns instantes.</p></main>
  if (!data) notFound()
  const research = data as PublicResearch
  return <div className={ui.researchShell}><main className={ui.researchMain}>
    <Logo />
    <header className={ui.editorHeader}><p className={css.eyebrow}>Sua opinião faz a diferença</p><h1 className={ui.title}>{research.name}</h1></header>
    {research.state === 'active' ? <div className={ui.card}><p className={ui.hint}>{research.questions.length} perguntas · Disponível até {formatResearchDate(research.endsAt)} (Brasília)</p>{research.reward && <div className={css.coupon}>
      <p><strong>{research.reward.available ? 'Ao responder, você recebe: ' + research.reward.name : 'Os cupons desta pesquisa já acabaram.'}</strong></p>
      {research.reward.available && <>
        {research.reward.description && <p>{research.reward.description}</p>}
        <p className={ui.hint}>Para usar em {research.reward.place} até {formatDay(research.reward.validUntil)}, enquanto houver cupons.{research.reward.rules && ' ' + research.reward.rules}</p>
      </>}
    </div>}<ResponseForm token={token} questions={research.questions} hasReward={!!research.reward} /></div>
      : <section className={css.empty}><h2>{research.state === 'scheduled' ? 'A pesquisa ainda não começou' : 'Esta pesquisa foi encerrada'}</h2><p>{research.state === 'scheduled' ? 'Volte a partir de ' + formatResearchDate(research.startsAt) + ' (Brasília) para participar.' : 'Obrigado pelo interesse. Novas respostas não são mais recebidas.'}</p>{research.reward && research.state === 'closed' && <ReturningCoupon token={token} />}</section>}
  </main></div>
}
