import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import ts from 'typescript'
import * as account from '../src/lib/account.ts'
import * as errors from '../src/lib/errors.ts'

const code = ts.transpileModule(await readFile(new URL('../src/app/pesquisas/conta/actions.ts', import.meta.url), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText
function harness({ user = { id: 'owner' }, error = null } = {}) {
  const calls = [], signOuts = [], exports = {}
  const client = { auth: { getUser: async () => ({ data: { user } }), signOut: async options => { signOuts.push(options); return { error: null } } }, rpc: async (...args) => { calls.push(args); return { error } } }
  const modules = { '@/lib/account': account, '@/lib/errors': errors, '@/lib/supabase/server': { createClient: async () => client } }
  new Function('require', 'exports', code)(name => modules[name], exports)
  return { ...exports, calls, signOuts }
}

test('account deletion needs the exact phrase and a logged-in user before calling the database', async () => {
  for (const phrase of [undefined, '', 'excluir', ['excluir minha conta'], 'excluir minha conta!']) {
    const h = harness()
    assert.match((await h.deleteAccount(phrase)).error, /Digite/)
    assert.equal(h.calls.length, 0)
  }
  const loggedOut = harness({ user: null })
  assert.equal((await loggedOut.deleteAccount('excluir minha conta')).needsLogin, true)
  assert.equal(loggedOut.calls.length, 0)
})

test('confirmed deletion calls excluir_conta with the canonical phrase and clears the session', async () => {
  const h = harness()
  assert.deepEqual(await h.deleteAccount('  Excluir Minha Conta '), { success: true })
  assert.deepEqual(h.calls, [['excluir_conta', { p_confirmacao: 'excluir minha conta' }]])
  assert.deepEqual(h.signOuts, [{ scope: 'local' }])
})

test('database failures keep the session and never leak details', async () => {
  const original = console.error
  console.error = () => {}
  try {
    const h = harness({ error: { code: 'XX000', message: 'internal database detail' } })
    const result = await h.deleteAccount('excluir minha conta')
    assert.match(result.error, /Nada foi apagado/)
    assert.equal(result.error.includes('internal database detail'), false)
    assert.equal(h.signOuts.length, 0)
    assert.equal((await harness({ error: { code: '42501', message: 'not_authorized' } }).deleteAccount('excluir minha conta')).needsLogin, true)
  } finally { console.error = original }
})
