import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import ts from 'typescript'
import * as draft from '../src/lib/research-draft.ts'
import * as origin from '../src/lib/request-origin.ts'
import * as questions from '../src/lib/questionnaire.ts'
import * as interview from '../src/lib/interview.ts'
import * as errors from '../src/lib/errors.ts'

const require = createRequire(import.meta.url), next = require('next/server')
const read = path => readFile(new URL(path, import.meta.url), 'utf8')
const moduleUrl = async (path, replacements) => {
  let code = ts.transpileModule(await read(path), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText
  for (const [from, to] of Object.entries(replacements)) code = code.replaceAll("'" + from + "'", JSON.stringify(new URL(to, import.meta.url).href))
  return import('data:text/javascript;base64,' + Buffer.from(code).toString('base64'))
}
const replacements = { './questionnaire': '../src/lib/questionnaire.ts', './interview': '../src/lib/interview.ts', './claude': './helpers/claude-stub.mjs', './analysts': '../src/lib/analysts.ts' }
const { generateInterview, parseInterviewQuestions } = await moduleUrl('../src/lib/interview-ai.ts', replacements)
const { generateQuestionnaire } = await moduleUrl('../src/lib/questionnaire-ai.ts', replacements)

const brief = { name: 'Teste', company: '', audience: 'Clientes', region: '', target: null, context: '', decisions: '' }
const item = { question: 'O que motivou a pesquisa?', reason: 'Define o foco.', suggestions: ['Fila', 'Preço'] }
const eight = Array.from({ length: 8 }, (_, i) => ({ title: 'Pergunta ' + (i + 1), type: 'single', required: true, options: ['Sim', 'Não'] }))

test('interview answers from the browser are validated and skipped questions dropped', () => {
  assert.deepEqual(interview.parseInterview([{ question: ' Qual? ', answer: ' Fila ' }, { question: 'Outra?', answer: '  ' }]), [{ question: 'Qual?', answer: 'Fila' }])
  assert.equal(interview.parseInterview('texto'), null)
  assert.equal(interview.parseInterview([{ question: '', answer: 'x' }]), null)
  assert.equal(interview.parseInterview([{ question: 'Qual?', answer: 'x'.repeat(601) }]), null)
  assert.equal(interview.parseInterview(Array(6).fill({ question: 'Qual?', answer: 'x' })), null)
})

test('interview output is trimmed to the limits and malformed output is rejected', () => {
  const parsed = parseInterviewQuestions({ questions: Array(7).fill({ ...item, suggestions: ['a', '', 'b', 'c', 'd', 'e'] }) })
  assert.equal(parsed.length, 5)
  assert.deepEqual(parsed[0].suggestions, ['a', 'b', 'c', 'd'])
  assert.throws(() => parseInterviewQuestions({ questions: [] }), /invalid_output/)
  assert.throws(() => parseInterviewQuestions({ questions: [{ ...item, question: ' ' }] }), /invalid_output/)
})

test('the interview uses the analyst of the type and its answers reach the generator', async () => {
  const calls = []
  globalThis.__claudeCall = async request => { calls.push(request); return request.schema.properties.questions.minItems ? { questions: eight } : { questions: [item] } }
  assert.equal((await generateInterview(brief, 'Marca', 'Conhecer a marca')).length, 1)
  assert.match(calls[0].system, /percepção e posicionamento de marca/)
  await generateQuestionnaire(brief, 'Marca', 'Conhecer a marca', undefined, [{ question: 'Qual?', answer: 'Fila' }])
  assert.deepEqual(calls[1].input.interview, [{ question: 'Qual?', answer: 'Fila' }])
  await generateQuestionnaire(brief, 'Marca', 'Conhecer a marca')
  assert.equal('interview' in calls[2].input, false)
})

const id = '00000000-0000-4000-8000-000000000001'
const research = { nome: 'Teste', empresa: '', publico: 'Clientes', regiao: '', meta_respostas: null, contexto: '', decisoes: '', objetivo: 'Ouvir', tipo: 'Mercado', publicada_em: null }

async function route(name, options = {}) {
  const compiled = ts.transpileModule(await read('../src/app/api/pesquisas/[id]/' + name + '/route.ts'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText
  const aiCalls = [], uses = []
  const query = { select: () => query, eq: () => query, maybeSingle: async () => ({ data: options.missing ? null : options.research || research, error: null }) }
  const client = { auth: { getUser: async () => ({ data: { user: options.noUser ? null : { id: 'owner' } } }) }, from: () => query }
  const modules = {
    'next/server': next, '@/lib/supabase/server': { createClient: async () => client }, '@/lib/errors': errors, '@/lib/research-draft': draft,
    '@/lib/request-origin': origin, '@/lib/questionnaire': questions, '@/lib/interview': interview,
    '@/lib/claude': { claudeConfigured: () => true, questionnaireModel: () => 'test-model' },
    '@/lib/ai-usage': { startAiUse: async (_c, _u, tipo) => { uses.push(tipo); return { id: 'uso', error: options.limit ? { code: 'P0001', message: 'Generation limit reached' } : null } }, finishAiUse: async () => {} },
    '@/lib/interview-ai': { generateInterview: async () => { aiCalls.push(true); if (options.fail) throw new Error('provider_error'); return [item] } },
    '@/lib/questionnaire-ai': { generateQuestionnaire: async (...args) => { aiCalls.push(args[4]); return [] } },
  }
  const exports = {}
  new Function('require', 'exports', compiled)(key => modules[key], exports)
  const post = (body, from = 'http://localhost:3000') => exports.POST(new next.NextRequest('http://localhost:3000/api/pesquisas/' + id + '/' + name, { method: 'POST', headers: { origin: from, host: 'localhost:3000' }, body }), { params: Promise.resolve({ id }) })
  return { post, aiCalls, uses }
}

test('interview route refuses cross-site, logged out, foreign, published and incomplete research without spending AI', async () => {
  for (const [options, status, from] of [[{}, 403, 'https://other.example'], [{ noUser: true }, 401], [{ missing: true }, 404],
    [{ research: { ...research, publicada_em: '2026-01-01T00:00:00Z' } }, 409], [{ research: { ...research, publico: '' } }, 400]]) {
    const h = await route('entrevista', options)
    assert.equal((await h.post(undefined, from)).status, status)
    assert.equal(h.uses.length + h.aiCalls.length, 0)
  }
})

test('interview route records one use, respects the hourly limit and hides provider errors', async () => {
  const ok = await route('entrevista')
  assert.deepEqual((await (await ok.post()).json()).questions, [item])
  assert.deepEqual(ok.uses, ['geracao'])
  const limited = await route('entrevista', { limit: true })
  assert.equal((await limited.post()).status, 429)
  assert.equal(limited.aiCalls.length, 0)
  const failed = await route('entrevista', { fail: true })
  assert.equal((await failed.post()).status, 502)
})

test('generation accepts an optional interview and rejects a malformed one before spending AI', async () => {
  const h = await route('gerar')
  assert.equal((await h.post()).status, 200)
  assert.equal((await h.post(JSON.stringify({ interview: [{ question: 'Qual?', answer: 'Fila' }] }))).status, 200)
  assert.deepEqual(h.aiCalls, [[], [{ question: 'Qual?', answer: 'Fila' }]])
  for (const body of ['{', JSON.stringify({ interview: 'x' }), JSON.stringify({ interview: [{ question: 'Qual?', answer: 'x'.repeat(20000) }] })]) {
    assert.equal((await h.post(body)).status, 400)
  }
  assert.equal(h.uses.length, 2)
})
