import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import ts from 'typescript'
import * as draft from '../src/lib/research-draft.ts'
import * as errors from '../src/lib/errors.ts'

const code = ts.transpileModule(await readFile(new URL('../src/app/pesquisas/delete-actions.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText
const id = '00000000-0000-4000-8000-000000000001'
function harness(user = {id:'owner'}, error = null) {
  const calls = [], refreshes = [], exports = {}
  const modules = {'@/lib/errors': errors, '@/lib/research-draft':draft,'next/cache':{revalidatePath:(...args)=>refreshes.push(args)},
    '@/lib/supabase/server':{createClient:async()=>({auth:{getUser:async()=>({data:{user}})},rpc:async(...args)=>{calls.push(args);return {error}}})}}
  new Function('require','exports',code)(name=>modules[name],exports)
  return {...exports,calls,refreshes}
}
test('deletion requires a valid ID, confirmation and authenticated user',async()=>{
  const h = harness()
  assert.ok((await h.deleteResearch('bad',true)).error)
  assert.ok((await h.deleteResearch(id,false)).error)
  assert.equal(h.calls.length,0)
  const loggedOut = harness(null)
  assert.ok((await loggedOut.deleteResearch(id,true)).error)
  assert.equal(loggedOut.calls.length,0)
})
test('database lifecycle rejection tells the user to close first without revalidation',async()=>{
  const h = harness({id:'owner'},{message:'close_before_delete',code:'P0001'})
  const result = await h.deleteResearch(id,true)
  assert.equal(result.mustClose,true)
  assert.match(result.error,/Encerre primeiro/)
  assert.equal(h.refreshes.length,0)
})
test('successful deletion refreshes list and detail; a missing migration shows a generic message',async()=>{
  const h = harness()
  assert.equal((await h.deleteResearch(id,true)).success,true)
  assert.deepEqual(h.calls,[['excluir_pesquisa',{p_id:id}]])
  assert.deepEqual(h.refreshes,[['/pesquisas'],['/pesquisas/'+id,'layout']])
  const missing = harness({id:'owner'},{message:'missing function',code:'PGRST202'})
  const missingError = (await missing.deleteResearch(id,true)).error
  assert.match(missingError,/temporariamente indisponível/)
  assert.doesNotMatch(missingError,/migração|Supabase/)
})
