"use client";
import { type Question, type QuestionType, TYPE_LABELS } from '@/lib/questionnaire'
import ui from '@/components/forms.module.css'
import css from './workspace.module.css'

export default function QuestionCard({ question, index, count, onChange, onMove, onDuplicate, onRemove }: {
  question: Question; index: number; count: number; onChange: (question: Question) => void
  onMove: (offset: number) => void; onDuplicate: () => void; onRemove: () => void
}) {
  const choice = question.type === 'single' || question.type === 'multiple'
  function changeType(type: QuestionType) {
    onChange({ ...question, type, options: type === 'single' || type === 'multiple' ? (question.options.length ? question.options : ['', '']) : [] })
  }
  return <article className={css.question}>
    <div className={css.questionHeader}>
      <h3>Pergunta {index + 1}</h3>
      <div className={css.tools}>
        <button type="button" disabled={index === 0} onClick={() => onMove(-1)} aria-label={'Mover pergunta ' + (index + 1) + ' para cima'}>↑</button>
        <button type="button" disabled={index === count - 1} onClick={() => onMove(1)} aria-label={'Mover pergunta ' + (index + 1) + ' para baixo'}>↓</button>
        <button type="button" disabled={count >= 30} onClick={onDuplicate}>Duplicar</button>
        <button type="button" onClick={onRemove}>Excluir</button>
      </div>
    </div>
    <div className={ui.field}>
      <label className={ui.label} htmlFor={question.id + '-title'}>Enunciado</label>
      <textarea className={ui.control + ' ' + css.questionTitle} id={question.id + '-title'} rows={2} maxLength={500} value={question.title} placeholder="Escreva uma pergunta clara e objetiva" onChange={event => onChange({ ...question, title: event.target.value })} />
    </div>
    <div className={css.questionSettings}>
      <div className={ui.field}><label className={ui.label} htmlFor={question.id + '-type'}>Tipo de resposta</label>
        <select className={ui.control} id={question.id + '-type'} value={question.type} onChange={event => changeType(event.target.value as QuestionType)}>{Object.entries(TYPE_LABELS).map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select>
      </div>
      <label className={css.check}><input type="checkbox" checked={question.required} onChange={event => onChange({ ...question, required: event.target.checked })} />Resposta obrigatória</label>
    </div>
    {choice && <div className={css.options}>
      <p className={ui.label}>Alternativas</p>
      {question.options.map((option, i) => <div className={css.optionRow} key={i}>
        <span aria-hidden="true" className={css.optionNumber}>{i + 1}</span>
        <input aria-label={'Alternativa ' + (i + 1) + ' da pergunta ' + (index + 1)} className={ui.control} maxLength={200} value={option} placeholder="Texto da alternativa" onChange={event => onChange({ ...question, options: question.options.map((old, n) => n === i ? event.target.value : old) })} />
        <button type="button" className={css.removeOption} disabled={question.options.length <= 2} aria-label={'Remover alternativa ' + (i + 1)} onClick={() => onChange({ ...question, options: question.options.filter((_, n) => n !== i) })}>×</button>
      </div>)}
      <button type="button" className={ui.secondary} disabled={question.options.length >= 10} onClick={() => onChange({ ...question, options: [...question.options, ''] })}>+ Adicionar alternativa</button>
    </div>}
    {question.type === 'scale' && <p className={ui.hint}>Escala de 1 a 5. Explique no enunciado o significado de 1 e de 5.</p>}
    {question.type === 'text' && <p className={ui.hint}>O participante terá um campo livre para responder.</p>}
  </article>
}
