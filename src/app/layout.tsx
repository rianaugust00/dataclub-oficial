import type { Metadata } from 'next'
import { Syne, DM_Sans } from 'next/font/google'
import './globals.css'

const syne = Syne({
  subsets: ['latin'],
  variable: '--font-heading',
  display: 'swap',
})

const dmSans = DM_Sans({
  subsets: ['latin'],
  variable: '--font-body',
  display: 'swap',
})

export const metadata: Metadata = {
  title: 'DataClub — Dados que viram decisões',
  description: 'Plataforma de inteligência estratégica com dashboards interativos e recomendações baseadas em dados.',
  icons: {
    icon: '/icon.png',
  },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={`${syne.variable} ${dmSans.variable} h-full antialiased`}>
      <body className="min-h-full font-[family-name:var(--font-body)]">
        {children}
      </body>
    </html>
  )
}
