import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import ts from 'typescript'

// O SDK é simulado: nenhum pedido de rede é feito e nenhuma chave é necessária.
const source = await readFile(new URL('../src/lib/claude.ts', import.meta.url), 'utf8')
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText

let handler
const constructed = []
class FakeAnthropic {
  static RateLimitError = class RateLimitError extends Error {}
  constructor(options) { constructed.push(options); this.beta = { messages: { stream: (body, options) => ({ finalMessage: async () => handler(body, options) }) } } }
}
const exports = {}
new Function('require', 'exports', compiled)(name => {
  if (name === '@anthropic-ai/sdk') return { __esModule: true, default: FakeAnthropic }
  throw new Error('Unexpected import ' + name)
}, exports)
const { callClaudeJson, toClaudeSchema, claudeConfigured, questionnaireModel, analysisModel, DEFAULT_MODEL } = exports

const message = (text, stop_reason = 'end_turn') => ({ stop_reason, content: [{ type: 'thinking', thinking: '' }, { type: 'text', text }] })
const request = { model: 'claude-test', system: 'SYSTEM', input: { objective: 'Objetivo' }, schema: { type: 'object', properties: { a: { type: 'array', minItems: 1, maxItems: 3, items: { type: 'string', maxLength: 9 } } } }, maxTokens: 1234, effort: 'high', timeoutMs: 4321 }

test('request carries system prompt, JSON input, structured output, effort, fallback and timeout', async () => {
  let seen
  handler = (body, options) => { seen = { body, options }; return message('{"ok":true}') }
  assert.deepEqual(await callClaudeJson(request), { ok: true })
  assert.equal(seen.body.model, 'claude-test')
  assert.equal(seen.body.max_tokens, 1234)
  assert.equal(seen.body.system, 'SYSTEM')
  assert.deepEqual(seen.body.messages, [{ role: 'user', content: '{"objective":"Objetivo"}' }])
  assert.equal(seen.body.output_config.effort, 'high')
  assert.equal(seen.body.output_config.format.type, 'json_schema')
  assert.deepEqual(seen.body.betas, ['server-side-fallback-2026-07-01'])
  assert.equal(seen.body.fallbacks, 'default')
  assert.equal(seen.options.timeout, 4321)
  assert.equal('thinking' in seen.body, false)
  assert.equal(constructed.at(-1).maxRetries, 0)
})

test('schema sent to Claude drops constraints it rejects and keeps the rest', () => {
  const sent = toClaudeSchema(request.schema)
  assert.deepEqual(sent, { type: 'object', properties: { a: { type: 'array', items: { type: 'string' } } } })
  assert.equal(request.schema.properties.a.minItems, 1, 'the original schema used for validation is untouched')
})

test('refusals, truncation, malformed JSON and API failures become typed errors', async () => {
  handler = () => message('', 'refusal')
  await assert.rejects(callClaudeJson(request), /^Error: refusal$/)
  handler = () => message('{"partial"', 'max_tokens')
  await assert.rejects(callClaudeJson(request), /^Error: incomplete_output$/)
  handler = () => message('not json')
  await assert.rejects(callClaudeJson(request), /^Error: invalid_output$/)
  handler = () => { throw new FakeAnthropic.RateLimitError('429') }
  await assert.rejects(callClaudeJson(request), /^Error: rate_limit$/)
  handler = () => { throw new Error('socket hang up') }
  await assert.rejects(callClaudeJson(request), /^Error: provider_error$/)
})

test('configuration comes from the server environment with Opus 5.5 as default', () => {
  const saved = { ...process.env }
  try {
    for (const key of ['ANTHROPIC_API_KEY', 'ANTHROPIC_MODEL', 'ANTHROPIC_ANALYSIS_MODEL']) delete process.env[key]
    assert.equal(claudeConfigured(), false)
    assert.equal(DEFAULT_MODEL, 'claude-opus-5-5')
    assert.equal(questionnaireModel(), 'claude-opus-5-5')
    assert.equal(analysisModel(), 'claude-opus-5-5')
    process.env.ANTHROPIC_API_KEY = 'test-only'; process.env.ANTHROPIC_MODEL = 'claude-sonnet-5-5'
    assert.equal(claudeConfigured(), true)
    assert.equal(analysisModel(), 'claude-sonnet-5-5')
    process.env.ANTHROPIC_ANALYSIS_MODEL = 'claude-opus-5-5'
    assert.equal(questionnaireModel(), 'claude-sonnet-5-5')
    assert.equal(analysisModel(), 'claude-opus-5-5')
  } finally {
    for (const key of ['ANTHROPIC_API_KEY', 'ANTHROPIC_MODEL', 'ANTHROPIC_ANALYSIS_MODEL']) { if (saved[key] === undefined) delete process.env[key]; else process.env[key] = saved[key] }
  }
})
