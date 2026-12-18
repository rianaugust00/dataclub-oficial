import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getSessionUser } from '@/lib/supabase/session'
import { collectionState } from '@/lib/publication'
import { logServerError } from '@/lib/errors'
import ui from '@/components/forms.module.css'
import DeleteAccountForm from './delete-account-form'

export const metadata = { title: 'Minha conta | DataClub' }

export default async function AccountPage() {
  const supabase = await createClient()
  const user = await getSessionUser()
  if (!user) redirect('/login?next=' + encodeURIComponent('/pesquisas/conta'))
  const { data, error } = await supabase.from('pesquisas').select('publicada_em,encerrada_em,inicio_em,fim_em').eq('usuario_id', user.id)
  if (error) logServerError('pagina.conta', error)
  const total = data?.length ?? 0
  const running = data?.filter(research => ['active', 'scheduled'].includes(collectionState(research))).length ?? 0
  return <div className={ui.editor}>
    <Link href="/pesquisas" className={ui.alternate}>← Minhas pesquisas</Link>
    <div className={ui.pageHead}><div><h1>Minha conta</h1><p>{user.email}</p></div></div>
    <section className={ui.card} aria-labelledby="password-heading">
      <h2 id="password-heading" className={ui.title}>Senha</h2>
      <p className={ui.description}><Link href="/redefinir-senha" className={ui.alternate}>Alterar minha senha</Link></p>
    </section>
    <section className={ui.card} aria-labelledby="delete-heading">
      <h2 id="delete-heading" className={ui.title}>Excluir conta</h2>
      <p className={ui.description}>Remove permanentemente sua conta e tudo o que está nela. Não é possível desfazer.</p>
      <ul className={ui.hint}>
        <li>{error ? 'Todas as suas pesquisas' : total === 1 ? 'Sua pesquisa' : 'Suas ' + total + ' pesquisas'}, com todas as respostas recebidas e as análises por IA.</li>
        <li>Os links públicos deixam de funcionar na hora.</li>
        <li>Seu e-mail e seu acesso ao DataClub.</li>
      </ul>
      {running > 0 && <p role="alert" className={ui.feedback + ' ' + ui.error}>{running === 1 ? 'Uma pesquisa ainda está' : running + ' pesquisas ainda estão'} recebendo respostas ou agendada{running === 1 ? '' : 's'}. Ela{running === 1 ? '' : 's'} também será{running === 1 ? '' : 'ão'} excluída{running === 1 ? '' : 's'}. Se precisar dos dados, consulte as respostas antes.</p>}
      <DeleteAccountForm />
    </section>
  </div>
}
