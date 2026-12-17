import test from 'node:test'
import assert from 'node:assert/strict'
import { RESEARCH_TYPES } from '../src/lib/research-draft.ts'
import { analystFor, creationGuidance, reviewGuidance, analysisGuidance, GENERIC_ANALYST } from '../src/lib/analysts.ts'

test('every research type has its own senior analyst; custom and unknown types use the generic one', () => {
  for (const type of RESEARCH_TYPES.filter(type => type !== 'Personalizada')) {
    const analyst = analystFor(type)
    assert.equal(analyst.type, type)
    assert.notEqual(analyst, GENERIC_ANALYST)
  }
  assert.equal(analystFor('Personalizada'), GENERIC_ANALYST)
  assert.equal(analystFor('Tipo que não existe'), GENERIC_ANALYST)
  assert.equal(new Set(RESEARCH_TYPES.map(type => analystFor(type).title)).size, RESEARCH_TYPES.length, 'titles are unique')
})

test('each analyst brings creation, review and analysis knowledge', () => {
  for (const type of RESEARCH_TYPES) {
    const analyst = analystFor(type)
    for (const part of ['creation', 'review', 'analysis']) assert.ok(analyst[part].length >= 3, `${type} ${part}`)
    for (const text of [...analyst.creation, ...analyst.review, ...analyst.analysis]) assert.ok(text.trim().endsWith('.'), `${type}: "${text}"`)
  }
})

test('guidance texts name the analyst and list their rules', () => {
  const analyst = analystFor('Produto')
  const creation = creationGuidance(analyst)
  assert.match(creation, /analista sênior de pesquisa de produto da DataClub/)
  assert.match(creation, /pesquisa de produto/)
  for (const item of analyst.creation) assert.ok(creation.includes('- ' + item))
  assert.match(reviewGuidance(analyst), /Verificações específicas/)
  assert.match(analysisGuidance(analyst), /Lentes de análise/)
  assert.match(creationGuidance(GENERIC_ANALYST), /pesquisa de tema livre/)
})

test('guidance never contradicts what the product supports', () => {
  const all = RESEARCH_TYPES.flatMap(type => { const a = analystFor(type); return [...a.creation, ...a.review, ...a.analysis] }).join('\n')
  assert.equal(/0 a 10|0–10|de 0 a 10/.test(all), false, 'no 0-10 scales: the product only offers 1 to 5')
  assert.equal(/\bNPS\b/.test(all) && /calcul(e|ar) (o )?NPS/i.test(all), false)
})
