"use client";
import { useState } from 'react'
import { ACCOUNT_DELETION_PHRASE, matchesDeletionPhrase } from '@/lib/account'
import ui from '@/components/forms.module.css'
import { deleteAccount } from './actions'

export default function DeleteAccountForm() {
  const [phrase, setPhrase] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const ready = matchesDeletionPhrase(phrase)
  return <form className={ui.form} onSubmit={async event => {
    event.preventDefault()
    if (!ready || pending) return
    setPending(true); setError('')
    try {
      const result = await deleteAccount(phrase)
      if (result.error) {
        setError(result.error)
        if (result.needsLogin) window.location.assign('/login?next=' + encodeURIComponent('/pesquisas/conta'))
        return
      }
      // Rascunhos guardados neste navegador também saem.
      try { Object.keys(localStorage).filter(key => key.startsWith('dataclub-')).forEach(key => localStorage.removeItem(key)) } catch { /* A conta já foi excluída no servidor. */ }
      window.location.assign('/conta-excluida')
    } catch { setError('A conexão falhou. Atualize a página para conferir se a conta foi excluída antes de tentar novamente.') }
    finally { setPending(false) }
  }}>
    <div className={ui.field}>
      <label htmlFor="delete-phrase" className={ui.label}>Para confirmar, digite <strong>{ACCOUNT_DELETION_PHRASE}</strong></label>
      <input id="delete-phrase" className={ui.control} value={phrase} onChange={event => setPhrase(event.target.value)} autoComplete="off" spellCheck={false} disabled={pending} />
    </div>
    {error && <p role="alert" className={ui.feedback + ' ' + ui.error}>{error}</p>}
    <button type="submit" className={ui.dangerBtn} disabled={!ready || pending}>{pending ? 'Excluindo…' : 'Excluir minha conta para sempre'}</button>
  </form>
}
