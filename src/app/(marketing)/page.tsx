import type { Metadata } from 'next'
import LandingClient from './_components/LandingClient'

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
    <LandingClient />
  )
}
