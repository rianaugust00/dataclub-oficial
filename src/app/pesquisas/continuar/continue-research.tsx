"use client";

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { DRAFT_KEY, parseDraft } from '@/lib/research-draft'
import ui from '@/components/forms.module.css'
import { saveResearch } from '../actions'

export default function ContinueResearch() {
  const started = useRef(false)
  const [error, setError] = useState('')
  const [pending, setPending] = useState(true)

  async function save() {
    setError(''); setPending(true)
    try {
      const raw = localStorage.getItem(DRAFT_KEY)
      const draft = parseDraft(JSON.parse(raw || 'null'))
      if (!draft) {
        setError('Não encontramos um rascunho neste navegador. Se você começou em outro dispositivo, volte a ele para continuar ou crie uma nova pesquisa.')
        setPending(false)
        return
      }
      const result = await saveResearch(draft)
      if (result.needsLogin) { window.location.assign('/login?next=%2Fpesquisas%2Fcontinuar'); return }
      if (result.error || !result.id) { setError(result.error || 'Não foi possível salvar.'); setPending(false); return }
      // Preserve any newer draft created in another tab.
      try { if (localStorage.getItem(DRAFT_KEY) === raw) localStorage.removeItem(DRAFT_KEY) } catch { /* Saving succeeded; retries are idempotent. */ }
      window.location.replace('/pesquisas/' + result.id)
    } catch {
      setError('Não foi possível continuar agora. Seu rascunho não foi apagado. Verifique sua conexão e tente novamente.')
      setPending(false)
    }
  }

  useEffect(() => {
    if (!started.current) { started.current = true; void save() }
  }, [])

  return <section className={ui.card}>
    <h1 className={ui.title} style={{ marginBottom: 16, textAlign: 'left' }}>Vamos continuar sua pesquisa</h1>
    {pending ? <p role="status" className={ui.description} style={{ margin: 0 }}>Salvando sua pesquisa na conta…</p>
      : <><p role="alert" className={ui.feedback + ' ' + ui.error} style={{ marginBottom: 20 }}>{error}</p><button onClick={save} className={ui.primary}>Tentar novamente</button></>}
    <div className={ui.links} style={{ justifyItems: 'start' }}>
      <Link href="/pesquisas/nova" className={ui.alternate}>Criar uma pesquisa</Link>
      <Link href="/pesquisas" className={ui.secondary}>Minhas pesquisas</Link>
    </div>
  </section>
}
