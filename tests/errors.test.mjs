import test from 'node:test'
import assert from 'node:assert/strict'
import { dbErrorCode, isMissingDbObject, logServerError } from '../src/lib/errors.ts'

test('database error codes are matched whole, never by substring', () => {
  assert.equal(dbErrorCode({ code: 'P0001', message: 'unavailable' }), 'unavailable')
  assert.equal(dbErrorCode({ message: '  published_locked ' }), 'published_locked')
  assert.equal(dbErrorCode({ message: 'Generation limit reached' }), 'generation_limit')
  assert.equal(dbErrorCode({ message: 'Not authorized' }), 'not_authorized')
  // Erros de rede ou do PostgREST que contêm um código no meio do texto não podem virar regra de negócio.
  assert.equal(dbErrorCode({ message: 'Service unavailable' }), null)
  assert.equal(dbErrorCode({ message: 'fetch failed: unavailable upstream' }), null)
  assert.equal(dbErrorCode({ message: '' }), null)
  assert.equal(dbErrorCode(null), null)
  assert.equal(dbErrorCode({ message: 42 }), null)
})

test('missing functions or tables are recognised by their code', () => {
  for (const code of ['PGRST202', 'PGRST205', '42883', '42P01']) assert.equal(isMissingDbObject({ code }), true)
  assert.equal(isMissingDbObject({ code: 'P0001' }), false)
  assert.equal(isMissingDbObject(undefined), false)
})

test('server log keeps only the technical identity of the error and the given context', () => {
  const original = console.error
  const lines = []
  console.error = line => lines.push(line)
  try {
    const error = Object.assign(new Error('x'.repeat(1000)), { code: 'P0001', details: 'Failing row contains (joana@example.com)', body: { answers: 'segredo' } })
    logServerError('teste.escopo', error, { pesquisa: 'abc' })
    logServerError('teste.texto', 'falhou')
  } finally { console.error = original }
  const entry = JSON.parse(lines[0])
  assert.equal(entry.scope, 'teste.escopo')
  assert.equal(entry.code, 'P0001')
  assert.equal(entry.pesquisa, 'abc')
  assert.equal(entry.message.length, 300)
  assert.equal(lines[0].includes('joana@example.com'), false)
  assert.equal(lines[0].includes('segredo'), false)
  assert.equal(JSON.parse(lines[1]).message, 'falhou')
})
