import Image from 'next/image'
import Link from 'next/link'

export const metadata = { title: 'Conta excluída | DataClub', robots: { index: false, follow: false } }

// Destino depois de excluir a conta. Não depende de sessão: a conta já não existe.
export default function AccountDeleted() {
  return <main className="mx-auto flex min-h-svh w-full max-w-md flex-col items-center justify-center px-6 py-12 text-center">
    <Link href="/" aria-label="DataClub, início" className="mb-7 inline-flex items-center gap-2.5 font-headline text-[1.375rem] font-bold tracking-tight text-ink no-underline">
      <Image src="/logo-dataclub.png" alt="" width={32} height={32} priority />
      <span>DataClub</span>
    </Link>
    <div className="w-full rounded-[14px] border border-line bg-card p-9">
      <h1 className="font-headline text-3xl font-semibold leading-tight">Sua conta foi excluída</h1>
      <p className="mx-auto mt-3 max-w-[38ch] text-[0.9375rem] leading-relaxed text-ink-2">
        Suas pesquisas, respostas e análises foram apagadas. Se quiser voltar, é só criar uma conta nova.
      </p>
      <Link href="/" className="mt-7 inline-flex min-h-12 items-center justify-center rounded-full bg-brand px-6 font-bold text-white no-underline transition-colors hover:bg-brand-hover">
        Ir para o início
      </Link>
    </div>
  </main>
}
