import test from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { EMPTY_BRIEF, briefIssues, parseBrief, parseQuestions, questionnaireErrors, reviewQuestionnaire, starterQuestions, moveQuestion } from '../src/lib/questionnaire.ts'

test('brief allows incomplete drafts but requires name and audience before advancing', () => {
  assert.deepEqual(parseBrief(EMPTY_BRIEF), EMPTY_BRIEF)
  assert.equal(briefIssues(EMPTY_BRIEF, 'Entender satisfação').length, 2)
  assert.equal(parseBrief({ ...EMPTY_BRIEF, target: -1 }), null)
  assert.equal(parseBrief({ ...EMPTY_BRIEF, target: 1.5 }), null)
  assert.equal(parseBrief({ ...EMPTY_BRIEF, target: '300' }), null)
  assert.equal(parseBrief({ ...EMPTY_BRIEF, context: 'a'.repeat(2001) }), null)
})

test('starter questionnaire validates and can be reordered without changing identity', () => {
  const questions = starterQuestions(randomUUID)
  assert.deepEqual(parseQuestions(questions), questions)
  assert.deepEqual(questionnaireErrors(questions), [])
  const moved = moveQuestion(questions, 0, 1)
  assert.equal(moved[1].id, questions[0].id)
  assert.equal(questions[0].type, 'single')
  assert.equal(moveQuestion(questions, 0, -1), questions)
})

test('rejects malformed questions, duplicate IDs and incompatible alternatives', () => {
  const questions = starterQuestions(randomUUID)
  assert.equal(parseQuestions([...questions, questions[0]]), null)
  assert.equal(parseQuestions([{ ...questions[0], type: 'html' }]), null)
  assert.equal(parseQuestions([{ ...questions[0], options: [123] }]), null)
  assert.equal(parseQuestions([{ ...questions[0], type: 'scale' }]), null)
  assert.equal(parseQuestions(Array.from({ length: 31 }, () => ({ ...questions[0], id: randomUUID() }))), null)
})

test('unfinished questions can be saved but cannot be previewed', () => {
  const q = { id: randomUUID(), title: '', type: 'single', required: true, options: ['', ''] }
  assert.ok(parseQuestions([q]))
  assert.ok(questionnaireErrors([q]).length >= 2)
})

test('rules flag biased wording and repeated questions without calling AI', () => {
  const q = { id: randomUUID(), title: 'Você acha nosso atendimento excelente?', type: 'text', required: false, options: [] }
  const warnings = reviewQuestionnaire([q, { ...q, id: randomUUID() }])
  assert.ok(warnings.some(w => w.includes('induzir')))
  assert.ok(warnings.some(w => w.includes('repetido')))
})
