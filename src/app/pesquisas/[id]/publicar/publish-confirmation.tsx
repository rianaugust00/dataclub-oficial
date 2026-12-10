"use client";
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { publishResearch } from '../../publication-actions'
import ui from '@/components/forms.module.css'
import css from '../workspace.module.css'

export default function PublishConfirmation({ id, revision, blocked }: { id: string; revision: number; blocked: boolean }) {
  const router = useRouter()
  const [confirmed, setConfirmed] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  return <form className={css.stack} onSubmit={async event => {
    event.preventDefault()
    if (pending || blocked || !confirmed) return
    setPending(true); setError('')
    try {
      const result = await publishResearch(id, revision, confirmed)
      if (result.error) { setError(result.error); return }
      router.replace('/pesquisas/' + id + '/respostas'); router.refresh()
    } catch { setError('Não foi possível conectar. Tente novamente; a publicação não será duplicada.') }
    finally { setPending(false) }
  }}>
    <p className={ui.feedback}>Após publicar, perguntas, período, meta e condições ficam bloqueados, inclusive para pesquisas agendadas. Você poderá encerrar a coleta ou criar uma cópia.</p>
    <label className={css.check}><input type="checkbox" checked={confirmed} onChange={event => setConfirmed(event.target.checked)} required disabled={pending || blocked} />Revisei a pesquisa e entendo que não poderei editá-la após publicar.</label>
    {error && <p role="alert" className={ui.feedback + ' ' + ui.error}>{error}</p>}
    <button type="submit" className={ui.primary} disabled={pending || blocked || !confirmed}>{pending ? 'Publicando…' : 'Publicar pesquisa'}</button>
  </form>
}
