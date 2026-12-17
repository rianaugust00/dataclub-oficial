export type ResearchConfiguration = {
  startMode: 'immediate' | 'scheduled'
  startsAt: string
  endsAt: string
  reward: RewardType
  // Presente só quando há recompensa.
  rewardDetails?: RewardDetails
}

export type RewardType = 'none' | 'cupom' | 'voucher' | 'desconto' | 'codigo'
export type RewardDetails = { name: string; description: string; place: string; validUntil: string; quantity: number | null; rules: string }
export const REWARD_LABELS: Record<RewardType, string> = { none: 'Sem recompensa', cupom: 'Cupom', voucher: 'Voucher', desconto: 'Desconto', codigo: 'Código promocional' }
export const EMPTY_REWARD: RewardDetails = { name: '', description: '', place: '', validUntil: '', quantity: null, rules: '' }
export const REWARD_LIMITS = { name: 120, description: 500, place: 160, rules: 1000, quantity: 10000 }

const isDate = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value) && !!configurationInstant(value + 'T12:00')

function parseRewardDetails(input: unknown): RewardDetails | null {
  const item = (input ?? {}) as Record<string, unknown>
  const texts = {} as Record<'name' | 'description' | 'place' | 'rules', string>
  for (const key of ['name', 'description', 'place', 'rules'] as const) {
    const value = item[key] ?? ''
    if (typeof value !== 'string' || value.length > REWARD_LIMITS[key]) return null
    texts[key] = value
  }
  const validUntil = item.validUntil ?? ''
  const quantity = item.quantity ?? null
  if (typeof validUntil !== 'string' || (validUntil !== '' && !isDate(validUntil))) return null
  if (quantity !== null && !(Number.isInteger(quantity) && (quantity as number) >= 1 && (quantity as number) <= REWARD_LIMITS.quantity)) return null
  return { name: texts.name, description: texts.description, place: texts.place, validUntil, quantity: quantity as number | null, rules: texts.rules }
}

// Linha do banco → configuração da interface. Funciona também sem a migração de recompensas (tudo vira "sem recompensa").
export function rewardFromRow(row: Record<string, unknown>): Pick<ResearchConfiguration, 'reward' | 'rewardDetails'> {
  const reward = row.recompensa as RewardType
  if (!(reward in REWARD_LABELS) || reward === 'none') return { reward: 'none' }
  return { reward, rewardDetails: {
    name: String(row.recompensa_nome ?? ''), description: String(row.recompensa_descricao ?? ''), place: String(row.recompensa_local ?? ''),
    validUntil: String(row.recompensa_validade ?? ''), quantity: (row.recompensa_quantidade as number | null) ?? null, rules: String(row.recompensa_regras ?? ''),
  } }
}

// Sem recompensa, grava apenas a coluna que já existia antes da migração de recompensas.
export function rewardToRow(config: ResearchConfiguration) {
  if (config.reward === 'none') return { recompensa: 'nenhuma' }
  const details = config.rewardDetails ?? EMPTY_REWARD
  return {
    recompensa: config.reward, recompensa_nome: details.name, recompensa_descricao: details.description, recompensa_local: details.place,
    recompensa_validade: details.validUntil || null, recompensa_quantidade: details.quantity, recompensa_regras: details.rules,
  }
}

// O banco guarda estes valores em português; a interface mantém o vocabulário interno.
export const startModeToDb = (mode: ResearchConfiguration['startMode']) => (mode === 'scheduled' ? 'agendado' : 'imediato')
export const startModeFromDb = (value: unknown): ResearchConfiguration['startMode'] => (value === 'agendado' ? 'scheduled' : 'immediate')

export const EMPTY_CONFIGURATION: ResearchConfiguration = { startMode: 'immediate', startsAt: '', endsAt: '', reward: 'none' }
// The editor explicitly uses UTC-03:00, independent of the browser's timezone.
export function toConfigurationTime(instant: string | null): string {
  if (!instant) return ''
  const date = new Date(instant)
  if (!Number.isFinite(date.getTime())) return ''
  return new Date(date.getTime() - 3 * 3600000).toISOString().slice(0, 16)
}

export function configurationInstant(value: string): string | null {
  if (!value) return null
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null
  const date = new Date(value + ':00-03:00')
  if (!Number.isFinite(date.getTime()) || toConfigurationTime(date.toISOString()) !== value) return null
  return date.toISOString()
}

export function parseConfiguration(input: unknown): ResearchConfiguration | null {
  if (!input || typeof input !== 'object') return null
  const item = input as Record<string, unknown>
  if (!['immediate', 'scheduled'].includes(String(item.startMode)) || typeof item.reward !== 'string' || !(item.reward in REWARD_LABELS)) return null
  for (const key of ['startsAt', 'endsAt']) {
    if (typeof item[key] !== 'string' || (item[key] !== '' && !configurationInstant(item[key] as string))) return null
  }
  if (item.startMode === 'immediate' && item.startsAt !== '') return null
  const base = { startMode: item.startMode as ResearchConfiguration['startMode'], startsAt: item.startsAt as string, endsAt: item.endsAt as string }
  const reward = item.reward as RewardType
  if (reward === 'none') return { ...base, reward }
  const rewardDetails = parseRewardDetails(item.rewardDetails)
  return rewardDetails ? { ...base, reward, rewardDetails } : null
}

// Prazo sugerido para a coleta quando a pessoa ainda não escolheu um encerramento.
export const DEFAULT_COLLECTION_DAYS = 14

// Sugestão de encerramento: DEFAULT_COLLECTION_DAYS dias a partir de agora, às 18:00 (horário de Brasília).
export function defaultEndsAt(now = Date.now()): string {
  const day = toConfigurationTime(new Date(now + DEFAULT_COLLECTION_DAYS * 86400000).toISOString()).slice(0, 10)
  return day + 'T18:00'
}

export type ConfigurationFieldIssues = { startsAt?: string; endsAt?: string; rewardName?: string; rewardPlace?: string; rewardValidUntil?: string; rewardQuantity?: string }

function rewardIssues(config: ResearchConfiguration): Omit<ConfigurationFieldIssues, 'startsAt' | 'endsAt'> {
  if (config.reward === 'none') return {}
  const { name, place, validUntil, quantity } = config.rewardDetails ?? EMPTY_REWARD
  return {
    ...(!name.trim() ? { rewardName: 'Dê um nome à recompensa.' } : {}),
    ...(!place.trim() ? { rewardPlace: 'Informe onde a recompensa pode ser usada.' } : {}),
    ...(!validUntil ? { rewardValidUntil: 'Informe até quando a recompensa vale.' }
      : config.endsAt && validUntil < config.endsAt.slice(0, 10) ? { rewardValidUntil: 'A validade não pode terminar antes do fim da coleta.' } : {}),
    ...(quantity === null ? { rewardQuantity: 'Informe quantos cupons estarão disponíveis.' } : {}),
  }
}

function fieldIssueLists(config: ResearchConfiguration, now: number): { startsAt: string[]; endsAt: string[] } {
  const startsAt: string[] = []
  const endsAt: string[] = []
  const start = configurationInstant(config.startsAt)
  const end = configurationInstant(config.endsAt)
  if (config.startMode === 'scheduled') {
    if (!start) startsAt.push('Informe a data e o horário de início.')
    else if (Date.parse(start) <= now) startsAt.push('Escolha um início no futuro.')
  }
  if (!end) endsAt.push('Informe a data e o horário de encerramento.')
  else {
    if (Date.parse(end) <= now) endsAt.push('Escolha um encerramento no futuro.')
    if (start && Date.parse(end) <= Date.parse(start)) endsAt.push('O encerramento deve ser posterior ao início.')
  }
  return { startsAt, endsAt }
}

// Uma mensagem por campo, para mostrar junto do campo com problema.
export function configurationFieldIssues(config: ResearchConfiguration, now = Date.now()): ConfigurationFieldIssues {
  const { startsAt, endsAt } = fieldIssueLists(config, now)
  return { ...(startsAt[0] ? { startsAt: startsAt[0] } : {}), ...(endsAt[0] ? { endsAt: endsAt[0] } : {}), ...rewardIssues(config) }
}

export function configurationIssues(config: ResearchConfiguration, now = Date.now()): string[] {
  const { startsAt, endsAt } = fieldIssueLists(config, now)
  return [...startsAt, ...endsAt, ...Object.values(rewardIssues(config))]
}
