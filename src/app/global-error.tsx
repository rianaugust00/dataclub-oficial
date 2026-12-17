'use client'

import './globals.css'
import ErrorScreen from '@/components/error-screen'

// Último recurso: erro no próprio layout raiz. Substitui o layout inteiro, por isso precisa de <html> e <body>.
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <html lang="pt-BR">
    <body className="min-h-full">
      <ErrorScreen
        title="Algo deu errado"
        message="O DataClub não conseguiu carregar agora. Tente novamente em instantes."
        digest={error.digest}
        onRetry={reset}
      />
    </body>
  </html>
}
