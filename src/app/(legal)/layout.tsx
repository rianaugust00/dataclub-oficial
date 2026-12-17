import Image from 'next/image'
import Link from 'next/link'

// RASCUNHO: os textos de /privacidade e /termos foram escritos a partir do que o app faz hoje, mas precisam de
// revisão jurídica e dos dados marcados com [A PREENCHER]. Depois da revisão, troque LEGAL_DRAFT para false.
const LEGAL_DRAFT = true

export default function LegalLayout({ children }: { children: React.ReactNode }) {
  return <div className="min-h-svh bg-bg text-ink">
    <header className="mx-auto flex w-full max-w-3xl items-center justify-between px-6 py-6">
      <Link href="/" aria-label="DataClub, início" className="inline-flex items-center gap-2.5 font-headline text-xl font-bold tracking-tight text-ink no-underline">
        <Image src="/logo-dataclub.png" alt="" width={28} height={28} />
        <span>DataClub</span>
      </Link>
      <nav aria-label="Documentos" className="flex gap-5 text-sm font-bold">
        <Link href="/privacidade" className="text-brand no-underline hover:underline">Privacidade</Link>
        <Link href="/termos" className="text-brand no-underline hover:underline">Termos de uso</Link>
      </nav>
    </header>
    <main className="mx-auto w-full max-w-3xl px-6 pb-20 [&_h1]:font-headline [&_h1]:text-4xl [&_h1]:font-semibold [&_h1]:leading-tight [&_h2]:mt-10 [&_h2]:font-headline [&_h2]:text-2xl [&_h2]:font-semibold [&_li]:mt-1.5 [&_p]:mt-3 [&_p]:leading-relaxed [&_p]:text-ink-2 [&_ul]:mt-3 [&_ul]:list-disc [&_ul]:pl-6 [&_ul]:text-ink-2">
      {LEGAL_DRAFT && <p role="note" className="!mt-0 mb-8 rounded-[10px] border border-line bg-card p-4 text-sm">
        <strong className="text-ink">Rascunho em revisão.</strong> Este texto ainda será revisado juridicamente e pode mudar antes da versão final.
      </p>}
      {children}
    </main>
  </div>
}
