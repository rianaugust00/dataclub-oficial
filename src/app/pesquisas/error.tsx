'use client'

import ErrorScreen from '@/components/error-screen'

// Fica dentro do layout de pesquisas: o cabeçalho com "Minhas pesquisas" e "Sair" continua visível.
export default function ResearchError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <ErrorScreen
    title="Não foi possível abrir esta tela"
    message="Suas pesquisas e respostas continuam salvas. Tente novamente; se o problema continuar, volte para a lista e abra a pesquisa de novo."
    digest={error.digest}
    onRetry={reset}
    homeHref="/pesquisas"
    homeLabel="Minhas pesquisas"
    fullPage={false}
  />
}
