import type { Question } from '@/lib/questionnaire'
import ui from './forms.module.css'
import css from '@/app/pesquisas/[id]/workspace.module.css'

export default function SurveyFields({ questions }: { questions: Question[] }) {
  return <>{questions.map((q, i) => <fieldset key={q.id} className={css.previewQuestion} id={'question-' + q.id}>
    <legend>{i + 1}. {q.title}{q.required ? ' *' : ' (opcional)'}</legend>
    {q.type === 'text' ? <textarea aria-label={q.title} name={q.id} required={q.required} maxLength={2000} className={ui.control} rows={3} />
      : q.type === 'scale' ? <div className={css.scale}>{[1, 2, 3, 4, 5].map(value => <label key={value}><input type="radio" name={q.id} value={value} required={q.required} />{value}</label>)}</div>
      : q.options.map((option, n) => <label className={css.previewOption} key={n}><input type={q.type === 'single' ? 'radio' : 'checkbox'} name={q.id} value={option} required={q.type === 'single' && q.required} />{option}</label>)}
    {q.type === 'multiple' && <p className={ui.hint}>Você pode selecionar mais de uma alternativa.</p>}
  </fieldset>)}</>
}
