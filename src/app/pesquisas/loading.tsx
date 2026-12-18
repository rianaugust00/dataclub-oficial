import css from './loading.module.css'

// Aparece na hora ao navegar entre telas logadas, enquanto o servidor busca os dados (o cabeçalho continua no lugar).
export default function Loading() {
  return <div className={css.wrap} role="status" aria-live="polite">
    <span className="sr-only">Carregando…</span>
    <div className={css.title} aria-hidden="true" />
    <div className={css.line} aria-hidden="true" />
    <div className={css.card} aria-hidden="true" />
    <div className={css.card} aria-hidden="true" />
  </div>
}
