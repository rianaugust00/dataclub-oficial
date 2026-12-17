'use client'

import Link from 'next/link'

// Tela de erro comum às error boundaries. Nunca mostra a mensagem técnica do erro: só um texto em português
// e o código (digest) que o Next também grava no log do servidor, para localizar o problema se a pessoa reportar.
// Usa só classes globais (Tailwind), como o not-found: o CSS de módulo da rota que falhou pode não ter carregado.
export default function ErrorScreen({ title, message, digest, onRetry, homeHref = '/', homeLabel = 'Ir para o início', fullPage = true }: {
  title: string
  message: string
  digest?: string
  onRetry?: () => void
  homeHref?: string
  homeLabel?: string
  fullPage?: boolean
}) {
  const content = <div role="alert" className="w-full rounded-[14px] border border-line bg-card p-9">
    <h1 className="font-headline text-3xl font-semibold leading-tight">{title}</h1>
    <p className="mx-auto mt-3 max-w-[42ch] text-[0.9375rem] leading-relaxed text-ink-2">{message}</p>
    <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
      {onRetry && <button type="button" onClick={onRetry} className="inline-flex min-h-12 cursor-pointer items-center justify-center rounded-full bg-brand px-6 font-bold text-white transition-colors hover:bg-brand-hover">
        Tentar novamente
      </button>}
      <Link href={homeHref} className="inline-flex min-h-12 items-center justify-center rounded-full border border-line px-6 font-bold text-ink no-underline">
        {homeLabel}
      </Link>
    </div>
    {digest && <p className="mt-6 text-xs text-ink-2">Código do erro: <code>{digest}</code></p>}
  </div>
  if (!fullPage) return <div className="mx-auto w-full max-w-md py-12 text-center">{content}</div>
  return <main className="mx-auto flex min-h-svh w-full max-w-md flex-col items-center justify-center px-6 py-12 text-center">{content}</main>
}
