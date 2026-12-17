import test from 'node:test'
import assert from 'node:assert/strict'
import jsQR from 'jsqr'
import { defaultInvite, estimatedMinutes, isLocalAddress, qrMatrix, whatsappUrl } from '../src/lib/share.ts'

const url = 'https://dataclub.example/p/0f8fad5b-d9cb-469f-a165-70867728950e'

test('the QR code reads back as the public link', () => {
  const matrix = qrMatrix(url)
  const scale = 4
  const side = matrix.length * scale
  const pixels = new Uint8ClampedArray(side * side * 4)
  for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) {
    const shade = matrix[Math.floor(y / scale)][Math.floor(x / scale)] ? 0 : 255
    pixels.set([shade, shade, shade, 255], (y * side + x) * 4)
  }
  assert.equal(jsQR(pixels, side, side)?.data, url)
})

test('WhatsApp link carries the edited message followed by the research link', () => {
  const link = new URL(whatsappUrl('  Oi & tudo bem? #1  ', url))
  assert.equal(link.origin, 'https://wa.me')
  assert.equal(link.searchParams.get('text'), 'Oi & tudo bem? #1\n\nParticipe aqui:\n' + url)
  assert.equal(new URL(whatsappUrl('   ', url)).searchParams.get('text'), 'Participe aqui:\n' + url)
})

test('default invite estimates the time and announces a scheduled opening', () => {
  assert.equal(estimatedMinutes([{ type: 'scale' }]), 1)
  assert.equal(estimatedMinutes([{ type: 'text' }, { type: 'text' }, { type: 'single' }]), 2)
  assert.match(defaultInvite({ questions: [{ type: 'scale' }] }), /cerca de 1 minuto\./)
  assert.doesNotMatch(defaultInvite({ questions: [] }), /abre em/)
  assert.match(defaultInvite({ questions: [], opensAt: '20/12/2026, 08:00' }), /abre em 20\/12\/2026, 08:00/)
})

test('local addresses are flagged and public ones are not', () => {
  for (const host of ['localhost', '127.0.0.1', '192.168.0.10', '10.0.0.5', '172.20.1.1']) assert.ok(isLocalAddress(host), host)
  for (const host of ['dataclub.example', 'dataclub.vercel.app', '172.32.0.1']) assert.ok(!isLocalAddress(host), host)
})
