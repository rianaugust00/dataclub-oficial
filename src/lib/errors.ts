// Tratamento de erros em um só lugar.
//
// As funções do banco sinalizam regras de negócio com `raise exception '<código>'` (ex.: published_locked).
// O app compara o código inteiro, nunca um trecho da mensagem: um erro de rede com "unavailable" no texto
// não pode virar "pesquisa encerrada".

export type ErrorLike = { code?: string | null; message?: string | null } | null | undefined

// Mensagens antigas que não seguem o formato snake_case.
const LEGACY_CODES: Record<string, string> = {
  'Generation limit reached': 'generation_limit',
  'Not authorized': 'not_authorized',
}

export function dbErrorCode(error: ErrorLike): string | null {
  const message = typeof error?.message === 'string' ? error.message.trim() : ''
  if (!message) return null
  if (message in LEGACY_CODES) return LEGACY_CODES[message]
  return /^[a-z][a-z_]{1,63}$/.test(message) ? message : null
}

// Função ou tabela ausente: o banco está atrás do código (migração não aplicada).
export function isMissingDbObject(error: ErrorLike): boolean {
  return ['PGRST202', 'PGRST205', '42883', '42P01', '42703'].includes(error?.code ?? '')
}

export const GENERIC_ERROR = 'Não foi possível concluir agora. Tente novamente em instantes.'
export const UNAVAILABLE_ERROR = 'Esta função está temporariamente indisponível. Tente novamente mais tarde.'

type LogValue = string | number | boolean | null | undefined

// Log de erro no servidor. Registra só a identificação técnica (nome, código, mensagem curta) e o contexto
// passado explicitamente: nunca o corpo da requisição, respostas, textos da pesquisa, e-mails ou tokens.
export function logServerError(scope: string, error: unknown, context: Record<string, LogValue> = {}) {
  const entry = { level: 'error', scope, at: new Date().toISOString(), ...describeError(error), ...context }
  console.error(JSON.stringify(entry))
}

const MAX_MESSAGE = 300

function describeError(error: unknown): Record<string, LogValue> {
  if (error && typeof error === 'object') {
    const e = error as { name?: unknown; code?: unknown; status?: unknown; message?: unknown }
    return {
      name: typeof e.name === 'string' ? e.name : undefined,
      code: typeof e.code === 'string' && e.code ? e.code : undefined,
      status: typeof e.status === 'number' ? e.status : undefined,
      message: typeof e.message === 'string' ? e.message.slice(0, MAX_MESSAGE) : undefined,
    }
  }
  return { message: error === undefined ? undefined : String(error).slice(0, MAX_MESSAGE) }
}
