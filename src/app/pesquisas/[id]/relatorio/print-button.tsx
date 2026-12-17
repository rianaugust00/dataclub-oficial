"use client";
import ui from '@/components/forms.module.css'

export default function PrintButton() {
  return <button type="button" className={ui.primary} onClick={() => window.print()}>Salvar em PDF / Imprimir</button>
}
