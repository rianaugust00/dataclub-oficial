"use client";
import Link from 'next/link'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { collectionState } from '@/lib/publication'
import { DRAFT_KEY } from '@/lib/research-draft'
import { useConfirm } from '@/components/confirm-dialog'
import ui from '@/components/forms.module.css'
import { deleteResearch } from './delete-actions'

export default function DeleteResearchButton({ research, userId }: {
  research: { id: string; name: string; publicada_em: string | null; encerrada_em: string | null; inicio_em: string | null; fim_em: string | null; hasReward: boolean }
  userId: string
}) {
  const router = useRouter()
  const [confirm, confirmDialog] = useConfirm()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [mustClose, setMustClose] = useState(false)
  return <div className={ui.cardFoot}>
    <button type="button" className={ui.dangerBtn} disabled={pending} aria-label={'Excluir pesquisa: ' + research.name} onClick={async () => {
      if (pending) return
      setError(''); setMustClose(false)
      const state = collectionState(research)
      if (state === 'active' || state === 'scheduled') {
        const message = state === 'active' ? 'Esta pesquisa está em andamento. Encerre a coleta antes de excluir a pesquisa.' : 'Esta pesquisa está agendada. Encerre a pesquisa antes de excluí-la.'
        setError(message); setMustClose(true); return
      }
      if (!await confirm({
        title: 'Excluir “' + research.name + '”?',
        message: 'A pesquisa e todas as suas respostas serão removidas permanentemente.' + (research.hasReward ? ' Os cupons já entregues deixarão de poder ser validados.' : '') + ' Esta ação não pode ser desfeita.',
        confirmLabel: 'Excluir pesquisa',
        tone: 'danger',
      })) return
      setPending(true)
      try {
        const result = await deleteResearch(research.id, true)
        if (result.error) {
          setError(result.error); setMustClose(Boolean(result.mustClose))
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
    {error && <p role="alert" className={ui.feedback + ' ' + ui.error}>{error}</p>}
    {confirmDialog}
    {mustClose && <Link className={ui.alternate} href={'/pesquisas/' + research.id + '/respostas'}>Abrir pesquisa para encerrar →</Link>}
  </div>
}
