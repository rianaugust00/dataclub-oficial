import test from 'node:test'
import assert from 'node:assert/strict'
import { configurationFieldIssues, configurationInstant, configurationIssues, defaultEndsAt, EMPTY_CONFIGURATION, parseConfiguration, toConfigurationTime } from '../src/lib/research-configuration.ts'

test('configuration dates round-trip in UTC-03 independently of browser timezone', () => {
  assert.equal(configurationInstant('2026-10-10T23:30'), '2026-10-11T02:30:00.000Z')
  assert.equal(toConfigurationTime('2026-10-11T02:30:00+00:00'), '2026-10-10T23:30')
  assert.equal(configurationInstant(''), null)
  for (const value of ['2026-02-30T10:00', '2026-10-01T25:00', '2026-10-01', 'not a date', '2026-10-01T10:00Z']) assert.equal(configurationInstant(value), null)
})

test('partial configuration can be saved while unsupported rewards and modes are rejected', () => {
  assert.deepEqual(parseConfiguration(EMPTY_CONFIGURATION), EMPTY_CONFIGURATION)
  assert.equal(parseConfiguration({ ...EMPTY_CONFIGURATION, reward: 'coupon' }), null)
  assert.equal(parseConfiguration({ ...EMPTY_CONFIGURATION, startMode: 'active' }), null)
  assert.equal(parseConfiguration({ ...EMPTY_CONFIGURATION, startsAt: '2026-10-10T10:00' }), null)
  assert.equal(parseConfiguration({ ...EMPTY_CONFIGURATION, endsAt: null }), null)
})

test('finishing configuration requires a future closing date and valid scheduled period', () => {
  const now = Date.parse('2026-10-01T12:00:00Z')
  assert.equal(configurationIssues(EMPTY_CONFIGURATION, now).length, 1)
  assert.deepEqual(configurationIssues({ ...EMPTY_CONFIGURATION, endsAt: '2026-10-10T18:00' }, now), [])
  const scheduled = { ...EMPTY_CONFIGURATION, startMode: 'scheduled', startsAt: '2026-10-05T08:00', endsAt: '2026-10-10T18:00' }
  assert.deepEqual(configurationIssues(scheduled, now), [])
  assert.ok(configurationIssues({ ...scheduled, startsAt: '' }, now).length)
  assert.ok(configurationIssues({ ...scheduled, startsAt: '2026-09-30T12:00' }, now).length)
  assert.ok(configurationIssues({ ...scheduled, endsAt: scheduled.startsAt }, now).length)
  assert.ok(configurationIssues({ ...scheduled, endsAt: '2026-10-04T18:00' }, now).length)
  assert.ok(configurationIssues({ ...EMPTY_CONFIGURATION, endsAt: '2026-10-01T09:00' }, now).length)
})

test('a closing date is suggested 14 days ahead at 18:00 Brasília time', () => {
  // 2026-10-01 12:00 UTC = 09:00 em Brasília; 14 dias depois é 15/10.
  assert.equal(defaultEndsAt(Date.parse('2026-10-01T12:00:00Z')), '2026-10-15T18:00')
  // 02:00 UTC de 02/10 ainda é 23:00 de 01/10 em Brasília, então o prazo conta a partir do dia local.
  assert.equal(defaultEndsAt(Date.parse('2026-10-02T02:00:00Z')), '2026-10-15T18:00')
  const now = Date.parse('2026-10-01T12:00:00Z')
  assert.deepEqual(configurationIssues({ ...EMPTY_CONFIGURATION, endsAt: defaultEndsAt(now) }, now), [])
})

test('field issues return one message per field and match the full list', () => {
  const now = Date.parse('2026-10-01T12:00:00Z')
  assert.deepEqual(configurationFieldIssues(EMPTY_CONFIGURATION, now), { endsAt: 'Informe a data e o horário de encerramento.' })
  const scheduled = { ...EMPTY_CONFIGURATION, startMode: 'scheduled', startsAt: '2026-10-20T08:00', endsAt: '2026-10-10T18:00' }
  assert.deepEqual(configurationFieldIssues(scheduled, now), { endsAt: 'O encerramento deve ser posterior ao início.' })
  assert.deepEqual(configurationFieldIssues({ ...scheduled, startsAt: '' }, now), { startsAt: 'Informe a data e o horário de início.' })
  assert.deepEqual(configurationFieldIssues({ ...EMPTY_CONFIGURATION, endsAt: '2026-10-10T18:00' }, now), {})
  for (const config of [EMPTY_CONFIGURATION, scheduled, { ...scheduled, endsAt: '2026-09-01T18:00' }]) {
    const fields = configurationFieldIssues(config, now)
    for (const message of Object.values(fields)) assert.ok(configurationIssues(config, now).includes(message))
    assert.equal(Object.keys(fields).length === 0, configurationIssues(config, now).length === 0)
  }
})
