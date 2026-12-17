import Image from 'next/image'
import Link from 'next/link'
import ui from './forms.module.css'

// Mesma marca da landing. Sem href, vira apenas a marca (ex.: no formulário público, que não leva a lugar nenhum).
export default function Logo({ href }: { href?: string }) {
  const content = <>
    <Image src="/logo-dataclub.png" alt="" width={32} height={32} priority />
    <span>DataClub</span>
  </>
  return href
    ? <Link href={href} className={ui.brand} aria-label="DataClub, início">{content}</Link>
    : <div className={ui.brand}>{content}</div>
}
