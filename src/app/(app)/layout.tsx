import { Sidebar, SidebarItem } from '@/components/ui'
import Link from 'next/link'
import Logo from '@/components/logo'

export default function AppLayout({ children }: { children: React.ReactNode }) {

  return (
    <div className="flex h-dvh bg-bg text-ink">
      <Sidebar
        header={<Logo href="/projetos" />}
        footer={
          <div className="flex items-center justify-between gap-3">
            <span className="truncate text-sm text-ink-2">Demonstração</span>
            <Link href="/" className="text-sm font-bold text-brand transition-colors hover:text-brand-hover">Voltar ao site</Link>
          </div>
        }
      >
        <SidebarItem href="/projetos">Projetos</SidebarItem>
      </Sidebar>

      <main className="flex-1 overflow-y-auto p-8">{children}</main>
    </div>
  )
}
