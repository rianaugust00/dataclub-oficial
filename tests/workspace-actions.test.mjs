import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import ts from 'typescript'
import * as draft from '../src/lib/research-draft.ts'
import * as questionnaire from '../src/lib/questionnaire.ts'
import * as configuration from '../src/lib/research-configuration.ts'
import * as errors from '../src/lib/errors.ts'

const source = await readFile(new URL('../src/app/pesquisas/workspace-actions.ts', import.meta.url), 'utf8')
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText
function harness({ user = { id: 'owner' }, result = { data: { revisao: 4 }, error: null } } = {}) {
  const writes = [], filters = []
  const query = { eq: (...args) => { filters.push(args); return query }, in: (column, values) => { assert.equal(column, 'status'); assert.deepEqual(values, ['rascunho', 'questionario', 'configuracao']); return query }, select: () => query, maybeSingle: async () => result }
  const client = { auth: { getUser: async () => ({ data: { user } }) }, from: () => ({ update: value => { writes.push(value); return query } }) }
  const modules = {
    'next/cache': { revalidatePath: () => {} }, '@/lib/supabase/server': { createClient: async () => client },
    '@/lib/errors': errors, '@/lib/research-draft': draft, '@/lib/questionnaire': questionnaire, '@/lib/research-configuration': configuration,
  }
  const compiledModule = { exports: {} }
  new Function('require', 'module', 'exports', compiled)(name => {
    if (!(name in modules)) throw new Error('Unexpected import: ' + name)
    return modules[name]
  }, compiledModule, compiledModule.exports)
  return { save: compiledModule.exports.saveWorkspace, writes, filters }
}
const id = '00000000-0000-4000-8000-000000000001'
const workspace = {
  id, type: 'Satisfação', objective: 'Entender a experiência', revision: 3, step: 'configuracao',
  brief: { ...questionnaire.EMPTY_BRIEF, name: 'Pesquisa', audience: 'Clientes', target: 100 },
  questions: [{ id, title: 'Como foi sua experiência?', type: 'scale', required: true, options: [] }],
  configuration: { ...configuration.EMPTY_CONFIGURATION, endsAt: '2099-10-20T18:00' },
}

test('configuration save writes UTC dates with owner and revision filters', async () => {
  const h = harness()
  assert.deepEqual(await h.save(workspace, true), { revision: 4 })
  assert.equal(h.writes[0].fim_em, '2099-10-20T21:00:00.000Z')
  assert.equal(h.writes[0].inicio_em, null)
  assert.equal(h.writes[0].status, 'configuracao')
  assert.equal(h.writes[0].meta_respostas, 100)
  assert.equal(h.writes[0].inicio_modo, 'imediato', 'the database stores the start mode in Portuguese')
  assert.equal(h.writes[0].recompensa, 'nenhuma')
  assert.deepEqual(h.filters, [['id', id], ['usuario_id', 'owner'], ['revisao', 3]])
})

test('server rejects invalid transitions and incomplete completion before writing', async () => {
  const h = harness()
  for (const candidate of [
    { ...workspace, questions: [] },
    { ...workspace, brief: { ...workspace.brief, name: '' } },
    { ...workspace, configuration: { ...configuration.EMPTY_CONFIGURATION } },
    { ...workspace, configuration: { ...workspace.configuration, endsAt: '2000-10-01T12:00' } },
    { ...workspace, configuration: { ...workspace.configuration, reward: 'coupon' } },
    { ...workspace, step: 'ativa' },
  ]) assert.ok((await h.save(candidate, true)).error)
  assert.equal(h.writes.length, 0)
  assert.equal((await h.save({ ...workspace, configuration: configuration.EMPTY_CONFIGURATION })).revision, 4)
})

test('expired sessions and stale revisions cannot report a successful save', async () => {
  const expired = harness({ user: null })
  assert.ok((await expired.save(workspace)).error)
  assert.equal(expired.writes.length, 0)
  assert.equal((await harness({ result: { data: null, error: null } }).save(workspace)).conflict, true)
})

test('older database can keep saving questionnaire without new columns', async () => {
  const h = harness()
  assert.equal((await h.save({ ...workspace, step: 'questionario', configuration: undefined })).revision, 4)
  assert.equal('inicio_modo' in h.writes[0], false)
})

test('scheduled start is written with the Portuguese database value', async () => {
  const h = harness()
  const scheduled = { ...workspace, configuration: { ...workspace.configuration, startMode: 'scheduled', startsAt: '2099-10-01T09:00' } }
  assert.deepEqual(await h.save(scheduled, true), { revision: 4 })
  assert.equal(h.writes[0].inicio_modo, 'agendado')
  assert.equal(h.writes[0].inicio_em, '2099-10-01T12:00:00.000Z')
})
