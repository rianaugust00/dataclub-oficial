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
const compiled=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText.replaceAll("'./research-analysis'",JSON.stringify(new URL('../src/lib/research-analysis.ts',import.meta.url).href))
const {generateResearchAnalysis}=await import('data:text/javascript;base64,'+Buffer.from(compiled).toString('base64'))
test('provider request uses structured output and returns a validated report; failures are rejected',async()=>{
  const original=globalThis.fetch
  try{
    globalThis.fetch=async(url,options)=>{
      assert.equal(url,'https://api.openai.com/v1/responses')
      const body=JSON.parse(options.body)
      assert.equal(body.store,false);assert.equal(body.text.format.strict,true)
      assert.equal(JSON.parse(body.input).coverage.isTest,true)
      return Response.json({status:'completed',output:[{type:'message',content:[{type:'output_text',text:JSON.stringify(report)}]}]})
    }
    assert.deepEqual(await generateResearchAnalysis(input,'test-model'),report)
    for(const response of [Response.json({status:'incomplete'}),Response.json({status:'completed',output:[]}),Response.json({}, {status:429})]) {
      globalThis.fetch=async()=>response
      await assert.rejects(generateResearchAnalysis(input,'test-model'))
    }
  }finally{globalThis.fetch=original}
})
