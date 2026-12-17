import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import ts from 'typescript'
import * as draft from '../src/lib/research-draft.ts'
import * as origin from '../src/lib/request-origin.ts'
import * as questionnaire from '../src/lib/questionnaire.ts'
import * as errors from '../src/lib/errors.ts'

const href = path => JSON.stringify(new URL(path, import.meta.url).href)
const reviewSource = await readFile(new URL('../src/lib/questionnaire-review-ai.ts', import.meta.url), 'utf8')
const reviewCompiled = ts.transpileModule(reviewSource, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText
  .replaceAll("'./claude'", href('./helpers/claude-stub.mjs')).replaceAll("'./analysts'", href('../src/lib/analysts.ts'))
const { parseQuestionnaireReview, reviewQuestionnaireWithAI } = await import('data:text/javascript;base64,' + Buffer.from(reviewCompiled).toString('base64'))

const id = '00000000-0000-4000-8000-000000000001'
const questions = [
  { id, title: 'Você acha nosso atendimento excelente?', type: 'single', required: true, options: ['Sim', 'Não'] },
  { id: '00000000-0000-4000-8000-000000000002', title: 'Como avalia o preço?', type: 'scale', required: true, options: [] },
]
const brief = { name: 'Teste', company: '', audience: 'Clientes', region: '', target: null, context: 'Café', decisions: 'Melhorar atendimento' }
const issue = { question: 1, severity: 'alta', problem: 'A pergunta induz a resposta.', suggestion: 'Use linguagem neutra.', rewrite: 'Como você avalia nosso atendimento?' }
const review = { summary: 'Corrija a pergunta 1.', issues: [issue], gaps: ['Intenção de voltar'] }

test('review validation accepts a complete report and clears rewrites of questionnaire-wide issues', () => {
  assert.deepEqual(parseQuestionnaireReview(review, 2), review)
  const general = parseQuestionnaireReview({ ...review, issues: [{ ...issue, question: 0, rewrite: 'ignorada' }] }, 2)
  assert.equal(general.issues[0].rewrite, '')
  assert.deepEqual(parseQuestionnaireReview({ summary: 'Tudo certo.', issues: [], gaps: [] }, 2).issues, [])
})

test('review validation rejects invented questions, bad severity, empty text and oversized lists', () => {
  const bad = patch => () => parseQuestionnaireReview({ ...review, ...patch }, 2)
  assert.throws(bad({ issues: [{ ...issue, question: 3 }] }), /invalid_output/)
  assert.throws(bad({ issues: [{ ...issue, question: -1 }] }), /invalid_output/)
  assert.throws(bad({ issues: [{ ...issue, question: 1.5 }] }), /invalid_output/)
  assert.throws(bad({ issues: [{ ...issue, severity: 'critica' }] }), /invalid_output/)
  assert.throws(bad({ issues: [{ ...issue, problem: '  ' }] }), /invalid_output/)
  assert.throws(bad({ issues: [{ ...issue, rewrite: 'x'.repeat(501) }] }), /invalid_output/)
  assert.throws(bad({ issues: Array.from({ length: 11 }, () => issue) }), /invalid_output/)
  assert.throws(bad({ gaps: Array.from({ length: 6 }, () => 'Tema') }), /invalid_output/)
  assert.throws(bad({ summary: '' }), /invalid_output/)
  assert.throws(() => parseQuestionnaireReview(null, 2), /invalid_output/)
})

test('review request numbers the questions and uses the analyst of the research type', async () => {
  const calls = []
  globalThis.__claudeCall = async request => { calls.push(request); return review }
  assert.deepEqual(await reviewQuestionnaireWithAI(brief, 'Satisfação', 'Ouvir clientes', questions), review)
  const [request] = calls
  assert.equal(request.schema.additionalProperties, false)
  assert.deepEqual(request.input.questions.map(q => q.number), [1, 2])
  assert.equal(request.input.decisions, 'Melhorar atendimento')
  assert.equal('name' in request.input, false, 'the survey name is not needed by the reviewer')
  assert.match(request.system, /revisor metodológico da DataClub/)
  assert.match(request.system, /experiência e satisfação do cliente/)
  assert.match(request.system, /Aponte adjetivos que induzem/)
  globalThis.__claudeCall = async () => ({ ...review, issues: [{ ...issue, question: 2 }] })
  await assert.rejects(reviewQuestionnaireWithAI(brief, 'Satisfação', 'Objetivo', [questions[0]]), /invalid_output/, 'issue about a question that does not exist')
})

// ── Rota /api/pesquisas/[id]/revisar ───────────────────────────────────────────
const require = createRequire(import.meta.url)
const next = require('next/server')
const routeSource = await readFile(new URL('../src/app/api/pesquisas/[id]/revisar/route.ts', import.meta.url), 'utf8')
const routeCompiled = ts.transpileModule(routeSource, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText
const row = { id, tipo: 'Mercado', nome: 'Teste', empresa: '', publico: 'Clientes', regiao: '', meta_respostas: null, contexto: '', decisoes: '', objetivo: 'Objetivo', publicada_em: null, perguntas: questions }
const params = { params: Promise.resolve({ id }) }
function harness(options = {}) {
  const inserts = [], finishes = [], reviews = []
  const client = {
    auth: { getUser: async () => ({ data: { user: options.noUser ? null : { id: 'owner' } } }) },
    from: () => {
      const query = { select: () => query, eq: () => query, maybeSingle: async () => ({ data: options.missing ? null : { ...row, ...options.row }, error: null }) }
      return query
    },
  }
  const modules = {
    'next/server': next, '@/lib/supabase/server': { createClient: async () => client }, '@/lib/errors': errors, '@/lib/research-draft': draft, '@/lib/request-origin': origin, '@/lib/questionnaire': questionnaire,
    '@/lib/claude': { claudeConfigured: () => options.configured !== false, questionnaireModel: () => 'test-model' },
    '@/lib/ai-usage': {
      startAiUse: async (_client, userId, tipo, modelo) => { inserts.push({ usuario_id: userId, tipo, modelo }); return options.limit ? { error: { code: 'P0001', message: 'Generation limit reached' } } : { id: 'uso-1' } },
      finishAiUse: async (_client, id, usage) => { finishes.push([id, usage]) },
    },
    '@/lib/questionnaire-review-ai': { reviewQuestionnaireWithAI: async (...args) => { reviews.push(args); args[4]?.({ input: 120, output: 60 }); if (options.fail) throw new Error('provider_error'); return review } },
  }
  const exports = {}
  new Function('require', 'exports', routeCompiled)(name => modules[name], exports)
  return { ...exports, inserts, finishes, reviews }
}
const call = (h, origin = 'http://localhost:3000') => h.POST(new next.NextRequest('http://localhost:3000/api/pesquisas/' + id + '/revisar', { method: 'POST', headers: { origin, host: 'localhost:3000' } }), params)

test('review route rejects cross-site, anonymous, foreign, published, empty and unconfigured requests before any AI use', async () => {
  for (const [options, status, origin] of [[{}, 403, 'https://other.example'], [{ noUser: true }, 401], [{ missing: true }, 404], [{ row: { publicada_em: '2026-01-01T00:00:00Z' } }, 409],
    [{ row: { perguntas: [] } }, 400], [{ row: { perguntas: [{ ...questions[0], title: ' ' }] } }, 400], [{ row: { publico: '' } }, 400], [{ configured: false }, 503]]) {
    const h = harness(options)
    assert.equal((await call(h, origin)).status, status, JSON.stringify(options))
    assert.equal(h.inserts.length, 0); assert.equal(h.reviews.length, 0)
  }
})

test('review route spends one hourly attempt, calls the analyst for the research type and returns the review', async () => {
  const h = harness()
  const response = await call(h)
  assert.equal(response.status, 200)
  assert.deepEqual((await response.json()).review, review)
  assert.deepEqual(h.inserts, [{ usuario_id: 'owner', tipo: 'revisao', modelo: 'test-model' }])
  assert.deepEqual(h.finishes, [['uso-1', { input: 120, output: 60 }]], 'tokens are recorded on the usage row')
  const [reviewedBrief, type, objective, reviewed] = h.reviews[0]
  assert.equal(type, 'Mercado'); assert.equal(objective, 'Objetivo'); assert.equal(reviewedBrief.audience, 'Clientes'); assert.equal(reviewed.length, 2)
})

test('review route respects the hourly limit and reports provider failures without exposing details', async () => {
  const limited = harness({ limit: true })
  assert.equal((await call(limited)).status, 429)
  assert.equal(limited.reviews.length, 0); assert.equal(limited.finishes.length, 0)
  const failed = harness({ fail: true })
  const response = await call(failed)
  assert.equal(response.status, 502)
  assert.equal(JSON.stringify(await response.json()).includes('provider_error'), false)
})
