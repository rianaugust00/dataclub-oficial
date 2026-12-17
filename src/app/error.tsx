'use client'

import ErrorScreen from '@/components/error-screen'

// Erro inesperado em qualquer página fora das áreas com tela própria (pesquisas e formulário público).
export default function RootError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <ErrorScreen
    title="Algo deu errado"
    message="Não foi possível abrir esta página agora. Tente novamente em instantes."
    digest={error.digest}
    onRetry={reset}
  />
}
