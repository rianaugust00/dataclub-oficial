import { encode } from 'uqr'
import type { Question, QuestionType } from './questionnaire'

// Tempo médio para responder cada tipo de pergunta, em segundos.
const SECONDS: Record<QuestionType, number> = { single: 15, multiple: 20, scale: 10, text: 45 }

export function estimatedMinutes(questions: Pick<Question, 'type'>[]): number {
  return Math.max(1, Math.ceil(questions.reduce((total, q) => total + SECONDS[q.type], 0) / 60))
}

// Sugestão de convite. O link fica de fora: é acrescentado no envio, para não ser apagado sem querer na edição.
export function defaultInvite({ questions, opensAt, reward }: { questions: Pick<Question, 'type'>[]; opensAt?: string; reward?: string }): string {
  const minutes = estimatedMinutes(questions)
  return [
    'Olá! 👋',
    'Queremos conhecer melhor a sua opinião.',
    '',
    `Criamos uma pesquisa rápida, de cerca de ${minutes} ${minutes === 1 ? 'minuto' : 'minutos'}.`,
    ...(reward ? [`Ao responder, você recebe: ${reward} (enquanto houver cupons).`] : []),
    ...(opensAt ? [`Ela abre em ${opensAt} (horário de Brasília).`] : []),
  ].join('\n')
}

export function inviteWithLink(message: string, url: string): string {
  const text = message.trim()
  return (text ? text + '\n\n' : '') + 'Participe aqui:\n' + url
}

export function whatsappUrl(message: string, url: string): string {
  return 'https://wa.me/?text=' + encodeURIComponent(inviteWithLink(message, url))
}

// Matriz do QR Code (true = módulo escuro), já com a margem branca que os leitores exigem.
export function qrMatrix(text: string): boolean[][] {
  return encode(text, { ecc: 'M', border: 4 }).data
}

export function qrPath(matrix: boolean[][]): string {
  return matrix.flatMap((row, y) => row.map((dark, x) => dark ? `M${x} ${y}h1v1h-1z` : '')).join('')
}

export function isLocalAddress(hostname: string): boolean {
  return /^(localhost|127\.|0\.0\.0\.0|\[::1\]|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(hostname)
}
