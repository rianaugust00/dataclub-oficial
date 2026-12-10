import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import ts from 'typescript'

// Compile the server helper in memory; all provider requests below are mocked.
const source = await readFile(new URL('../src/lib/questionnaire-ai.ts', import.meta.url), 'utf8')
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText
  .replaceAll("'./questionnaire'", JSON.stringify(new URL('../src/lib/questionnaire.ts', import.meta.url).href))
const { generateQuestionnaire, parseGeneratedQuestions } = await import('data:text/javascript;base64,' + Buffer.from(compiled).toString('base64'))
const brief = { name: 'Teste', company: '', audience: 'Clientes', region: '', target: null, context: '', decisions: '' }
const questions = Array.from({ length: 8 }, (_, i) => ({ title: 'Pergunta ' + (i + 1), type: 'single', required: true, options: ['Sim', 'Não'] }))

test('AI output is validated before it can replace the current questionnaire', () => {
  const parsed = parseGeneratedQuestions({ questions })
  assert.equal(parsed.length, 8)
  assert.equal(new Set(parsed.map(q => q.id)).size, 8)
  assert.throws(() => parseGeneratedQuestions({ questions: [{ ...questions[0], type: 'script' }] }))
  assert.throws(() => parseGeneratedQuestions({ questions: questions.map(q => ({ ...q, options: ['Igual', 'Igual'] })) }))
})

test('generation uses structured output, no response storage and no browser key', async () => {
  const original = globalThis.fetch
  globalThis.fetch = async (url, options) => {
    assert.equal(url, 'https://api.openai.com/v1/responses')
    const body = JSON.parse(options.body)
    assert.equal(body.store, false)
    assert.equal(body.text.format.strict, true)
    assert.equal(body.max_output_tokens, 4500)
    assert.equal(JSON.parse(body.input).audience, 'Clientes')
    return Response.json({ status: 'completed', output: [{ type: 'message', content: [{ type: 'output_text', text: JSON.stringify({ questions }) }] }] })
  }
  try { assert.equal((await generateQuestionnaire(brief, 'Satisfação', 'Ouvir os clientes')).length, 8) }
  finally { globalThis.fetch = original }
})

test('provider refusal, incomplete output and rate errors never become questions', async () => {
  const original = globalThis.fetch
  try {
    for (const response of [
      Response.json({ status: 'incomplete', output: [] }),
      Response.json({ status: 'completed', output: [{ type: 'message', content: [{ type: 'refusal', refusal: 'No' }] }] }),
      Response.json({ error: 'quota' }, { status: 429 }),
    ]) {
      globalThis.fetch = async () => response
      await assert.rejects(generateQuestionnaire(brief, 'Satisfação', 'Objetivo'))
    }
  } finally { globalThis.fetch = original }
})
