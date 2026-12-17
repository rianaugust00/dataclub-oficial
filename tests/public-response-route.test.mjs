import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import ts from 'typescript'
import * as draft from '../src/lib/research-draft.ts'
import * as origin from '../src/lib/request-origin.ts'
import * as errors from '../src/lib/errors.ts'

const require = createRequire(import.meta.url)
const next = require('next/server')
const source = await readFile(new URL('../src/app/api/public/pesquisas/[token]/respostas/route.ts', import.meta.url),'utf8')
const compiled = ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText
const token = '00000000-0000-4000-8000-000000000001'
const submission = '00000000-0000-4000-8000-000000000002'
function harness(result = { data: submission, error: null }) {
  const calls = []
  const modules = { 'next/server':next, '@/lib/errors': errors, '@/lib/research-draft':draft, '@/lib/request-origin':origin,
    '@/lib/supabase/public': {createPublicClient:()=>({rpc:async (...args)=>{calls.push(args); return result}})} }
  const exports = {}
  new Function('require','exports',compiled)(name=>modules[name],exports)
  return { post:exports.POST, calls }
}
function request(body = JSON.stringify({submission,answers:{}}), headers = {}) {
  return new next.NextRequest('http://localhost:3000/api/public/pesquisas/'+token+'/respostas', {
    method:'POST',headers:{origin:'http://192.168.1.10:3000',host:'192.168.1.10:3000','content-type':'application/json',...headers},body,
  })
}
const params = {params:Promise.resolve({token})}
test('public response route uses narrow anonymous RPC and returns an uncached receipt', async () => {
  const h = harness()
  const response = await h.post(request(),params)
  assert.equal(response.status,200)
  assert.equal(response.headers.get('cache-control'),'no-store')
  assert.deepEqual(await response.json(),{receipt:submission})
  assert.deepEqual(h.calls,[['enviar_resposta',{p_token:token,p_envio:submission,p_respostas:{}}]])
})
test('cross-origin, malformed, oversized and invalid media requests never reach the database', async () => {
  for(const [req,status] of [
    [request(undefined,{origin:'https://foreign.example'}),403],
    [request('{'),400], [request('x'.repeat(100001)),413],
    [request(undefined,{'content-type':'text/plain'}),415],
    [request(JSON.stringify({submission:'invalid',answers:{}})),400],
    [request(JSON.stringify({submission,answers:[]})),400],
  ]) {
    const h = harness()
    assert.equal((await h.post(req,params)).status,status)
    assert.equal(h.calls.length,0)
  }
})
test('submission errors distinguish closed collection, invalid answers and temporary failure', async () => {
  for(const [message,status] of [['unavailable',409],['invalid_answers',400],['required_answer',400],['internal database detail',503]]) {
    const h = harness({data:null,error:{message}})
    const response = await h.post(request(),params)
    assert.equal(response.status,status)
    assert.equal((await response.text()).includes('internal database detail'),false)
  }
})
test('throttling and the response cap are reported with their own status and never leak internals', async () => {
  const limited = await harness({data:null,error:{message:'rate_limited'}}).post(request(),params)
  assert.equal(limited.status,429)
  assert.equal(limited.headers.get('retry-after'),'30')
  assert.equal(limited.headers.get('cache-control'),'no-store')
  const capped = await harness({data:null,error:{message:'response_limit'}}).post(request(),params)
  assert.equal(capped.status,409)
  assert.match((await capped.json()).error,/limite de respostas/)
})
