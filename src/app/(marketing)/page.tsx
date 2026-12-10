import type { Metadata } from 'next'
import { Funnel_Display, Atkinson_Hyperlegible_Next } from 'next/font/google'
import LandingClient from './_components/LandingClient'

// Fontes próprias da landing: display com personalidade + texto de alta legibilidade.
const display = Funnel_Display({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  variable: '--font-landing-display',
  display: 'swap',
})

const text = Atkinson_Hyperlegible_Next({
  subsets: ['latin'],
  weight: ['400', '500', '700'],
  variable: '--font-landing-text',
  display: 'swap',
})

export const metadata: Metadata = {
  title: 'DataClub — Pesquisas inteligentes, decisões melhores',
  description: 'Crie pesquisas com auxílio de IA, compartilhe por link ou QR Code e transforme respostas em insights, dashboards e relatórios.',
  keywords: ['pesquisas com IA', 'pesquisa de satisfação', 'pesquisa de mercado', 'questionário', 'dashboard', 'insights'],
  openGraph: {
    title: 'DataClub — Pesquisas inteligentes, decisões melhores',
    description: 'Você diz o que quer descobrir. A DataClub ajuda a criar a pesquisa e transforma as respostas em insights.',
    type: 'website',
    locale: 'pt_BR',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'DataClub — Pesquisas inteligentes, decisões melhores',
    description: 'Crie pesquisas com IA e transforme respostas em decisões melhores.',
  },
}

export default function HomePage() {
  return (
    <div className={`${display.variable} ${text.variable}`}>
      <LandingClient />
    </div>
  )
}
