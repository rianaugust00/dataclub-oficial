import test from 'node:test'
import assert from 'node:assert/strict'
import { safeAuthNext } from '../src/lib/auth-navigation.ts'
import { parseDraft, RESEARCH_TYPES, createDraftId, saveLocalDraft, draftSaveError, suggestResearchName, DRAFT_KEY } from '../src/lib/research-draft.ts'

const draft = {
  id: '7b45ae9e-5eac-42f1-8611-c5c47e3f6eaa',
  type: 'Satisfação',
  objective: '  Entender a experiência dos clientes.  ',
}

test('auth redirects reject external URLs, encoded paths and arrays', () => {
  for (const value of ['https://example.com', '//example.com', '/\\example.com', '%2F%2Fexample.com', ['/pesquisas/continuar'], null, undefined, '/auth/callback']) {
    assert.equal(safeAuthNext(value), '/pesquisas')
  }
  assert.equal(safeAuthNext('/pesquisas/continuar'), '/pesquisas/continuar')
  assert.equal(safeAuthNext('/pesquisas/nova'), '/pesquisas/nova')
  assert.equal(safeAuthNext('/pesquisas/conta'), '/pesquisas/conta')
})

test('draft validation preserves ID for safe retries and normalizes the objective', () => {
  assert.deepEqual(parseDraft(draft), { ...draft, objective: draft.objective.trim() })
  for (const type of RESEARCH_TYPES) assert.equal(parseDraft({ ...draft, type })?.type, type)
})

test('draft validation rejects malformed IDs, unsupported types and empty or oversized objectives', () => {
  for (const value of [
    null, [], 'text', {}, { ...draft, id: '../other' },
    { ...draft, type: 'Admin' }, { ...draft, objective: '   ' },
    { ...draft, objective: 'a'.repeat(2001) }, { ...draft, objective: 123 },
  ]) assert.equal(parseDraft(value), null)
})

test('draft input cannot supply the database owner or status', () => {
  const parsed = parseDraft({ ...draft, usuario_id: 'someone-else', status: 'publicado' })
  assert.deepEqual(Object.keys(parsed).sort(), ['id', 'objective', 'type'])
})

test('local-network HTTP can save without crypto.randomUUID', () => {
  const cryptoApi = { getRandomValues: array => globalThis.crypto.getRandomValues(array) }
  const storage = new Map()
  const local = { getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value) }
  const saved = saveLocalDraft(draft, local, () => createDraftId(cryptoApi))
  assert.match(saved.id, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
  assert.deepEqual(parseDraft(JSON.parse(storage.get(DRAFT_KEY))), saved)
  assert.equal(saveLocalDraft(draft, local, () => { throw new Error('Must reuse ID') }).id, saved.id)
})

test('malformed and legacy drafts do not prevent saving current form contents', () => {
  for (const old of ['{broken', JSON.stringify({ type: draft.type, objective: 'old draft without ID' })]) {
    let raw = old
    const local = { getItem: () => raw, setItem: (_key, value) => { raw = value } }
    saveLocalDraft(draft, local, () => draft.id)
    assert.deepEqual(JSON.parse(raw), { ...draft, objective: draft.objective.trim() })
  }
})

test('storage failures propagate with actionable messages', () => {
  for (const name of ['SecurityError', 'QuotaExceededError']) {
    const error = new DOMException('blocked', name)
    assert.throws(() => saveLocalDraft(draft, { getItem: () => null, setItem: () => { throw error } }, () => draft.id), value => value === error)
    assert.match(draftSaveError(error), /Seu texto continua no formulário/)
  }
})

test('suggested research names use the type and the company, within the name limit', () => {
  assert.equal(suggestResearchName('Satisfação'), 'Pesquisa de satisfação')
  assert.equal(suggestResearchName('Mercado', '  Café Aurora '), 'Pesquisa de mercado · Café Aurora')
  assert.equal(suggestResearchName('Personalizada'), 'Nova pesquisa')
  assert.equal(suggestResearchName('Marca', 'x'.repeat(500)).length, 160)
})
