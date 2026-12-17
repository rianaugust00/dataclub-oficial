import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import CouponValidator from './coupon-validator'
import ui from '@/components/forms.module.css'
import css from '../[id]/workspace.module.css'

export const metadata = { title: 'Validar cupom | DataClub' }

export default async function CouponsPage() {
  const client = await createClient()
  const { data: { user } } = await client.auth.getUser()
  if (!user) redirect('/login?next=/pesquisas/cupons')
  return <div className={ui.editor}>
    <header className={ui.editorHeader}><p className={css.eyebrow}>Recompensas</p><h1 className={ui.title}>Validar cupom</h1><p className={ui.description}>Digite o código que a pessoa apresentar. Cada cupom vale uma única vez.</p></header>
    <CouponValidator />
  </div>
}
