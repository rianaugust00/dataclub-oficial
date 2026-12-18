"use client";
import { useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { newPasswordIssue, PASSWORD_MAX, PASSWORD_MIN } from '@/lib/password'
import ui from '@/components/forms.module.css'

export default function NewPasswordForm() {
  const [pending, setPending] = useState(false)
  const [done, setDone] = useState(false)
  const [error, setError] = useState('')

  if (done) return <div className={ui.form}>
    <p role="status" className={ui.feedback + ' ' + ui.success}>Senha alterada. Use a nova senha no próximo acesso.</p>
    <Link className={ui.primary} href="/pesquisas">Ir para minhas pesquisas</Link>
  </div>

  return <form className={ui.form} onSubmit={async event => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const password = String(form.get('password') || '')
    const issue = newPasswordIssue(password, String(form.get('confirmation') || ''))
    if (issue) { setError(issue); return }
    setPending(true); setError('')
    try {
      const { error } = await createClient().auth.updateUser({ password })
      if (!error) { setDone(true); return }
      setError(error.code === 'same_password' ? 'A nova senha precisa ser diferente da atual.'
        : error.code === 'weak_password' ? 'Escolha uma senha mais forte, com letras, números e símbolos.'
        : error.code === 'reauthentication_needed' ? 'Por segurança, saia da conta, entre de novo e repita a alteração.'
        : 'Não foi possível alterar a senha. Tente novamente.')
    } catch { setError('Não foi possível conectar. Tente novamente.') }
    finally { setPending(false) }
  }}>
    <div className={ui.field}><label htmlFor="password" className={ui.label}>Nova senha</label>
      <input id="password" name="password" type="password" autoComplete="new-password" required minLength={PASSWORD_MIN} maxLength={PASSWORD_MAX} aria-describedby="password-help" className={ui.control} />
      <p id="password-help" className={ui.hint}>Use pelo menos {PASSWORD_MIN} caracteres.</p></div>
    <div className={ui.field}><label htmlFor="confirmation" className={ui.label}>Repita a nova senha</label>
      <input id="confirmation" name="confirmation" type="password" autoComplete="new-password" required maxLength={PASSWORD_MAX} className={ui.control} /></div>
    {error && <p role="alert" className={ui.feedback + ' ' + ui.error}>{error}</p>}
    <button className={ui.primary} disabled={pending}>{pending ? 'Salvando…' : 'Salvar nova senha'}</button>
  </form>
}
