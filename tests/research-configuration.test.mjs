import test from 'node:test'
import assert from 'node:assert/strict'
import { configurationInstant, configurationIssues, EMPTY_CONFIGURATION, parseConfiguration, toConfigurationTime } from '../src/lib/research-configuration.ts'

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
