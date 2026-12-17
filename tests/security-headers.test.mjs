import test from 'node:test'
import assert from 'node:assert/strict'
import { buildContentSecurityPolicy, createNonce } from '../src/lib/security-headers.ts'

const directives = policy => Object.fromEntries(policy.split('; ').map(part => { const [name, ...values] = part.split(' '); return [name, values] }))

test('production policy only runs scripts carrying the request nonce', () => {
  const policy = directives(buildContentSecurityPolicy({ nonce: 'abc123', supabaseUrl: 'https://projeto.supabase.co/rest/v1' }))
  assert.deepEqual(policy['script-src'], ["'self'", "'nonce-abc123'", "'strict-dynamic'"])
  assert.equal(policy['script-src'].includes("'unsafe-inline'"), false)
  assert.equal(policy['script-src'].includes("'unsafe-eval'"), false)
  assert.deepEqual(policy['connect-src'], ["'self'", 'https://projeto.supabase.co'])
  assert.deepEqual(policy['frame-ancestors'], ["'none'"])
  assert.deepEqual(policy['object-src'], ["'none'"])
  assert.deepEqual(policy['base-uri'], ["'self'"])
  assert.deepEqual(policy['form-action'], ["'self'"])
})

test('development relaxes only what the dev server needs', () => {
  const policy = directives(buildContentSecurityPolicy({ nonce: 'n', supabaseUrl: 'http://127.0.0.1:54321', dev: true }))
  assert.ok(policy['script-src'].includes("'unsafe-eval'"))
  assert.ok(policy['connect-src'].includes('ws:'))
  assert.ok(policy['connect-src'].includes('http://127.0.0.1:54321'))
})

test('an invalid or missing Supabase URL never widens connect-src', () => {
  for (const supabaseUrl of [undefined, '', 'não é url']) {
    assert.deepEqual(directives(buildContentSecurityPolicy({ nonce: 'n', supabaseUrl }))['connect-src'], ["'self'"])
  }
})

test('nonces are fresh base64 values of 128 bits', () => {
  const a = createNonce(), b = createNonce()
  assert.notEqual(a, b)
  assert.equal(Buffer.from(a, 'base64').length, 16)
})
