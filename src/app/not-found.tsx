import Image from 'next/image'
import Link from 'next/link'

export const metadata = { title: 'Página não encontrada | DataClub' }

// Quem recebe um link errado (por exemplo, de uma pesquisa) cai aqui. Em vez da página padrão do Next,
// mostramos uma explicação em português e uma saída.
// Usa só classes globais (Tailwind): o not-found pode ser exibido por rotas cujo CSS de módulo não foi carregado.
export default function NotFound() {
  return <main className="mx-auto flex min-h-svh w-full max-w-md flex-col items-center justify-center px-6 py-12 text-center">
    <Link href="/" aria-label="DataClub, início" className="mb-7 inline-flex items-center gap-2.5 font-headline text-[1.375rem] font-bold tracking-tight text-ink no-underline">
      <Image src="/logo-dataclub.png" alt="" width={32} height={32} priority />
      <span>DataClub</span>
    </Link>
    <div className="w-full rounded-[14px] border border-line bg-card p-9">
      <h1 className="font-headline text-3xl font-semibold leading-tight">
        Não encontramos <span className="bg-[linear-gradient(transparent_12%,var(--mark)_12%,var(--mark)_90%,transparent_90%)] px-[0.12em]">esta página</span>
      </h1>
      <p className="mx-auto mt-3 max-w-[38ch] text-[0.9375rem] leading-relaxed text-ink-2">
        O link pode estar incompleto ou a pesquisa pode ter sido removida. Se você recebeu o link de alguém, peça que envie de novo.
      </p>
      <Link href="/" className="mt-7 inline-flex min-h-12 items-center justify-center rounded-full bg-brand px-6 font-bold text-white no-underline transition-colors hover:bg-brand-hover">
        Ir para o início
      </Link>
    </div>
  </main>
}
