"use client";
import { useCallback, useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { RESEARCH_TYPES, createDraftId, parseDraft, suggestResearchName } from '@/lib/research-draft'
import { briefIssues, BRIEF_LIMITS, moveQuestion, parseBrief, parseQuestions, questionnaireErrors, reviewQuestionnaire, starterQuestions, type Brief, type Question, type Workspace } from '@/lib/questionnaire'
import type { QuestionnaireReview, ReviewIssue } from '@/lib/questionnaire-review-ai'
import { saveWorkspace } from '../workspace-actions'
import QuestionCard from './question-card'
import QuestionnairePreview from './questionnaire-preview'
import InterviewPanel, { type Interview } from './interview-panel'
import type { InterviewAnswer, InterviewQuestion } from '@/lib/interview'
import Configuration from './research-configuration'
import { configurationFieldIssues, configurationIssues, defaultEndsAt, EMPTY_CONFIGURATION, parseConfiguration } from '@/lib/research-configuration'
import AiProgress, { GENERATION_PROGRESS, INTERVIEW_PROGRESS, REVIEW_PROGRESS } from '@/components/ai-progress'
import { useConfirm } from '@/components/confirm-dialog'
import ui from '@/components/forms.module.css'
import css from './workspace.module.css'

type ReviewView = Omit<QuestionnaireReview, 'issues'> & { issues: (ReviewIssue & { id: string | null })[] }

export default function ResearchEditor({ initial, userId, aiAvailable, configurationAvailable, publicationAvailable, rewardsAvailable }: { initial: Workspace; userId: string; aiAvailable: boolean; configurationAvailable: boolean; publicationAvailable: boolean; rewardsAvailable: boolean }) {
  const router = useRouter()
  const [draft, setDraft] = useState(initial)
  const [ready, setReady] = useState(false)
  const [saving, setSaving] = useState(false)
  const [transitioning, setTransitioning] = useState(false)
  const [generating, setGenerating] = useState(false)
  const [reviewing, setReviewing] = useState(false)
  const [interview, setInterview] = useState<Interview | null>(null)
  const [interviewOpen, setInterviewOpen] = useState(false)
  const [interviewing, setInterviewing] = useState(false)
  const [review, setReview] = useState<ReviewView | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [localError, setLocalError] = useState(false)
  const [backup, setBackup] = useState<Workspace | null>(null)
  const [conflict, setConflict] = useState(false)
  const [undo, setUndo] = useState<Question[] | null>(null)
  const [previewKey, setPreviewKey] = useState(0)
  // Só mostra os erros de data depois da primeira tentativa de avançar, e some conforme a pessoa corrige.
  const [configAttempt, setConfigAttempt] = useState(false)
  const [confirm, confirmDialog] = useConfirm()
  const preview = useRef<HTMLDialogElement>(null)
  const current = useRef(draft)
  const lastSaved = useRef(JSON.stringify(initial))
  const savingRef = useRef(false)
  const recovered = useRef(false)
  const storageKey = 'dataclub-workspace:' + userId + ':' + initial.id
  current.current = draft
  const dirty = JSON.stringify(draft) !== lastSaved.current

  useEffect(() => {
    // Server-action revalidation can refresh `initial` during a save. Recover only on entry.
    if (recovered.current) return
    recovered.current = true
    try {
      const candidate = JSON.parse(localStorage.getItem(storageKey) || 'null') as Workspace | null
      if (candidate && candidate.configuration === undefined) candidate.configuration = { ...EMPTY_CONFIGURATION }
      if (candidate && candidate.id === initial.id && parseDraft(candidate) && parseBrief(candidate.brief) && parseQuestions(candidate.questions)
        && parseConfiguration(candidate.configuration) && Number.isSafeInteger(candidate.revision) && candidate.revision >= 0
        && ['rascunho', 'questionario', ...(configurationAvailable ? ['configuracao'] : [])].includes(candidate.step)) {
        if (candidate.revision === initial.revision) {
          if (JSON.stringify(candidate) !== JSON.stringify(initial)) {
            setDraft(candidate); setNotice('Recuperamos as alterações que estavam neste navegador.')
          }
        } else if (JSON.stringify(candidate) !== JSON.stringify(initial)) {
          setBackup(candidate)
          setNotice('Existe uma cópia local de outra versão. Você pode baixá-la antes de continuar.')
        }
      }
    } catch { setLocalError(true) }
    setReady(true)
  }, [initial, storageKey, configurationAvailable])

  useEffect(() => {
    if (!ready || backup) return
    try { localStorage.setItem(storageKey, JSON.stringify(draft)); setLocalError(false) } catch { setLocalError(true) }
  }, [draft, ready, storageKey, backup])

  useEffect(() => {
    if (!dirty) return
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = '' }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  const persist = useCallback(async (snapshot = current.current, finishConfiguration = false): Promise<boolean> => {
    if (savingRef.current || conflict) return false
    savingRef.current = true; setSaving(true); setError('')
    try {
      const result = await saveWorkspace({ ...snapshot, configuration: configurationAvailable ? snapshot.configuration : undefined }, finishConfiguration)
      if (result.error || result.revision === undefined) {
        setError(result.error || 'Não foi possível salvar.'); setConflict(Boolean(result.conflict)); return false
      }
      const saved = { ...snapshot, revision: result.revision }
      lastSaved.current = JSON.stringify(saved)
      setDraft(previous => ({ ...previous, revision: result.revision! }))
      return true
    } catch { setError('Não foi possível conectar. Suas alterações continuam no editor. Tente salvar novamente.'); return false }
    finally { savingRef.current = false; setSaving(false) }
  }, [conflict, configurationAvailable])

  useEffect(() => {
    if (!ready || !dirty || saving || generating || error || conflict || backup || !draft.objective.trim()) return
    const timer = window.setTimeout(() => { void persist() }, 1200)
    return () => window.clearTimeout(timer)
  }, [draft, ready, dirty, saving, generating, error, conflict, backup, persist])

  function change(patch: Partial<Workspace>) {
    setDraft(previous => ({ ...previous, ...patch }))
    setNotice('')
    if (!conflict) setError('')
  }
  function brief(key: keyof Brief, value: string | number | null) {
    change({ brief: { ...draft.brief, [key]: value } })
  }
  function questions(value: Question[]) { change({ questions: value }); setNotice('') }
  function downloadBackup() {
    const blob = new Blob([JSON.stringify(backup || draft, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a'); anchor.href = url; anchor.download = 'pesquisa-rascunho.json'; anchor.click()
    URL.revokeObjectURL(url)
  }
  async function next() {
    const issues = briefIssues(draft.brief, draft.objective)
    if (issues.length) { setError(issues.join(' ')); return }
    const nextDraft: Workspace = { ...draft, step: 'questionario' }
    setTransitioning(true)
    try {
      if (await persist(nextDraft)) setDraft(previous => ({ ...previous, step: 'questionario' }))
    } finally { setTransitioning(false) }
  }
  async function configure() {
    if (!configurationAvailable) { setError('A etapa de configuração precisa ser habilitada no banco de dados.'); return }
    const issues = [...briefIssues(draft.brief, draft.objective), ...questionnaireErrors(draft.questions)]
    if (issues.length) { setError(issues.join(' ')); return }
    setTransitioning(true)
    try {
      // Quem ainda não escolheu o encerramento recebe uma sugestão (14 dias), que pode ser ajustada.
      const configuration = draft.configuration.endsAt ? draft.configuration : { ...draft.configuration, endsAt: defaultEndsAt() }
      if (await persist({ ...draft, configuration, step: 'configuracao' })) {
        setDraft(previous => ({ ...previous, configuration: previous.configuration.endsAt ? previous.configuration : configuration, step: 'configuracao' }))
        setNotice('Questionário salvo. Agora defina o período e a meta da pesquisa.')
      }
    } finally { setTransitioning(false) }
  }
  // Erros de data aparecem junto dos campos; devolve true se houver algum e leva o foco ao primeiro.
  function configurationHasProblems(): boolean {
    // Cada chave é o id do campo na tela.
    const [first] = Object.keys(configurationFieldIssues(draft.configuration))
    if (!first) return false
    setConfigAttempt(true)
    setError('Confira os campos destacados.')
    window.setTimeout(() => document.getElementById(first)?.focus(), 0)
    return true
  }
  async function finishConfiguration() {
    if (configurationHasProblems()) return
    setTransitioning(true)
    try {
      if (await persist(current.current, true)) setNotice('Configuração salva na sua conta. Você pode sair e retomar depois. A pesquisa ainda não foi publicada.')
    } finally { setTransitioning(false) }
  }
  async function reviewPublication() {
    if (!publicationAvailable) { setError('Esta etapa está temporariamente indisponível. Tente novamente mais tarde.'); return }
    const issues = [...briefIssues(draft.brief, draft.objective), ...questionnaireErrors(draft.questions)]
    if (issues.length) { setError(issues.join(' ')); return }
    // Vindo de outra etapa sem período definido, leva a pessoa à configuração (já com a sugestão de encerramento).
    if (draft.step !== 'configuracao' && configurationIssues(draft.configuration).length) { await configure(); return }
    if (configurationHasProblems()) return
    setTransitioning(true)
    try {
      if (await persist({ ...current.current, step: 'configuracao' }, true)) {
        setDraft(previous => ({ ...previous, step: 'configuracao' }))
        router.push('/pesquisas/' + draft.id + '/publicar')
      }
    } finally { setTransitioning(false) }
  }
  async function startInterview(restart = false) {
    // Reabrir a entrevista já feita não gasta outro uso de IA.
    if (interview && !restart) { setInterviewOpen(true); return }
    if (interview?.answers.some(answer => answer.trim()) && !await confirm({
      title: 'Receber outras perguntas?',
      message: 'As respostas que você já escreveu serão descartadas.',
      confirmLabel: 'Receber outras',
    })) return
    setInterviewing(true); setError(''); setNotice('')
    try {
      if (!await persist()) return
      const response = await fetch('/api/pesquisas/' + draft.id + '/entrevista', { method: 'POST' })
      const body = await response.json()
      const result = body.questions as InterviewQuestion[] | undefined
      if (!response.ok || !result?.length) { setError(body.error || 'Não foi possível preparar a entrevista.'); return }
      setInterview({ questions: result, answers: result.map(() => ''), position: 0 })
      setInterviewOpen(true)
    } catch { setError('Não foi possível preparar a entrevista agora.') }
    finally { setInterviewing(false) }
  }
  async function generate(answers?: InterviewAnswer[]) {
    if (draft.questions.length && !await confirm({
      title: 'Gerar uma nova versão?',
      message: 'As perguntas atuais serão substituídas pelas que a IA gerar. Logo depois você poderá desfazer a alteração.',
      confirmLabel: 'Gerar nova versão',
    })) return
    setGenerating(true); setError(''); setNotice('')
    try {
      if (!await persist()) return
      const response = await fetch('/api/pesquisas/' + draft.id + '/gerar', {
        method: 'POST',
        ...(answers?.length ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ interview: answers }) } : {}),
      })
      const body = await response.json()
      const result = parseQuestions(body.questions)
      if (!response.ok || !result?.length) { setError(body.error || 'Não foi possível gerar um questionário válido.'); return }
      setUndo(draft.questions); setReview(null); setInterviewOpen(false)
      setDraft(previous => ({ ...previous, questions: result }))
      setNotice('Questionário gerado por IA. Revise as perguntas antes de usar.')
    } catch { setError('Não foi possível gerar agora. As perguntas atuais foram preservadas.') }
    finally { setGenerating(false) }
  }
  async function reviewWithAI() {
    setReviewing(true); setError(''); setNotice('')
    try {
      if (!await persist()) return
      const sent = current.current.questions
      const response = await fetch('/api/pesquisas/' + draft.id + '/revisar', { method: 'POST' })
      const body = await response.json()
      if (!response.ok || !body.review) { setError(body.error || 'Não foi possível revisar agora.'); return }
      const result = body.review as QuestionnaireReview
      setReview({ ...result, issues: result.issues.map(issue => ({ ...issue, id: issue.question > 0 ? sent[issue.question - 1]?.id ?? null : null })) })
    } catch { setError('Não foi possível revisar agora. Suas perguntas foram preservadas.') }
    finally { setReviewing(false) }
  }
  function applyRewrite(issue: ReviewIssue & { id: string | null }) {
    if (!issue.id || !issue.rewrite) return
    setUndo(draft.questions)
    questions(draft.questions.map(q => q.id === issue.id ? { ...q, title: issue.rewrite } : q))
    setReview(previous => previous && { ...previous, issues: previous.issues.filter(item => item !== issue) })
    setNotice('Redação aplicada. Você pode desfazer na barra acima da lista.')
  }
  const issues = questionnaireErrors(draft.questions)
  const warnings = reviewQuestionnaire(draft.questions)
  function briefField(key: keyof typeof BRIEF_LIMITS, label: string, multiline = false, required = false, extra?: React.ReactNode) {
    return <div className={ui.field}>
      <label className={ui.label} htmlFor={key}>{label}{required ? ' *' : ' (opcional)'}</label>
      {multiline ? <textarea id={key} className={ui.control} maxLength={BRIEF_LIMITS[key]} rows={3} value={draft.brief[key]} onChange={event => brief(key, event.target.value)} />
        : <input id={key} className={ui.control} maxLength={BRIEF_LIMITS[key]} value={draft.brief[key]} onChange={event => brief(key, event.target.value)} />}
      {extra}
    </div>
  }
  // Com o nome em branco, oferece um nome pronto (tipo + empresa); só entra se a pessoa clicar.
  const suggestedName = suggestResearchName(draft.type, draft.brief.company, BRIEF_LIMITS.name)
  const nameSuggestion = !draft.brief.name.trim() && <button type="button" className={ui.suggest} onClick={() => brief('name', suggestedName)}>Usar sugestão: “{suggestedName}”</button>

  return <div className={ui.editor}>
    <ol className={css.steps} aria-label="Etapas da pesquisa">
      <li><button disabled={!ready || generating || saving || conflict} aria-current={draft.step === 'rascunho' ? 'step' : undefined} onClick={() => change({ step: 'rascunho' })}>01 · Objetivo</button></li>
      <li><button disabled={!ready || generating || saving || conflict || !!briefIssues(draft.brief, draft.objective).length} aria-current={draft.step === 'questionario' ? 'step' : undefined} onClick={next}>02 · Questionário</button></li>
      <li><button disabled={!ready || !configurationAvailable || generating || saving || conflict} aria-current={draft.step === 'configuracao' ? 'step' : undefined} onClick={configure}>03 · Configuração</button></li>
      <li><button disabled={!ready || !publicationAvailable || generating || saving || conflict || transitioning} onClick={reviewPublication}>04 · Publicação</button></li>
    </ol>
    <header className={ui.editorHeader}>
      <p className={css.eyebrow}>{draft.step === 'configuracao' ? 'Prepare o próximo passo' : draft.step === 'rascunho' ? 'Conte o que quer descobrir' : 'Suas perguntas, do seu jeito'}</p>
      <h1 className={ui.title}>{draft.step === 'configuracao' ? 'Configure sua pesquisa' : draft.step === 'rascunho' ? 'Prepare sua pesquisa' : 'Construa seu questionário'}</h1>
      <p className={ui.description}>{draft.step === 'configuracao' ? 'Defina quando a coleta deve acontecer e quantas pessoas você quer ouvir.' : draft.step === 'rascunho' ? 'Um objetivo claro é o primeiro passo para respostas úteis.' : 'Revise cada pergunta e ajuste o que fizer sentido para seu público.'}</p>
    </header>
    <div className={css.toolbar}>
      <span role="status" className={css.saveStatus}>{saving ? 'Salvando na conta…' : dirty ? 'Alterações pendentes' : 'Tudo salvo na sua conta'}</span>
      <button className={css.outline} disabled={!ready || saving || generating || conflict || !dirty} onClick={() => void persist()}>Salvar agora</button>
    </div>
    {error && <p role="alert" className={ui.feedback + ' ' + ui.error}>{error}</p>}
    {notice && <p role="status" className={ui.feedback}>{notice}</p>}
    {!configurationAvailable && <p role="status" className={ui.hint}>O questionário pode ser editado e salvo. A configuração está temporariamente indisponível; tente novamente mais tarde.</p>}
    {localError && <p role="alert" className={ui.hint}>O navegador não permitiu guardar uma cópia local. Salve na conta antes de sair.</p>}
    {(backup || conflict) && <div className={css.toolbar}><button className={css.outline} onClick={downloadBackup}>Baixar cópia das alterações</button>{backup && <button className={ui.secondary} onClick={() => { setBackup(null); setNotice('') }}>Continuar com a versão atual</button>}</div>}

    <fieldset className={css.editorFieldset} disabled={!ready || generating || reviewing || interviewing || transitioning || conflict}>
    {draft.step === 'rascunho' ? <div className={ui.card}>
      <div className={ui.form}>
        <p className={ui.hint}>Os campos com * são necessários para criar o questionário.</p>
        {briefField('name', 'Nome da pesquisa', false, true, nameSuggestion)}
        <div className={ui.field}><label className={ui.label} htmlFor="type">Tipo de pesquisa</label>
          <select id="type" className={ui.control} value={draft.type} onChange={event => change({ type: event.target.value })}>{RESEARCH_TYPES.map(type => <option key={type}>{type}</option>)}</select>
        </div>
        <div className={ui.field}><label className={ui.label} htmlFor="objective">O que você deseja descobrir? *</label>
          <textarea id="objective" className={ui.control} maxLength={2000} rows={4} value={draft.objective} onChange={event => change({ objective: event.target.value })} />
        </div>
        {briefField('audience', 'Quem deve responder?', false, true)}
        <div className={css.twoColumns}>{briefField('company', 'Empresa ou projeto')}{briefField('region', 'Região da pesquisa')}</div>
        <div className={ui.field}><label className={ui.label} htmlFor="target">Meta de respostas (opcional)</label>
          <input id="target" className={ui.control} type="number" min={1} max={1000000} step={1} value={draft.brief.target ?? ''} onChange={event => brief('target', event.target.value === '' ? null : Number(event.target.value))} />
        </div>
        {briefField('context', 'Informações importantes sobre o negócio', true)}
        {briefField('decisions', 'Quais decisões os resultados vão ajudar a tomar?', true)}
        <div className={ui.actions}><button type="button" disabled={saving} className={ui.primary} onClick={next}>{transitioning ? 'Salvando…' : 'Salvar e criar questionário →'}</button></div>
      </div>
    </div> : draft.step === 'configuracao' ? <Configuration value={draft.configuration} target={draft.brief.target} name={draft.brief.name} questionCount={draft.questions.length} saving={saving}
      errors={configAttempt ? configurationFieldIssues(draft.configuration) : {}}
      onChange={configuration => change({ configuration })} onTarget={value => brief('target', value)} onBack={next} onSave={finishConfiguration} onContinue={reviewPublication} publicationAvailable={publicationAvailable} rewardsAvailable={rewardsAvailable} /> : <>
      <div className={css.toolbar}>
        <span className={ui.hint}>{draft.questions.length} de 30 perguntas · {draft.questions.filter(q => q.required).length} obrigatórias</span>
        <button type="button" className={css.outline} disabled={!!issues.length} onClick={() => { setPreviewKey(value => value + 1); preview.current?.showModal() }}>Pré-visualizar pesquisa</button>
      </div>
      <div className={ui.card}>
        <p className={ui.label}>Comece com uma primeira versão</p>
        <p className={ui.hint}>{aiAvailable ? 'Na entrevista, a IA faz algumas perguntas sobre o seu negócio antes de criar o questionário. O objetivo, as informações da pesquisa e as suas respostas são enviados à IA.' : 'A geração por IA ainda não está habilitada. Use o modelo inicial ou crie suas próprias perguntas.'}</p>
        {interviewOpen && interview ? <InterviewPanel value={interview} onChange={setInterview} onGenerate={answers => void generate(answers)} onClose={() => setInterviewOpen(false)} onRestart={() => void startInterview(true)} /> : <div className={css.actions}>
          <button type="button" className={ui.primary} disabled={!aiAvailable || saving || generating} onClick={() => void startInterview()}>{interviewing ? 'Preparando perguntas…' : interview ? 'Voltar à entrevista' : 'Fazer entrevista e gerar'}</button>
          <button type="button" className={css.outline} disabled={!aiAvailable || saving || generating} onClick={() => void generate()}>{generating ? 'Criando perguntas…' : 'Gerar sem entrevista'}</button>
          <button type="button" className={css.outline} onClick={async () => {
            if (draft.questions.length && !await confirm({
              title: 'Usar o modelo inicial?',
              message: 'As perguntas atuais serão substituídas pelo modelo de satisfação. Logo depois você poderá desfazer a alteração.',
              confirmLabel: 'Usar o modelo',
            })) return
            setUndo(draft.questions); questions(starterQuestions(createDraftId)); setNotice('Modelo inicial de satisfação aplicado. Adapte-o ao seu objetivo; este modelo não foi gerado por IA.')
          }}>Usar modelo de satisfação</button>
        </div>}
        {interviewing && <AiProgress plan={INTERVIEW_PROGRESS} />}
        {generating && <AiProgress plan={GENERATION_PROGRESS} />}
      </div>
      {undo && <div className={css.toolbar}><span className={ui.hint}>A última alteração na lista pode ser desfeita.</span><button type="button" className={ui.secondary} onClick={() => { questions(undo); setUndo(null) }}>Desfazer</button></div>}
      {!draft.questions.length && <div className={css.empty}><h2>Vamos fazer as perguntas certas?</h2><p>Use uma sugestão inicial ou adicione a primeira pergunta abaixo.</p></div>}
      <div className={css.stack}>{draft.questions.map((question, index) => <QuestionCard key={question.id} question={question} index={index} count={draft.questions.length}
        onChange={value => questions(draft.questions.map(q => q.id === value.id ? value : q))}
        onMove={offset => questions(moveQuestion(draft.questions, index, offset))}
        onDuplicate={() => { setUndo(draft.questions); const list = [...draft.questions]; list.splice(index + 1, 0, { ...question, id: createDraftId(), options: [...question.options] }); questions(list) }}
        onRemove={() => { setUndo(draft.questions); questions(draft.questions.filter(q => q.id !== question.id)) }}
      />)}</div>
      <div className={css.toolbar}>
        <button type="button" className={css.outline} disabled={draft.questions.length >= 30} onClick={() => questions([...draft.questions, { id: createDraftId(), title: '', type: 'single', required: true, options: ['', ''] }])}>+ Adicionar pergunta</button>
        <button type="button" className={ui.primary} disabled={saving || !configurationAvailable} onClick={configure}>{transitioning ? 'Salvando…' : 'Salvar e continuar →'}</button>
      </div>
      <div className={ui.card}>
        <p className={ui.label}>Revisão do analista sênior</p>
        <p className={ui.hint}>{aiAvailable ? 'A IA lê o objetivo e as perguntas, aponta problemas de formulação e lacunas em relação ao que você quer descobrir, e sugere uma redação melhor. O objetivo e as perguntas são enviados à IA.' : 'A revisão por IA ainda não está habilitada neste ambiente.'}</p>
        <div className={css.actions}>
          <button type="button" className={ui.primary} disabled={!aiAvailable || saving || reviewing || !draft.questions.length || !!issues.length} onClick={reviewWithAI}>{reviewing ? 'Revisando perguntas…' : 'Revisar com IA'}</button>
        </div>
        {reviewing && <AiProgress plan={REVIEW_PROGRESS} />}
      </div>
      {review && <aside className={css.alerts} aria-label="Resultado da revisão por IA">
        <h3>Revisão do analista sênior</h3>
        <p>{review.summary}</p>
        {review.issues.length > 0 ? <ul>{review.issues.map((issue, i) => {
          const position = issue.id ? draft.questions.findIndex(q => q.id === issue.id) : -1
          const label = issue.question === 0 ? 'Questionário' : position >= 0 ? 'Pergunta ' + (position + 1) : 'Pergunta removida'
          return <li key={i}>
            <strong>{label} · gravidade {issue.severity === 'media' ? 'média' : issue.severity}.</strong> {issue.problem} <em>{issue.suggestion}</em>
            {issue.rewrite && position >= 0 && <>{' '}<button type="button" className={css.outline} onClick={() => applyRewrite(issue)}>Usar esta redação</button><br /><span className={ui.hint}>“{issue.rewrite}”</span></>}
          </li>
        })}</ul> : <p>Nenhum problema encontrado nas perguntas.</p>}
        {review.gaps.length > 0 && <><h3>O que ainda não está coberto</h3><ul>{review.gaps.map((gap, i) => <li key={i}>{gap}</li>)}</ul></>}
        <p>Sugestões de IA; revise antes de decidir. Se você alterar muitas perguntas, peça uma nova revisão.</p>
      </aside>}
      {(issues.length > 0 || warnings.length > 0) && <aside className={css.alerts}><h3>Revisão automática por regras</h3><p>Orientações iniciais; não substituem uma revisão metodológica.</p><ul>{[...issues, ...warnings].map((warning, i) => <li key={i}>{warning}</li>)}</ul></aside>}
      <p className={ui.note}>As perguntas são salvas automaticamente. Ao continuar, você define o período e a meta da pesquisa.</p>
    </>}
    </fieldset>
    <dialog ref={preview} className={css.previewDialog} aria-labelledby="preview-title">
      <div className={css.previewHeader}><h2 id="preview-title">Pré-visualização</h2><button type="button" className={css.outline} onClick={() => preview.current?.close()}>Fechar</button></div>
      <QuestionnairePreview key={previewKey} name={draft.brief.name} questions={draft.questions} />
    </dialog>
    {confirmDialog}
  </div>
}
