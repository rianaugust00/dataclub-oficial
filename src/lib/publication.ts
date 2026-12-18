import type { Question } from './questionnaire'
import { dbErrorCode, type ErrorLike } from './errors'

export type Answers = Record<string, string | number | string[]>
export type ResearchResults = { total: number; questions: Record<string, { answered: number; counts: { label: string; count: number }[] }> }
export type PublicReward = { name: string; description: string; place: string; validUntil: string; rules: string; available: boolean }
export type PublicResearch = { name: string; state: 'active' | 'scheduled' | 'closed'; startsAt: string; endsAt: string; questions: Question[]; reward?: PublicReward }

export function collectionState(research: { publicada_em?: string | null; encerrada_em?: string | null; inicio_em?: string | null; fim_em?: string | null }, now = Date.now()) {
  if (!research.publicada_em) return 'draft'
  if (research.encerrada_em || (research.fim_em && Date.parse(research.fim_em) <= now)) return 'closed'
  if (research.inicio_em && Date.parse(research.inicio_em) > now) return 'scheduled'
  return 'active'
}
export const COLLECTION_LABELS = { draft: 'Em preparação', active: 'Em andamento', scheduled: 'Agendada', closed: 'Encerrada' }
export function formatResearchDate(value: string | null) {
  return value ? new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Sao_Paulo' }).format(new Date(value)) : 'Após a publicação'
}

// Data sem horário (AAAA-MM-DD), escrita sem passar por fuso.
export function formatDay(value: string) {
  return value ? value.split('-').reverse().join('/') : 'a definir'
}

export function answerIssues(questions: Question[], answers: Answers): string[] {
  const issues: string[] = []
  if (Object.keys(answers).some(id => !questions.some(q => q.id === id))) issues.push('Existem respostas para perguntas desconhecidas.')
  questions.forEach((q, i) => {
    const a = answers[q.id]
    const empty = a === undefined || a === '' || (Array.isArray(a) && !a.length)
    if (empty) { if (q.required) issues.push(`Responda à pergunta ${i + 1}.`); return }
    const valid = q.type === 'text' ? typeof a === 'string' && !!a.trim() && a.length <= 2000
      : q.type === 'scale' ? typeof a === 'number' && Number.isInteger(a) && a >= 1 && a <= 5
      : q.type === 'single' ? typeof a === 'string' && q.options.includes(a)
      : Array.isArray(a) && new Set(a).size === a.length && a.every(item => q.options.includes(item))
    if (!valid) issues.push(`Confira a resposta da pergunta ${i + 1}.`)
  })
  return issues
}

// Retorna null quando o erro não é uma regra conhecida: quem chama registra o erro e mostra a mensagem genérica.
export function publicationError(error: ErrorLike): string | null {
  switch (dbErrorCode(error)) {
    case 'stale_revision': return 'A pesquisa mudou desde a revisão. Atualize a página e confira novamente antes de publicar.'
    case 'invalid_publication': return 'Confira as perguntas, o público, o período e a recompensa. As datas precisam estar no futuro.'
    case 'published_locked': return 'Esta pesquisa já foi publicada e não pode ser editada.'
    case 'not_authorized': return 'Não foi possível acessar esta pesquisa. Entre novamente na sua conta.'
    default: return null
  }
}
