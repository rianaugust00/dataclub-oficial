import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getSessionUser } from '@/lib/supabase/session'
import { logServerError } from '@/lib/errors'
import { collectionState, COLLECTION_LABELS } from '@/lib/publication'
import ui from '@/components/forms.module.css'
import DeleteResearchButton from './delete-research-button'

const STEP_LABELS: Record<string, string> = { configuracao: 'Configuração', questionario: 'Questionário' }

export default async function ResearchPage() {
  const supabase = await createClient()
  const user = await getSessionUser()
  if (!user) redirect('/login')
  const { data, error } = await supabase.from('pesquisas').select('*')
    .eq('usuario_id', user.id).order('criado_em', { ascending: false })
  if (error) logServerError('pagina.lista', error)
  return <div>
    <div className={ui.pageHead}>
      <div>
        <h1>Minhas pesquisas</h1>
        <p>{user.email}</p>
      </div>
      {!!data?.length && <Link href="/pesquisas/nova" className={ui.primary}>Nova pesquisa</Link>}
    </div>
    {error ? <p role="alert" className={ui.feedback + ' ' + ui.error}>Não foi possível carregar suas pesquisas. Tente novamente em alguns instantes.</p>
      : !data?.length ? <section className={ui.emptyState}>
        <h2>Comece pela sua <span className={ui.mark}>primeira pergunta</span></h2>
        <p>Escreva o que você quer descobrir. A IA monta o questionário e você publica um link para receber respostas.</p>
        <Link href="/pesquisas/nova" className={ui.primary}>Criar minha primeira pesquisa</Link>
      </section>
      : <ul className={ui.list}>{data.map(research => {
        const name = research.nome || 'Pesquisa · ' + research.tipo
        const state = research.publicada_em ? collectionState(research) : null
        const label = state ? COLLECTION_LABELS[state] : STEP_LABELS[research.status] ?? 'Rascunho'
        return <li key={research.id} className={ui.researchCard}>
          <Link href={'/pesquisas/' + research.id} className={ui.cardLink}>
            <div className={ui.cardTop}>
              <h2>{name}</h2>
              <span className={ui.pill + (state === 'active' ? ' ' + ui.pillLive : '')}>{label}</span>
            </div>
            <p className={ui.cardText}>{research.objetivo}</p>
            {research.publicada_em && <p className={ui.cardCta}>Ver respostas →</p>}
          </Link>
          <DeleteResearchButton userId={user.id} research={{ id: research.id, name, publicada_em: research.publicada_em ?? null, encerrada_em: research.encerrada_em ?? null, inicio_em: research.inicio_em ?? null, fim_em: research.fim_em ?? null, hasReward: !!research.recompensa && research.recompensa !== 'nenhuma' }} />
        </li>
      })}</ul>}
  </div>
}
