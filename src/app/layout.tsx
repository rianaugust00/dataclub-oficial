import type { Metadata } from 'next'
import { Funnel_Display, Atkinson_Hyperlegible_Next } from 'next/font/google'
import './globals.css'

// Mesmas fontes da landing: display com personalidade + texto de alta legibilidade.
const display = Funnel_Display({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  variable: '--font-landing-display',
  display: 'swap',
})

const text = Atkinson_Hyperlegible_Next({
  subsets: ['latin'],
  weight: ['400', '500', '700'],
  adjustFontFallback: false,
  variable: '--font-landing-text',
  display: 'swap',
})

export const metadata: Metadata = {
  title: 'DataClub — Pesquisas inteligentes, decisões melhores',
  description: 'Crie pesquisas com auxílio de IA, publique um link e transforme as respostas em decisões.',
  icons: {
    icon: '/icon.png',
  },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={`${display.variable} ${text.variable} h-full antialiased`}>
      <body className="min-h-full">
        {children}
      </body>
    </html>
  )
}
