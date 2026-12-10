import { Sidebar, SidebarItem } from '@/components/ui'
import Link from 'next/link'

export default function AppLayout({ children }: { children: React.ReactNode }) {

  return (
    <div className="flex h-dvh bg-abyssal-navy text-base">
      <Sidebar
        header={
          <Link href="/projetos" className="font-headline text-xl font-bold text-base no-underline">
            Data<span className="text-cryo-cyan">Club</span>
          </Link>
        }
        footer={
          <div className="flex items-center justify-between gap-3">
            <span className="truncate text-sm text-gray-light">Demonstração</span>
            <Link href="/" className="text-xs uppercase tracking-wider text-gray-mid transition-colors hover:text-cryo-cyan">Voltar ao site</Link>
          </div>
        }
      >
        <SidebarItem href="/projetos">Projetos</SidebarItem>
      </Sidebar>

      <main className="flex-1 overflow-y-auto p-8">{children}</main>
    </div>
  )
}
