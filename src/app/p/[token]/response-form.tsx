"use client";
import { useEffect, useRef, useState } from 'react'
import { createDraftId, UUID_PATTERN } from '@/lib/research-draft'
import { answerIssues, type Answers } from '@/lib/publication'
import type { Question } from '@/lib/questionnaire'
import SurveyFields from '@/components/survey-fields'
import { CouponReceipt, responseStorageKey } from './coupon'
import ui from '@/components/forms.module.css'
import css from '@/app/pesquisas/[id]/workspace.module.css'

export default function ResponseForm({ token, questions, hasReward }: { token: string; questions: Question[]; hasReward: boolean }) {
  const [submission, setSubmission] = useState('')
  const [complete, setComplete] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const submitting = useRef(false)
  const storageKey = responseStorageKey(token)
  useEffect(() => {
    try {
      const stored = localStorage.getItem(storageKey)
      const id = stored && UUID_PATTERN.test(stored) ? stored : createDraftId()
      setSubmission(id)
      localStorage.setItem(storageKey, id)
      if (localStorage.getItem(storageKey + ':sent') === id) setComplete(true)
    } catch {
      try { setSubmission(createDraftId()) } catch { setError('Abra a pesquisa em um navegador atualizado para responder.') }
    }
  }, [storageKey])
  if (complete) return <section className={css.empty}><h2>Obrigado por participar!</h2><p role="status">Sua resposta foi registrada.{!hasReward && ' Você já pode fechar esta página.'}</p>{hasReward && <CouponReceipt token={token} submission={submission} />}</section>
  return <form className={css.stack} onSubmit={async event => {
    event.preventDefault()
    if (submitting.current || !submission) return
    const form = new FormData(event.currentTarget)
    const answers: Answers = {}
    questions.forEach(q => {
      if (q.type === 'multiple') {
        const values = form.getAll(q.id).map(String)
        if (values.length) answers[q.id] = values
      } else {
        const value = String(form.get(q.id) ?? '').trim()
        if (value) answers[q.id] = q.type === 'scale' ? Number(value) : value
      }
    })
    const issues = answerIssues(questions, answers)
    if (issues.length) { setError(issues.join(' ')); return }
    submitting.current = true; setPending(true); setError('')
    try {
      const response = await fetch('/api/public/pesquisas/' + token + '/respostas', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ submission, answers }),
      })
      const body = await response.json()
      if (!response.ok) { setError(body.error || 'Não foi possível enviar. Tente novamente.'); return }
      try { localStorage.setItem(storageKey + ':sent', submission) } catch { /* Receipt remains confirmed in the database. */ }
      setComplete(true)
    } catch { setError('A conexão falhou. Suas respostas continuam aqui. Tente enviar novamente.') }
    finally { submitting.current = false; setPending(false) }
  }}>
    <p className={ui.hint}>* Perguntas obrigatórias. Suas respostas serão acessíveis ao responsável por esta pesquisa. Não inclua dados pessoais sensíveis nos campos abertos.</p>
    <fieldset className={css.editorFieldset} disabled={pending}><div className={css.stack}><SurveyFields questions={questions} /></div></fieldset>
    {error && <p role="alert" className={ui.feedback + ' ' + ui.error}>{error}</p>}
    <button type="submit" className={ui.primary} disabled={pending || !submission}>{pending ? 'Enviando respostas…' : 'Enviar respostas'}</button>
    <p className={ui.hint}>Suas respostas vão para quem criou esta pesquisa. Não escreva senhas nem dados de cartão. <a className={ui.alternate} href="/privacidade" target="_blank">Política de privacidade</a></p>
  </form>
}
