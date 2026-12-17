import test from 'node:test'
import assert from 'node:assert/strict'
import { newPasswordIssue } from '../src/lib/password.ts'
import { supabaseConfigured } from '../src/lib/supabase/config.ts'
import { safeAuthNext } from '../src/lib/auth-navigation.ts'

test('a new password needs 8 to 128 characters typed the same way twice', () => {
  assert.equal(newPasswordIssue('segredo-123', 'segredo-123'), null)
  assert.match(newPasswordIssue('curta', 'curta'), /pelo menos 8/)
  assert.match(newPasswordIssue('x'.repeat(129), 'x'.repeat(129)), /no máximo 128/)
  assert.match(newPasswordIssue('segredo-123', 'segredo-124'), /não são iguais/)
  assert.match(newPasswordIssue('segredo-123', ''), /não são iguais/)
})

test('the example environment values count as not configured', () => {
  assert.equal(supabaseConfigured('https://seu-projeto.supabase.co', 'sb_publishable_...'), false)
  assert.equal(supabaseConfigured('', ''), false)
  assert.equal(supabaseConfigured('https://abcdefgh.supabase.co', 'sb_publishable_abc123'), true)
})

test('password recovery can return to the new password screen', () => {
  assert.equal(safeAuthNext('/redefinir-senha'), '/redefinir-senha')
})
