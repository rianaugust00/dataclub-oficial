import type { ResearchConfiguration } from './research-configuration'

export const QUESTION_TYPES = ['single', 'multiple', 'scale', 'text'] as const
export type QuestionType = typeof QUESTION_TYPES[number]
export type Question = { id: string; title: string; type: QuestionType; required: boolean; options: string[] }
export type Brief = {
  name: string; company: string; audience: string; region: string
  target: number | null; context: string; decisions: string
}
export type Workspace = {
  id: string; type: string; objective: string; brief: Brief; questions: Question[]
  step: 'rascunho' | 'questionario' | 'configuracao'; revision: number
  configuration: ResearchConfiguration
}
export const TYPE_LABELS: Record<QuestionType, string> = {
  single: 'Escolha única', multiple: 'Múltipla escolha', scale: 'Escala de 1 a 5', text: 'Resposta aberta',
}
export const EMPTY_BRIEF: Brief = { name: '', company: '', audience: '', region: '', target: null, context: '', decisions: '' }
export const BRIEF_LIMITS = { name: 160, company: 160, audience: 500, region: 160, context: 2000, decisions: 1000 } as const
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

export function parseQuestions(input: unknown): Question[] | null {
  if (!Array.isArray(input) || input.length > 30) return null
  const result: Question[] = []
  for (const item of input) {
    if (!item || typeof item !== 'object' || typeof item.id !== 'string' || !uuid.test(item.id)) return null
    if (result.some(q => q.id === item.id) || typeof item.title !== 'string' || item.title.length > 500) return null
    if (!QUESTION_TYPES.includes(item.type) || typeof item.required !== 'boolean') return null
    if (!Array.isArray(item.options) || item.options.length > 10 || item.options.some((o: unknown) => typeof o !== 'string' || o.length > 200)) return null
    if ((item.type === 'text' || item.type === 'scale') && item.options.length !== 0) return null
    result.push({ id: item.id, title: item.title, type: item.type, required: item.required, options: [...item.options] })
  }
  return result
}

export function parseBrief(input: unknown): Brief | null {
  if (!input || typeof input !== 'object') return null
  const item = input as Record<string, unknown>
  for (const [key, max] of Object.entries(BRIEF_LIMITS)) {
    if (typeof item[key] !== 'string' || (item[key] as string).length > max) return null
  }
  if (item.target !== null && (typeof item.target !== 'number' || !Number.isInteger(item.target) || item.target < 1 || item.target > 1000000)) return null
  return { name: item.name as string, company: item.company as string, audience: item.audience as string,
    region: item.region as string, target: item.target as number | null, context: item.context as string, decisions: item.decisions as string }
}

export function briefIssues(brief: Brief, objective: string): string[] {
  return [
    !brief.name.trim() && 'Dê um nome à pesquisa.',
    !objective.trim() && 'Descreva o que você deseja descobrir.',
    !brief.audience.trim() && 'Informe quem deve responder à pesquisa.',
  ].filter((value): value is string => Boolean(value))
}

export function questionnaireErrors(questions: Question[]): string[] {
  const errors: string[] = []
  if (!questions.length) errors.push('Adicione pelo menos uma pergunta.')
  questions.forEach((q, i) => {
    if (!q.title.trim()) errors.push('Pergunta ' + (i + 1) + ': escreva o enunciado.')
    if (q.type === 'single' || q.type === 'multiple') {
      if (q.options.length < 2 || q.options.some(o => !o.trim())) errors.push('Pergunta ' + (i + 1) + ': preencha pelo menos duas alternativas.')
      if (new Set(q.options.map(o => o.trim().toLocaleLowerCase('pt-BR'))).size !== q.options.length) errors.push('Pergunta ' + (i + 1) + ': existem alternativas repetidas.')
    }
  })
  return errors
}

// Transparent rules, not an AI review or methodological certification.
export function reviewQuestionnaire(questions: Question[]): string[] {
  const warnings: string[] = []
  if (questions.length > 15) warnings.push('O questionário tem mais de 15 perguntas. Avalie reduzir o tempo de resposta.')
  if (questions.filter(q => q.type === 'text').length > Math.max(2, questions.length / 3)) warnings.push('Há muitas perguntas abertas. Considere alternativas para facilitar as respostas.')
  const titles = new Set<string>()
  questions.forEach((q, i) => {
    const title = q.title.trim().toLocaleLowerCase('pt-BR')
    if (title && titles.has(title)) warnings.push('Pergunta ' + (i + 1) + ': enunciado repetido.')
    titles.add(title)
    if (q.title.length > 180) warnings.push('Pergunta ' + (i + 1) + ': enunciado longo; considere simplificar.')
    if (/(você não acha|voce nao acha|concorda que|acha.*excelente|melhor de todos)/i.test(q.title)) warnings.push('Pergunta ' + (i + 1) + ': a formulação pode induzir uma resposta. Use linguagem neutra.')
  })
  return warnings
}

export function moveQuestion(questions: Question[], index: number, offset: number): Question[] {
  const target = index + offset
  if (index < 0 || index >= questions.length || target < 0 || target >= questions.length) return questions
  const result = [...questions]
  ;[result[index], result[target]] = [result[target], result[index]]
  return result
}

export function starterQuestions(makeId: () => string): Question[] {
  return [
    { id: makeId(), title: 'Com que frequência você utiliza nosso produto ou serviço?', type: 'single', required: true, options: ['Toda semana', 'Algumas vezes por mês', 'Uma vez por mês', 'Raramente', 'Ainda não utilizei'] },
    { id: makeId(), title: 'Como você avalia sua experiência geral? (1 = muito ruim; 5 = muito boa)', type: 'scale', required: true, options: [] },
    { id: makeId(), title: 'Quais fatores mais influenciam sua escolha?', type: 'multiple', required: true, options: ['Preço', 'Qualidade', 'Atendimento', 'Conveniência', 'Outro'] },
    { id: makeId(), title: 'O que poderíamos melhorar?', type: 'text', required: false, options: [] },
  ]
}
