import test from 'node:test'
import assert from 'node:assert/strict'
import { answerIssues, collectionState } from '../src/lib/publication.ts'
test('collection boundaries include start and exclude closing time', () => {
  const r = { publicada_em:'2026-10-05T10:00:00Z',inicio_em:'2026-10-06T10:00:00Z',fim_em:'2026-10-07T10:00:00Z' }
  assert.equal(collectionState({},0),'draft')
  assert.equal(collectionState(r,Date.parse(r.publicada_em)),'scheduled')
  assert.equal(collectionState(r,Date.parse(r.inicio_em)),'active')
  assert.equal(collectionState(r,Date.parse(r.fim_em)),'closed')
  assert.equal(collectionState({...r,encerrada_em:r.publicada_em},Date.parse(r.inicio_em)),'closed')
})
test('public answers enforce required questions, allowed options, ranges and text limits', () => {
  const questions = [{id:'a',type:'single',required:true,options:['A','B']},{id:'b',type:'multiple',required:false,options:['A','B']},{id:'c',type:'scale',required:true,options:[]},{id:'d',type:'text',required:false,options:[]}]
  assert.deepEqual(answerIssues(questions,{a:'A',c:3}),[])
  assert.ok(answerIssues(questions,{}).length)
  assert.ok(answerIssues(questions,{a:'C',c:7,b:['A','A'],d:'x'.repeat(2001)}).length===4)
  assert.ok(answerIssues(questions,{a:'A',c:3,unknown:'x'}).length)
})
