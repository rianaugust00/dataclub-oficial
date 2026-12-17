export type ResearchConfiguration = {
  startMode: 'immediate' | 'scheduled'
  startsAt: string
  endsAt: string
  reward: 'none'
}

// O banco guarda estes valores em português; a interface mantém o vocabulário interno.
export const startModeToDb = (mode: ResearchConfiguration['startMode']) => (mode === 'scheduled' ? 'agendado' : 'imediato')
export const startModeFromDb = (value: unknown): ResearchConfiguration['startMode'] => (value === 'agendado' ? 'scheduled' : 'immediate')
export const REWARD_DB = 'nenhuma'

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
  if (!['immediate', 'scheduled'].includes(String(item.startMode)) || item.reward !== 'none') return null
  for (const key of ['startsAt', 'endsAt']) {
    if (typeof item[key] !== 'string' || (item[key] !== '' && !configurationInstant(item[key] as string))) return null
  }
  if (item.startMode === 'immediate' && item.startsAt !== '') return null
  return { startMode: item.startMode as ResearchConfiguration['startMode'], startsAt: item.startsAt as string, endsAt: item.endsAt as string, reward: 'none' }
}

export function configurationIssues(config: ResearchConfiguration, now = Date.now()): string[] {
  const issues: string[] = []
  const start = configurationInstant(config.startsAt)
  const end = configurationInstant(config.endsAt)
  if (config.startMode === 'scheduled') {
    if (!start) issues.push('Informe a data e o horário de início.')
    else if (Date.parse(start) <= now) issues.push('Escolha um início no futuro.')
  }
  if (!end) issues.push('Informe a data e o horário de encerramento.')
  else {
    if (Date.parse(end) <= now) issues.push('Escolha um encerramento no futuro.')
    if (start && Date.parse(end) <= Date.parse(start)) issues.push('O encerramento deve ser posterior ao início.')
  }
  return issues
}
