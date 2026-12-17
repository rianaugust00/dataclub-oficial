import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import ts from 'typescript'

// Compile the server helper in memory; all provider requests below are mocked.
const source = await readFile(new URL('../src/lib/questionnaire-ai.ts', import.meta.url), 'utf8')
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText
  .replaceAll("'./questionnaire'", JSON.stringify(new URL('../src/lib/questionnaire.ts', import.meta.url).href))
  .replaceAll("'./claude'", JSON.stringify(new URL('./helpers/claude-stub.mjs', import.meta.url).href))
  .replaceAll("'./analysts'", JSON.stringify(new URL('../src/lib/analysts.ts', import.meta.url).href))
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

test('generation uses structured output and the analyst of the research type', async () => {
  const calls = []
  globalThis.__claudeCall = async request => { calls.push(request); return { questions } }
  assert.equal((await generateQuestionnaire(brief, 'Satisfação', 'Ouvir os clientes')).length, 8)
  const [request] = calls
  assert.equal(request.model, 'test-model')
  assert.equal(request.schema.additionalProperties, false)
  assert.equal(request.input.audience, 'Clientes')
  assert.equal(request.input.objective, 'Ouvir os clientes')
  assert.match(request.system, /Crie entre 8 e 12 perguntas/)
  assert.match(request.system, /experiência e satisfação do cliente/)
  assert.match(request.system, /nunca peça "marque até N"/, 'the form cannot enforce a selection limit')
  await generateQuestionnaire(brief, 'Marca', 'Conhecer a marca')
  assert.match(calls[1].system, /percepção e posicionamento de marca/)
  await generateQuestionnaire(brief, 'Personalizada', 'Outro tema')
  assert.match(calls[2].system, /analista sênior de pesquisa da DataClub/)
  assert.match(calls[2].system, /tema livre/)
})

test('provider failures, refusals and malformed output never become questions', async () => {
  for (const failure of ['rate_limit', 'provider_error', 'refusal', 'incomplete_output', 'invalid_output']) {
    globalThis.__claudeCall = async () => { throw new Error(failure) }
    await assert.rejects(generateQuestionnaire(brief, 'Satisfação', 'Objetivo'), new RegExp(failure))
  }
  globalThis.__claudeCall = async () => ({ questions: questions.slice(0, 3) })
  await assert.rejects(generateQuestionnaire(brief, 'Satisfação', 'Objetivo'), /invalid_output/)
})
