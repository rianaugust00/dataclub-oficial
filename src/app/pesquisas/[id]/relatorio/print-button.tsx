"use client";
import { useEffect, useRef } from 'react'
import ui from '@/components/forms.module.css'

// `auto` abre o diálogo de impressão ao carregar (de lá, "Salvar como PDF"). A URL é limpa para que
// recarregar a página não abra o diálogo de novo.
export default function PrintButton({ auto = false }: { auto?: boolean }) {
  const done = useRef(false)
  useEffect(() => {
    if (!auto || done.current) return
    done.current = true
    window.history.replaceState(null, '', window.location.pathname)
    let cancelled = false
    // Espera as fontes para que a paginação do PDF seja a do documento final.
    document.fonts.ready.then(() => { if (!cancelled) window.print() })
    return () => { cancelled = true; done.current = false }
  }, [auto])
  return <button type="button" className={ui.primary} onClick={() => window.print()}>Baixar PDF</button>
}
