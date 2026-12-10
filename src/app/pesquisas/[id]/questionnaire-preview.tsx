"use client";
import { useState } from 'react'
import type { Question } from '@/lib/questionnaire'
import SurveyFields from '@/components/survey-fields'
import ui from '@/components/forms.module.css'
import css from './workspace.module.css'

export default function QuestionnairePreview({ name, questions }: { name: string; questions: Question[] }) {
  const [mobile, setMobile] = useState(false)
  const [complete, setComplete] = useState(false)
  const [error, setError] = useState('')
  return <>
    <div className={css.previewTools}><button type="button" className={ui.secondary} aria-pressed={!mobile} onClick={() => setMobile(false)}>Desktop</button><button type="button" className={ui.secondary} aria-pressed={mobile} onClick={() => setMobile(true)}>Celular</button></div>
    <div className={css.previewContent} style={{ maxWidth: mobile ? 375 : 680 }}>
      <p className={css.eyebrow}>Pré-visualização · resposta de teste</p>
      <h3 className={ui.title}>{name}</h3>
      <p className={ui.note}>As respostas deste teste não são enviadas nem entram na análise.</p>
      {complete ? <div className={css.stack}><p role="status" className={ui.feedback + ' ' + ui.success}>Teste concluído. Nenhuma resposta foi registrada.</p><button type="button" className={ui.primary} onClick={() => setComplete(false)}>Testar novamente</button></div>
        : <form className={css.stack} onSubmit={event => {
          event.preventDefault()
          const data = new FormData(event.currentTarget)
          const missing = questions.findIndex(q => q.required && q.type === 'multiple' && !data.getAll(q.id).length)
          if (missing !== -1) { setError('Selecione uma alternativa na pergunta ' + (missing + 1) + '.'); return }
          setError(''); setComplete(true)
        }}>
          <SurveyFields questions={questions} />
          {error && <p role="alert" className={ui.feedback + ' ' + ui.error}>{error}</p>}
          <button className={ui.primary}>Concluir teste</button>
        </form>}
    </div>
  </>
}
