import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import ts from 'typescript'
import {buildAnalysisInput,parseAnalysisReport,redactAnalysisText,scaleAverage} from '../src/lib/research-analysis.ts'
const questions=[{id:'q1',title:'Qualidade',type:'scale',required:true,options:[]},{id:'q2',title:'Melhorias',type:'text',required:false,options:[]}]
const results={total:7,questions:{q1:{answered:7,counts:[{label:'1',count:1},{label:'4',count:6}]},q2:{answered:2,counts:[]}}}
const input=buildAnalysisInput(questions,results,[{answers:{q2:'Espera longa. Contato: teste@example.com'}}],'Entender visitas','Priorizar melhorias',true,true)
const report={summary:'Dados fictícios para teste.',findings:[{title:'Qualidade',interpretation:'Resultados exploratórios.',evidenceIds:['q1']}],themes:[{theme:'Espera',evidenceIds:['t1']}],recommendations:[{action:'Investigar espera',rationale:'Hipótese a testar',evidenceIds:['t1']}],limitations:['Sete respostas fictícias não representam clientes reais.']}
test('indicators and input respect denominators, omissions, scope and privacy',()=>{
  assert.equal(scaleAverage(results.questions.q1.counts),25/7)
  assert.equal(scaleAverage([]),null)
  assert.match(input.evidence.find(e=>e.id==='q1o2').description,/85.7%/)
  assert.equal(JSON.stringify(input).includes('teste@example.com'),false)
  assert.equal(input.coverage.isTest,true)
  assert.equal(input.coverage.truncated,true)
  const excluded=buildAnalysisInput(questions,results,[{answers:{q2:'PRIVATE SECRET'}}],'Objetivo','',false,false)
  assert.equal(JSON.stringify(excluded).includes('PRIVATE SECRET'),false)
  assert.equal(excluded.evidence.some(e=>e.kind==='text'),false)
})
test('redaction removes common contacts and documents without altering survey ratings',()=>{
  const text=redactAnalysisText('meu nome é Joana Silva. teste@example.com +55 (19) 99999-1234 CPF 123.456.789-09 https://example.com/private. Nota 4 de 5.')
  for(const secret of ['Joana Silva','teste@example.com','99999-1234','123.456.789-09','example.com']) assert.equal(text.includes(secret),false)
  assert.ok(text.includes('Nota 4 de 5'))
})
test('qualitative input has bounded excerpts and reports truncation',()=>{
  const many=buildAnalysisInput(questions,{...results,total:300},Array.from({length:200},()=>({answers:{q2:'a'.repeat(2000)}})),'Goal','',true,false)
  assert.ok(many.coverage.truncated)
  assert.equal(many.coverage.responsesReviewed,200)
  assert.ok(many.evidence.filter(e=>e.kind==='text').reduce((n,e)=>n+e.description.length,0)<=40000)
})
test('analysis validation rejects invented evidence and themes based on numeric data',()=>{
  assert.deepEqual(parseAnalysisReport(report,input.evidence),report)
  assert.throws(()=>parseAnalysisReport({...report,findings:[{...report.findings[0],evidenceIds:['invented']}]},input.evidence))
  assert.throws(()=>parseAnalysisReport({...report,themes:[{theme:'Theme',evidenceIds:['q1']}]},input.evidence))
  assert.throws(()=>parseAnalysisReport({...report,limitations:[]},input.evidence))
})
const source=await readFile(new URL('../src/lib/research-analysis-ai.ts',import.meta.url),'utf8')
const href=path=>JSON.stringify(new URL(path,import.meta.url).href)
const compiled=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText
  .replaceAll("'./research-analysis'",href('../src/lib/research-analysis.ts')).replaceAll("'./claude'",href('./helpers/claude-stub.mjs')).replaceAll("'./analysts'",href('../src/lib/analysts.ts'))
const {generateResearchAnalysis}=await import('data:text/javascript;base64,'+Buffer.from(compiled).toString('base64'))
test('analysis request uses the type analyst and structured output, and returns a validated report',async()=>{
  const calls=[]
  globalThis.__claudeCall=async request=>{calls.push(request);return report}
  assert.deepEqual(await generateResearchAnalysis(input,'test-model','Colaboradores'),report)
  const [request]=calls
  assert.equal(request.model,'test-model');assert.equal(request.input.coverage.isTest,true)
  assert.equal(request.schema.additionalProperties,false)
  assert.match(request.system,/Use exclusivamente as evidências fornecidas/)
  assert.match(request.system,/clima e experiência de colaboradores/)
  assert.match(request.system,/Não reproduza nem sugira reconhecer pessoas/)
  await generateResearchAnalysis(input,'test-model')
  assert.match(calls[1].system,/analista sênior de pesquisa/)
  assert.equal(calls[1].system.includes('clima e experiência de colaboradores'),false)
})
test('invalid provider output and provider failures are rejected, never stored as an analysis',async()=>{
  globalThis.__claudeCall=async()=>({...report,findings:[{...report.findings[0],evidenceIds:['invented']}]})
  await assert.rejects(generateResearchAnalysis(input,'test-model','Satisfação'))
  globalThis.__claudeCall=async()=>{throw new Error('provider_error')}
  await assert.rejects(generateResearchAnalysis(input,'test-model','Satisfação'),/provider_error/)
})

test('excess items and evidence ids are trimmed instead of discarding a paid report',()=>{
  const evidence=Array.from({length:12},(_,i)=>({id:'t'+(i+1),question:'Comentários',description:'x',kind:'text'}))
  const finding={title:'Fila',interpretation:'Espera alta.',evidenceIds:['t1','t1',...evidence.map(e=>e.id)]}
  const parsed=parseAnalysisReport({summary:'Resumo',findings:Array(9).fill(finding),themes:Array(7).fill({theme:'Espera',evidenceIds:['t1']}),
    recommendations:Array(7).fill({action:'Testar',rationale:'Hipótese',evidenceIds:['t1']}),limitations:Array(9).fill('Amostra pequena.')},evidence)
  assert.equal(parsed.findings.length,8);assert.equal(parsed.themes.length,6);assert.equal(parsed.recommendations.length,6);assert.equal(parsed.limitations.length,8)
  assert.equal(parsed.findings[0].evidenceIds.length,10);assert.equal(new Set(parsed.findings[0].evidenceIds).size,10)
})
