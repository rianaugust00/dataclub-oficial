"use client";
import { INTERVIEW_LIMITS, type InterviewAnswer, type InterviewQuestion } from '@/lib/interview'
import ui from '@/components/forms.module.css'
import css from './workspace.module.css'

export type Interview = { questions: InterviewQuestion[]; answers: string[]; position: number }

export const interviewAnswers = (interview: Interview): InterviewAnswer[] =>
  interview.questions.map((item, i) => ({ question: item.question, answer: interview.answers[i].trim() })).filter(item => item.answer)

// Uma pergunta por vez. O estado fica no editor para não se perder ao trocar de etapa.
export default function InterviewPanel({ value, onChange, onGenerate, onClose, onRestart }: {
  value: Interview
  onChange: (value: Interview) => void
  onGenerate: (answers: InterviewAnswer[]) => void
  onClose: () => void
  onRestart: () => void
}) {
  const { questions, answers, position } = value
  const current = questions[position]
  const last = position === questions.length - 1
  const answered = interviewAnswers(value)
  const setAnswer = (text: string) => onChange({ ...value, answers: answers.map((item, i) => i === position ? text.slice(0, INTERVIEW_LIMITS.answer) : item) })
  const go = (next: number) => onChange({ ...value, position: next })
  function suggest(text: string) {
    const answer = answers[position].trim()
    if (answer.toLowerCase().includes(text.toLowerCase())) return
    setAnswer(answer ? answer.replace(/[.,;]$/, '') + ', ' + text : text)
  }

  return <div className={ui.form}>
    <p className={ui.hint} role="status">Entrevista · pergunta {position + 1} de {questions.length}</p>
    <div className={ui.field}>
      <label className={ui.label} htmlFor="interview-answer">{current.question}</label>
      {current.reason && <p id="interview-reason" className={ui.hint}>{current.reason}</p>}
      {current.suggestions.length > 0 && <div className={css.chips}>{current.suggestions.map(text => <button key={text} type="button" className={ui.suggest} onClick={() => suggest(text)}>+ {text}</button>)}</div>}
      <textarea key={position} id="interview-answer" autoFocus className={ui.control} rows={3} maxLength={INTERVIEW_LIMITS.answer}
        aria-describedby={current.reason ? 'interview-reason' : undefined} value={answers[position]} onChange={event => setAnswer(event.target.value)} />
    </div>
    <div className={css.actions}>
      <button type="button" className={css.outline} disabled={position === 0} onClick={() => go(position - 1)}>← Voltar</button>
      {last
        ? <button type="button" className={ui.primary} disabled={!answered.length} onClick={() => onGenerate(answered)}>Criar questionário</button>
        : <button type="button" className={ui.primary} onClick={() => go(position + 1)}>{answers[position].trim() ? 'Próxima →' : 'Pular →'}</button>}
    </div>
    <div className={css.chips}>
      {!last && answered.length > 0 && <button type="button" className={ui.secondary} onClick={() => onGenerate(answered)}>Criar com o que já respondi</button>}
      <button type="button" className={ui.secondary} onClick={onRestart}>Receber outras perguntas</button>
      <button type="button" className={ui.secondary} onClick={onClose}>Fechar entrevista</button>
    </div>
  </div>
}
