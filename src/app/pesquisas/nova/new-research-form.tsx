"use client";

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { RESEARCH_TYPES, createDraftId, draftSaveError } from '@/lib/research-draft'
import ui from '@/components/forms.module.css'
import css from '../[id]/workspace.module.css'
import { saveResearch } from '../actions'

const MAX_OBJECTIVE = 2000

// Quem já tem conta cria a pesquisa aqui, sem voltar à landing. Usa o mesmo saveResearch do fluxo da landing.
export default function NewResearchForm() {
  const router = useRouter()
  const [type, setType] = useState<string>(RESEARCH_TYPES[0])
  const [objective, setObjective] = useState('')
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    if (pending) return
    const text = objective.trim()
    if (!text) { setError('Escreva o que você quer descobrir.'); return }
    setError(''); setPending(true)
    try {
      const result = await saveResearch({ id: createDraftId(), type, objective: text })
      if (result.needsLogin) { window.location.assign('/login?next=%2Fpesquisas%2Fnova'); return }
      if (result.error || !result.id) { setError(result.error || 'Não foi possível criar a pesquisa.'); setPending(false); return }
      router.push('/pesquisas/' + result.id)
    } catch (e) {
      setError(draftSaveError(e)); setPending(false)
    }
  }

  return <section className={ui.editor}>
    <header className={ui.editorHeader}>
      <p className={css.eyebrow}>Nova pesquisa</p>
      <h1 className={ui.title}>O que você quer <span className={ui.mark}>descobrir</span>?</h1>
      <p className={ui.description}>Escreva com suas palavras. No próximo passo a IA monta um questionário que você pode editar.</p>
    </header>
    <form onSubmit={submit} className={ui.card + ' ' + ui.form} noValidate>
      <fieldset className={ui.types}>
        <legend>Tipo de pesquisa</legend>
        <div className={ui.chips}>
          {RESEARCH_TYPES.map(item => <label key={item} className={ui.chip}>
            <input type="radio" name="type" value={item} checked={type === item} onChange={() => setType(item)} />
            <span>{item}</span>
          </label>)}
        </div>
      </fieldset>
      <div className={ui.field}>
        <label htmlFor="objective" className={ui.label}>Seu objetivo</label>
        <textarea id="objective" name="objective" className={ui.control} rows={4} maxLength={MAX_OBJECTIVE} value={objective}
          onChange={e => setObjective(e.target.value)} aria-invalid={!!error} aria-describedby="objective-help"
          placeholder="Ex.: Quero saber por que meus clientes não voltam depois da primeira compra." />
        <p id="objective-help" className={ui.hint}>Quanto mais claro o objetivo, melhores as perguntas. Você poderá ajustar tudo depois.</p>
      </div>
      {error && <p role="alert" className={ui.feedback + ' ' + ui.error}>{error}</p>}
      <div className={ui.actions} style={{ marginTop: 0 }}>
        <Link href="/pesquisas" className={ui.ghost}>Cancelar</Link>
        <button disabled={pending} className={ui.primary}>{pending ? 'Criando…' : 'Criar e montar questionário →'}</button>
      </div>
    </form>
  </section>
}
