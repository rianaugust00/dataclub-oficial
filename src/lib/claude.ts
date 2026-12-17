import Anthropic from '@anthropic-ai/sdk'

// Único ponto do app que conhece o SDK da Anthropic. Os módulos de IA (questionário, revisão, análise)
// chamam apenas callClaudeJson e validam o resultado com seus próprios parsers.

export const DEFAULT_MODEL = 'claude-opus-5-5'
export type Effort = 'low' | 'medium' | 'high' | 'xhigh' | 'max'

export const claudeConfigured = () => Boolean(process.env.ANTHROPIC_API_KEY)
export const questionnaireModel = () => process.env.ANTHROPIC_MODEL || DEFAULT_MODEL
export const analysisModel = () => process.env.ANTHROPIC_ANALYSIS_MODEL || questionnaireModel()

// Structured outputs não aceitam estas restrições; elas continuam sendo conferidas pelos parsers no servidor.
const UNSUPPORTED = new Set(['minLength', 'maxLength', 'minItems', 'maxItems', 'minimum', 'maximum', 'multipleOf'])
export function toClaudeSchema(schema: unknown): unknown {
  if (Array.isArray(schema)) return schema.map(toClaudeSchema)
  if (!schema || typeof schema !== 'object') return schema
  return Object.fromEntries(Object.entries(schema).filter(([key]) => !UNSUPPORTED.has(key)).map(([key, value]) => [key, toClaudeSchema(value)]))
}

let client: Anthropic | undefined
// Sem retentativas automáticas: cada chamada consome uma das 10 tentativas por hora do usuário
// e as rotas têm limite de duração (maxDuration). O usuário pode tentar de novo pela interface.
const getClient = () => (client ??= new Anthropic({ maxRetries: 0 }))

export type ClaudeUsageCallback = (usage: { input: number; output: number }) => void

export type ClaudeJsonRequest = {
  model: string
  system: string
  input: unknown
  schema: unknown
  maxTokens: number
  effort: Effort
  timeoutMs: number
  // Chamado com os tokens consumidos, inclusive quando a resposta é recusada ou incompleta (o custo existe mesmo assim).
  onUsage?: ClaudeUsageCallback
}

// Erros lançados: rate_limit | provider_error | refusal | incomplete_output | invalid_output.
export async function callClaudeJson(request: ClaudeJsonRequest): Promise<unknown> {
  let message
  try {
    message = await getClient().beta.messages.stream({
      model: request.model,
      max_tokens: request.maxTokens,
      system: request.system,
      messages: [{ role: 'user', content: JSON.stringify(request.input) }],
      output_config: { effort: request.effort, format: { type: 'json_schema', schema: toClaudeSchema(request.schema) as Record<string, unknown> } },
      // Se os classificadores de segurança recusarem, a API refaz o pedido no modelo de reserva padrão.
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
    }, { timeout: request.timeoutMs }).finalMessage()
  } catch (error) {
    throw new Error(error instanceof Anthropic.RateLimitError ? 'rate_limit' : 'provider_error')
  }
  request.onUsage?.({ input: message.usage.input_tokens, output: message.usage.output_tokens })
  if (message.stop_reason === 'refusal') throw new Error('refusal')
  if (message.stop_reason !== 'end_turn') throw new Error('incomplete_output')
  const text = message.content.flatMap(block => (block.type === 'text' ? [block.text] : [])).join('')
  try { return JSON.parse(text) } catch { throw new Error('invalid_output') }
}
