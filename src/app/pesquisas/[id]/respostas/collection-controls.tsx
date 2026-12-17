"use client";
import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createDraftId } from '@/lib/research-draft'
import { closeResearch, duplicateResearch } from '../../publication-actions'
import { useConfirm } from '@/components/confirm-dialog'
import { isLocalAddress } from '@/lib/share'
import type { Question } from '@/lib/questionnaire'
import ShareOptions from './share-options'
import ui from '@/components/forms.module.css'
import css from '../workspace.module.css'

export default function CollectionControls({ id, token, closed, questions, opensAt, reward }: { id: string; token: string; closed: boolean; questions: Pick<Question, 'type'>[]; opensAt?: string; reward?: string }) {
  const router = useRouter()
  const [confirm, confirmDialog] = useConfirm()
  const [url, setUrl] = useState('')
  const [pending, setPending] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const newId = useRef('')
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => { setUrl(window.location.origin + '/p/' + token) }, [token])
  return <section className={css.configurationCard} aria-label="Compartilhar e gerenciar pesquisa">
    <h2 className={css.sectionTitle}>Compartilhe sua pesquisa</h2>
    <div className={css.stack}>
      <label htmlFor="public-link" className={ui.label}>Link público</label>
      <input ref={input} id="public-link" className={ui.control} value={url} readOnly onFocus={event => event.target.select()} />
    </div>
    <div className={css.toolbar}>
      <button className={ui.primary} disabled={!url} onClick={async () => {
        try { await navigator.clipboard.writeText(url); setMessage('Link copiado.'); setError('') }
        catch { input.current?.focus(); input.current?.select(); setMessage('Selecione e copie o link acima.') }
      }}>Copiar link</button>
      <Link className={css.outline} href={'/p/' + token} target="_blank" rel="noopener noreferrer">Abrir pesquisa ↗</Link>
    </div>
    {url && isLocalAddress(new URL(url).hostname) && <p className={ui.hint}>Este endereço só abre neste computador ou na sua rede. Para enviar a outras pessoas, use o DataClub publicado.</p>}
    {url && !closed && <ShareOptions url={url} questions={questions} opensAt={opensAt} reward={reward} />}
    <p className={ui.hint}>A versão publicada está bloqueada para edição. Para alterar perguntas ou datas, crie uma cópia.</p>
    <div className={css.toolbar}>
      <button className={css.outline} disabled={pending} onClick={() => router.refresh()}>Atualizar respostas</button>
      <button className={css.outline} disabled={pending} onClick={async () => {
        setPending(true); setError(''); setMessage('')
        try {
          newId.current ||= createDraftId()
          const result = await duplicateResearch(id, newId.current)
          if (result.error) { setError(result.error); return }
          router.push('/pesquisas/' + result.id)
        } catch { setError('Não foi possível duplicar. Tente novamente.') }
        finally { setPending(false) }
      }}>Duplicar pesquisa</button>
      {!closed && <button className={css.outline} disabled={pending} onClick={async () => {
        if (!await confirm({
          title: 'Encerrar a coleta?',
          message: 'Novas respostas serão bloqueadas e não será possível reabrir a coleta. As respostas que você já recebeu são preservadas e os resultados ficam disponíveis.',
          confirmLabel: 'Encerrar coleta',
          tone: 'danger',
        })) return
        setPending(true); setError(''); setMessage('')
        try {
          const result = await closeResearch(id)
          if (result.error) { setError(result.error); return }
          setMessage('Coleta encerrada. As respostas foram preservadas.'); router.refresh()
        } catch { setError('Não foi possível encerrar. Atualize a página e tente novamente.') }
        finally { setPending(false) }
      }}>Encerrar coleta</button>}
    </div>
    {pending && <p role="status" className={ui.hint}>Processando…</p>}
    {message && <p role="status" className={ui.feedback}>{message}</p>}
    {error && <p role="alert" className={ui.feedback + ' ' + ui.error}>{error}</p>}
    {confirmDialog}
  </section>
}
