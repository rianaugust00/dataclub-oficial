import Link from 'next/link'
import Logo from '@/components/logo'
import SignOutButton from '@/components/sign-out-button'
import ui from '@/components/forms.module.css'

export const dynamic = 'force-dynamic'

export default function ResearchLayout({ children }: { children: React.ReactNode }) {
  return <div className={ui.researchShell}>
    <header className={ui.researchHeader}>
      <div className={ui.headerInner}>
        <Logo href="/pesquisas" />
        <nav aria-label="Pesquisas" className={ui.navigation}><Link href="/pesquisas">Minhas pesquisas</Link><Link href="/pesquisas/cupons">Validar cupom</Link><Link href="/pesquisas/conta">Minha conta</Link><SignOutButton /></nav>
      </div>
    </header>
    <main className={ui.researchMain}>{children}</main>
  </div>
}
