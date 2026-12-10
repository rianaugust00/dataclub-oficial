import Link from 'next/link'
import SignOutButton from '@/components/sign-out-button'
import ui from '@/components/forms.module.css'

export const dynamic = 'force-dynamic'

export default function ResearchLayout({ children }: { children: React.ReactNode }) {
  return <div className={ui.researchShell}>
    <header className={ui.researchHeader}>
      <div className={ui.headerInner}>
        <Link href="/" className={ui.brand}>Data<span>Club</span></Link>
        <nav aria-label="Pesquisas" className={ui.navigation}><Link href="/pesquisas">Minhas pesquisas</Link><SignOutButton /></nav>
      </div>
    </header>
    <main className={ui.researchMain}>{children}</main>
  </div>
}
