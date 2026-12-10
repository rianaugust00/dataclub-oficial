import test from 'node:test'
import assert from 'node:assert/strict'
import { isSameOriginRequest } from '../src/lib/request-origin.ts'

function allowed(origin, host, extra = {}, url = 'http://localhost:3000/api/pesquisas/id/gerar') {
  return isSameOriginRequest(new Headers({ ...(origin ? { origin } : {}), ...(host ? { host } : {}), ...extra }), url)
}

test('accepts the browser host even when Next uses an internal bind hostname', () => {
  for (const host of ['localhost:3000', '127.0.0.1:3000', '192.168.1.10:3000', '[::1]:3000']) {
    assert.equal(allowed('http://' + host, host, { 'sec-fetch-site': 'same-origin' }), true)
  }
})

test('accepts HTTPS when the proxy preserves Host and forwards the protocol', () => {
  assert.equal(allowed('https://dataclub.example', 'dataclub.example', { 'x-forwarded-proto': 'https' }), true)
})

test('rejects foreign origins, different ports and protocol downgrades', () => {
  assert.equal(allowed('https://evil.example', 'dataclub.example'), false)
  assert.equal(allowed('http://localhost:3001', 'localhost:3000'), false)
  assert.equal(allowed('http://dataclub.example', 'dataclub.example', { 'x-forwarded-proto': 'https' }), false)
  assert.equal(allowed('http://localhost:3000', 'localhost:3000', { 'sec-fetch-site': 'cross-site' }), false)
})

test('rejects missing, malformed or opaque origins and malformed hosts', () => {
  for (const origin of [null, 'null', 'broken', 'http://localhost:3000/path', 'http://user@localhost:3000']) {
    assert.equal(allowed(origin, 'localhost:3000'), false)
  }
  for (const host of [null, 'user@localhost:3000', 'localhost:3000/path', 'localhost:3000,evil.example']) {
    assert.equal(allowed('http://localhost:3000', host), false)
  }
})

test('a forwarded host cannot authorize an unrelated origin', () => {
  assert.equal(allowed('http://evil.example', 'localhost:3000', { 'x-forwarded-host': 'evil.example' }), false)
  assert.equal(allowed('http://localhost:3000', 'localhost:3000', { 'x-forwarded-proto': 'http,https' }), false)
})
