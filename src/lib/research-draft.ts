export const DRAFT_KEY = 'dataclub-research-draft'
export const RESEARCH_TYPES = ['Satisfação', 'Mercado', 'Clientes', 'Produto', 'Evento', 'Marca', 'Colaboradores', 'Personalizada'] as const
export type ResearchDraft = { id: string; type: string; objective: string }
export const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

// getRandomValues also works on local-network HTTP origins where randomUUID is absent.
export function createDraftId(cryptoApi: Pick<Crypto, 'getRandomValues'> & Partial<Pick<Crypto, 'randomUUID'>> = globalThis.crypto): string {
  if (typeof cryptoApi?.randomUUID === 'function') return cryptoApi.randomUUID()
  if (typeof cryptoApi?.getRandomValues !== 'function') {
    throw new Error('Este navegador não permite preparar a pesquisa. Use um navegador atualizado e abra o site por localhost ou HTTPS.')
  }
  const bytes = cryptoApi.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6] & 0x0f) | 0x40
  bytes[8] = (bytes[8] & 0x3f) | 0x80
  const hex = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('')
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-')
}

// Sugestão de nome para a pesquisa, a partir do tipo e (se houver) da empresa. A pessoa escolhe se usa.
export function suggestResearchName(type: string, company = '', maxLength = 160): string {
  const base = type === 'Personalizada' ? 'Nova pesquisa' : 'Pesquisa de ' + type.toLocaleLowerCase('pt-BR')
  const name = company.trim() ? base + ' · ' + company.trim() : base
  return name.slice(0, maxLength)
}

export function saveLocalDraft(
  input: { type: string; objective: string },
  storage: Pick<Storage, 'getItem' | 'setItem'>,
  makeId: () => string = createDraftId,
): ResearchDraft {
  let previous: ResearchDraft | null = null
  const raw = storage.getItem(DRAFT_KEY)
  try { previous = parseDraft(JSON.parse(raw || 'null')) } catch { /* Replace malformed legacy data with the current form contents. */ }
  const objective = input.objective.trim()
  const sameDraft = previous?.type === input.type && previous.objective === objective
  const draft = parseDraft({ id: sameDraft && previous ? previous.id : makeId(), type: input.type, objective })
  if (!draft) throw new Error('Confira o tipo e o objetivo da pesquisa (até 2.000 caracteres).')
  storage.setItem(DRAFT_KEY, JSON.stringify(draft))
  return draft
}

export function draftSaveError(error: unknown): string {
  if (error instanceof Error && error.name === 'SecurityError') {
    return 'O navegador bloqueou o armazenamento deste site. Permita o armazenamento nas configurações e tente novamente. Seu texto continua no formulário.'
  }
  if (error instanceof Error && error.name === 'QuotaExceededError') {
    return 'O armazenamento do navegador está cheio. Libere espaço e tente novamente. Seu texto continua no formulário.'
  }
  return error instanceof Error ? error.message : 'Não foi possível preparar a pesquisa. Seu texto continua no formulário; tente novamente.'
}

export function parseDraft(value: unknown): ResearchDraft | null {
  if (!value || typeof value !== 'object') return null
  const draft = value as Record<string, unknown>
  if (typeof draft.id !== 'string' || !UUID_PATTERN.test(draft.id)) return null
  if (typeof draft.type !== 'string' || !RESEARCH_TYPES.some(type => type === draft.type)) return null
  if (typeof draft.objective !== 'string' || !draft.objective.trim() || draft.objective.trim().length > 2000) return null
  return { id: draft.id, type: draft.type, objective: draft.objective.trim() }
}
