import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import {createRequire} from 'node:module'
import ts from 'typescript'
import * as draft from '../src/lib/research-draft.ts'
import * as origin from '../src/lib/request-origin.ts'
import * as publication from '../src/lib/publication.ts'
import * as questions from '../src/lib/questionnaire.ts'
import * as analysis from '../src/lib/research-analysis.ts'
import * as errors from '../src/lib/errors.ts'
const require=createRequire(import.meta.url),next=require('next/server')
const source=await readFile(new URL('../src/app/api/pesquisas/[id]/analise/route.ts',import.meta.url),'utf8')
const compiled=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText
const id='00000000-0000-4000-8000-000000000001'
const question={id,title:'Como avalia?',type:'scale',required:true,options:[]}
const research={tipo:'Mercado',publicada_em:'2026-01-01T00:00:00Z',encerrada_em:'2026-01-02T00:00:00Z',fim_em:'2026-01-02T00:00:00Z',perguntas:[question],objetivo:'Objetivo',decisoes:'Decisões'}
const params={params:Promise.resolve({id})}
function harness(options={}) {
  let saved=options.saved||null
  const rpcCalls=[], aiCalls=[], aiTypes=[], usageCalls=[]
  const client={auth:{getUser:async()=>({data:{user:options.noUser?null:{id:'owner'}}})},from:table=>{
    const query={select:()=>query,eq:()=>query,order:()=>query,range:async()=>({data:[],error:null}),
      maybeSingle:async()=>({data:table==='pesquisas'?(options.missing?null:options.research||research):saved,error:null}),single:async()=>({data:saved,error:null})}
    return query
  },rpc:async(name,args)=>{
    rpcCalls.push([name,args])
    if(name==='iniciar_analise')return {data:options.claim||{status:'iniciada',execucao:id,total:1,uso:'uso-1'},error:null}
    if(name==='resultados_pesquisa')return {data:{total:1,questions:{[id]:{answered:1,counts:[{label:'4',count:1}]}}},error:null}
    if(name==='concluir_analise'){saved={status:args.p_relatorio?'pronta':'falhou',report:args.p_relatorio};return {data:true,error:null}}
    throw new Error('Unexpected RPC')
  }}
  const modules={'next/server':next,'next/cache':{revalidatePath:()=>{}},'@/lib/supabase/server':{createClient:async()=>client},'@/lib/errors': errors, '@/lib/research-draft':draft,'@/lib/request-origin':origin,'@/lib/publication':publication,'@/lib/questionnaire':questions,'@/lib/research-analysis':analysis,
    '@/lib/ai-usage':{finishAiUse:async(_client,usoId,usage)=>{usageCalls.push([usoId,usage])}},
    '@/lib/claude':{analysisModel:()=>'test-model',claudeConfigured:()=>Boolean(process.env.ANTHROPIC_API_KEY)},
    '@/lib/research-analysis-ai':{generateResearchAnalysis:async (input,model,type,onUsage)=>{aiCalls.push(input);aiTypes.push([model,type]);onUsage?.({input:100,output:50});if(options.fail)throw new Error('provider_error');return {summary:'Synthetic result'}}}}
  const exports={}
  new Function('require','exports',compiled)(name=>modules[name],exports)
  return {...exports,rpcCalls,aiCalls,aiTypes,usageCalls}
}
function request(origin='http://localhost:3000') {return new next.NextRequest('http://localhost:3000/api/pesquisas/'+id+'/analise',{method:'POST',headers:{origin,host:'localhost:3000','content-type':'application/json'},body:JSON.stringify({includeText:false,isTest:true})})}
test('analysis route prevents cross-site, logged out, foreign and open research requests',async()=>{
  for(const [options,status,origin] of [[{},403,'https://other.example'],[{noUser:true},401],[{missing:true},404],[{research:{...research,encerrada_em:null,fim_em:'2099-01-01T00:00:00Z'}},409]]) {
    const h=harness(options)
    assert.equal((await h.POST(request(origin),params)).status,status)
    assert.equal(h.rpcCalls.length,0);assert.equal(h.aiCalls.length,0)
  }
})
test('saved analysis is returned without provider call or a new claim',async()=>{
  const h=harness({saved:{status:'pronta',report:{summary:'Already saved'}}})
  const response=await h.POST(request(),params)
  assert.equal(response.status,200)
  assert.equal((await response.json()).analysis.report.summary,'Already saved')
  assert.equal(h.aiCalls.length,0);assert.equal(h.rpcCalls.length,0)
})
test('generation persists output, busy claims do not duplicate cost, failures mark retryable state',async()=>{
  const original=process.env.ANTHROPIC_API_KEY
  process.env.ANTHROPIC_API_KEY='test-only'
  try {
    const h=harness()
    const response=await h.POST(request(),params)
    assert.equal(response.status,200)
    assert.equal(h.aiCalls.length,1)
    assert.equal(h.aiCalls[0].coverage.isTest,true)
    assert.deepEqual(h.aiTypes[0],['test-model','Mercado'])
    assert.deepEqual(h.rpcCalls.find(call=>call[0]==='iniciar_analise')[1],{p_id:id,p_texto:false,p_teste:true,p_modelo:'test-model'})
    assert.deepEqual(h.usageCalls,[['uso-1',{input:100,output:50}]],'tokens are recorded on the usage row opened by iniciar_analise')
    assert.equal(h.rpcCalls.at(-1)[0],'concluir_analise')
    const busy=harness({claim:{status:'ocupada'}})
    assert.equal((await busy.POST(request(),params)).status,202)
    assert.equal(busy.aiCalls.length,0)
    const failed=harness({fail:true})
    assert.equal((await failed.POST(request(),params)).status,502)
    assert.equal(failed.rpcCalls.at(-1)[1].p_relatorio,null)
    const stale=harness({saved:{status:'gerando',started_at:'2020-01-01T00:00:00Z'}})
    assert.equal((await (await stale.GET(request(),params)).json()).analysis.status,'falhou')
  }finally{if(original===undefined)delete process.env.ANTHROPIC_API_KEY;else process.env.ANTHROPIC_API_KEY=original}
})
