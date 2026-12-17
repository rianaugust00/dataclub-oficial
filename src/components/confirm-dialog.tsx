"use client";
import { useCallback, useEffect, useRef, useState } from 'react'
import ui from './forms.module.css'

export type ConfirmOptions = {
  title: string
  message: string
  confirmLabel?: string
  cancelLabel?: string
  // "danger" pinta o botão de confirmação de vermelho e deixa o foco inicial em "Cancelar".
  tone?: 'default' | 'danger'
}

// Substitui window.confirm por um diálogo da própria interface.
// Uso: const [confirm, dialog] = useConfirm(); if (!await confirm({ ... })) return; ... e renderize {dialog}.
export function useConfirm(): [(options: ConfirmOptions) => Promise<boolean>, React.ReactNode] {
  const dialog = useRef<HTMLDialogElement>(null)
  const resolver = useRef<((value: boolean) => void) | null>(null)
  const [options, setOptions] = useState<ConfirmOptions | null>(null)

  const confirm = useCallback((next: ConfirmOptions) => new Promise<boolean>(resolve => {
    resolver.current?.(false)
    resolver.current = resolve
    setOptions(next)
  }), [])

  useEffect(() => {
    if (options && dialog.current && !dialog.current.open) dialog.current.showModal()
  }, [options])

  // Se o componente sair da tela com o diálogo aberto, a promessa pendente não pode ficar sem resposta.
  useEffect(() => () => { resolver.current?.(false); resolver.current = null }, [])

  const finish = (value: boolean) => {
    resolver.current?.(value)
    resolver.current = null
    dialog.current?.close()
    setOptions(null)
  }

  const danger = options?.tone === 'danger'
  const element = options ? <dialog ref={dialog} className={ui.dialog} aria-labelledby="confirm-title" aria-describedby="confirm-message"
    onCancel={event => { event.preventDefault(); finish(false) }}
    onClick={event => { if (event.target === event.currentTarget) finish(false) }}>
    <div className={ui.dialogBody}>
      <h2 id="confirm-title">{options.title}</h2>
      <p id="confirm-message">{options.message}</p>
      <div className={ui.dialogActions}>
        <button type="button" className={ui.ghost} autoFocus={danger} onClick={() => finish(false)}>{options.cancelLabel ?? 'Cancelar'}</button>
        <button type="button" className={ui.primary + (danger ? ' ' + ui.primaryDanger : '')} autoFocus={!danger} onClick={() => finish(true)}>{options.confirmLabel ?? 'Continuar'}</button>
      </div>
    </div>
  </dialog> : null

  return [confirm, element]
}
