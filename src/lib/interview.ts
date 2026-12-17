// Entrevista feita antes de criar o questionário. Sem dependências de servidor: a tela e as rotas usam os mesmos limites.

export const INTERVIEW_LIMITS = { questions: 5, question: 300, answer: 600, suggestions: 4, suggestion: 100 } as const

export type InterviewQuestion = { question: string; reason: string; suggestions: string[] }
export type InterviewAnswer = { question: string; answer: string }

// Valida o que chega do navegador. Perguntas sem resposta (puladas) são descartadas; formato errado devolve null.
export function parseInterview(input: unknown): InterviewAnswer[] | null {
  if (!Array.isArray(input) || input.length > INTERVIEW_LIMITS.questions) return null
  const result: InterviewAnswer[] = []
  for (const item of input) {
    if (!item || typeof item !== 'object') return null
    const { question, answer } = item as Record<string, unknown>
    if (typeof question !== 'string' || !question.trim() || question.length > INTERVIEW_LIMITS.question) return null
    if (typeof answer !== 'string' || answer.length > INTERVIEW_LIMITS.answer) return null
    if (answer.trim()) result.push({ question: question.trim(), answer: answer.trim() })
  }
  return result
}
