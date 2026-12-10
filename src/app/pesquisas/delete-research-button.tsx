"use client";
import Link from 'next/link'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { collectionState } from '@/lib/publication'
import { DRAFT_KEY } from '@/lib/research-draft'
import { deleteResearch } from './delete-actions'

export default function DeleteResearchButton({ research, userId }: {
  research: { id: string; name: string; published_at: string | null; closed_at: string | null; inicio_em: string | null; fim_em: string | null }
  userId: string
}) {
  const router = useRouter()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [mustClose, setMustClose] = useState(false)
  return <div className="border-t border-white/10 px-6 py-3">
    <button type="button" className="min-h-11 rounded-lg px-3 py-2 text-sm text-red-300 hover:bg-red-400/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-300 disabled:opacity-50" disabled={pending} aria-label={'Excluir pesquisa: ' + research.name} onClick={async () => {
      if (pending) return
      setError(''); setMustClose(false)
      const state = collectionState(research)
      if (state === 'active' || state === 'scheduled') {
        const message = state === 'active' ? 'Esta pesquisa está em andamento. Encerre a coleta antes de excluir a pesquisa.' : 'Esta pesquisa está agendada. Encerre a pesquisa antes de excluí-la.'
        setError(message); setMustClose(true); window.alert(message); return
      }
      if (!window.confirm('Excluir “' + research.name + '”? A pesquisa e todas as suas respostas serão removidas permanentemente. Esta ação não pode ser desfeita.')) return
      setPending(true)
      try {
        const result = await deleteResearch(research.id, true)
        if (result.error) {
          setError(result.error); setMustClose(Boolean(result.mustClose))
          if (result.mustClose) window.alert(result.error)
          return
        }
        try {
          localStorage.removeItem('dataclub-workspace:' + userId + ':' + research.id)
          const draft = JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null')
          if (draft?.id === research.id) localStorage.removeItem(DRAFT_KEY)
        } catch { /* Removal on the server already succeeded. */ }
        router.refresh()
      } catch { setError('A conexão falhou. Atualize a página para conferir se a pesquisa foi excluída antes de tentar novamente.') }
      finally { setPending(false) }
    }}>{pending ? 'Excluindo…' : 'Excluir pesquisa'}</button>
    {error && <p role="alert" className="mt-2 text-sm text-red-300">{error}</p>}
    {mustClose && <Link className="mt-2 inline-flex min-h-11 items-center text-sm text-cryo-cyan underline underline-offset-4" href={'/pesquisas/' + research.id + '/respostas'}>Abrir pesquisa para encerrar →</Link>}
  </div>
}
