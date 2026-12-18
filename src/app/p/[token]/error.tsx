'use client'

import ErrorScreen from '@/components/error-screen'

// Quem responde a pesquisa não tem conta: a mensagem só orienta a tentar de novo pelo mesmo link.
export default function PublicSurveyError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <ErrorScreen
    title="Não foi possível abrir a pesquisa"
    message="Tente novamente em alguns instantes pelo mesmo link. Se você já enviou suas respostas, elas foram registradas."
    digest={error.digest}
    onRetry={reset}
  />
}
