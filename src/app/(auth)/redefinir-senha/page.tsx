import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import Logo from '@/components/logo'
import NewPasswordForm from './new-password-form'
import ui from '@/components/forms.module.css'

export const metadata = { title: 'Nova senha | DataClub' }

// Destino do link de recuperação (que já chega com a sessão aberta) e de "Alterar senha" em Minha conta.
export default async function NewPasswordPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login?next=%2Fredefinir-senha')
  return <main className={ui.authPage}>
    <div className={ui.authContainer}>
      <Logo href="/pesquisas" />
      <div className={ui.card}>
        <div className={ui.heading}><h1 className={ui.title}>Crie uma nova senha</h1><p className={ui.description}>{user.email}</p></div>
        <NewPasswordForm />
      </div>
    </div>
  </main>
}
