import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import { PGlite } from '@electric-sql/pglite'
import { normalizeCouponCode } from '../src/lib/coupon.ts'
import { configurationFieldIssues, parseConfiguration, rewardFromRow, rewardToRow, EMPTY_CONFIGURATION } from '../src/lib/research-configuration.ts'

const reward = { name: '10% na próxima compra', description: '', place: 'Café Aurora', validUntil: '2999-12-31', quantity: 2, rules: 'Um por compra.' }
const config = { ...EMPTY_CONFIGURATION, endsAt: '2999-01-10T18:00', reward: 'cupom', rewardDetails: reward }

test('reward configuration is validated and survives the round trip to the database columns', () => {
  assert.deepEqual(parseConfiguration(config), config)
  assert.equal(parseConfiguration({ ...config, reward: 'dinheiro' }), null)
  for (const invalid of [{ quantity: 0 }, { quantity: 1.5 }, { quantity: 10001 }, { validUntil: '2999-02-30' }, { name: 'x'.repeat(121) }])
    assert.equal(parseConfiguration({ ...config, rewardDetails: { ...reward, ...invalid } }), null, JSON.stringify(invalid))
  assert.deepEqual(configurationFieldIssues(config, 0), {})
  assert.deepEqual(Object.keys(configurationFieldIssues({ ...config, rewardDetails: undefined }, 0)).sort(), ['rewardName', 'rewardPlace', 'rewardQuantity', 'rewardValidUntil'])
  assert.ok(configurationFieldIssues({ ...config, rewardDetails: { ...reward, validUntil: '2999-01-09' } }, 0).rewardValidUntil)
  assert.deepEqual(rewardFromRow(rewardToRow(config)), { reward: 'cupom', rewardDetails: reward })
  assert.deepEqual(rewardToRow(EMPTY_CONFIGURATION), { recompensa: 'nenhuma' })
  assert.deepEqual(rewardFromRow({}), { reward: 'none' })
})

test('coupon codes are accepted however they are typed', () => {
  for (const typed of ['DC-ABCD2345', 'dc abcd 2345', 'abcd2345', 'DCABCD2345']) assert.equal(normalizeCouponCode(typed), 'DC-ABCD2345', typed)
  for (const typed of ['', 'DC-ABC', 'ABCD234O', 'DC-ABCD23456']) assert.equal(normalizeCouponCode(typed), null, typed)
})

test('coupons: one per response up to the quantity, redeemed once, only by the owner', async () => {
  const db = new PGlite()
  const owner = randomUUID(), other = randomUUID()
  const qs = [{ id: randomUUID(), title: 'Nota', type: 'scale', required: true, options: [] }]
  const answers = JSON.stringify({ [qs[0].id]: 5 })
  const denied = code => error => error.code === code
  const value = async (sql, params) => (await db.query(`select ${sql} as v`, params)).rows[0].v
  async function role(name, user = '') { await db.exec('reset role; set role ' + name); await db.query("select set_config('request.jwt.claim.sub',$1,false)", [user]) }
  async function seed(id, row) {
    await role('authenticated', owner)
    await db.query('insert into public.pesquisas(id,usuario_id,tipo,objetivo) values($1,$2,$3,$4)', [id, owner, 'Satisfação', 'Objetivo'])
    const columns = { nome: 'Pesquisa', publico: 'Clientes', perguntas: JSON.stringify(qs), status: 'configuracao', fim_em: '2999-01-10T21:00:00Z', ...row }
    const keys = Object.keys(columns)
    await db.query(`update public.pesquisas set ${keys.map((key, i) => `${key}=$${i + 2}`)} where id=$1`, [id, ...Object.values(columns)])
  }
  const publish = async id => value('public.publicar_pesquisa($1,(select revisao from public.pesquisas where id=$1))', [id])
  try {
    await db.exec(`create role anon; create role authenticated; create schema auth; create table auth.users(id uuid primary key);
      create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
      grant usage on schema auth to anon,authenticated; grant execute on function auth.uid() to anon,authenticated;`)
    await db.query('insert into auth.users values($1),($2)', [owner, other])
    const migrations = new URL('../supabase/migrations/', import.meta.url)
    for (const file of (await readdir(migrations)).filter(f => f.endsWith('.sql')).sort()) await db.exec(await readFile(new URL(file, migrations), 'utf8'))

    for (const missing of [{ recompensa_nome: ' ' }, { recompensa_local: '' }, { recompensa_quantidade: null }, { recompensa_validade: null }, { recompensa_validade: '2999-01-09' }]) {
      const id = randomUUID()
      await seed(id, { ...rewardToRow(config), ...missing })
      await assert.rejects(publish(id), error => error.message === 'invalid_publication', JSON.stringify(missing))
    }

    const id = randomUUID()
    await seed(id, rewardToRow(config))
    const token = await publish(id)
    await assert.rejects(db.query('update public.pesquisas set recompensa_quantidade=50 where id=$1', [id]), denied('P0001'))

    await role('anon')
    const view = await value('public.pesquisa_publica($1)', [token])
    assert.deepEqual(view.reward, { name: reward.name, description: '', place: reward.place, validUntil: reward.validUntil, rules: reward.rules, available: true })
    const submissions = [randomUUID(), randomUUID(), randomUUID()]
    const coupons = []
    for (const submission of submissions) {
      await value('public.enviar_resposta($1,$2,$3)', [token, submission, answers])
      // Reenvio após falha de conexão não gera outro cupom.
      await value('public.enviar_resposta($1,$2,$3)', [token, submission, answers])
      coupons.push(await value('public.cupom_do_envio($1,$2)', [token, submission]))
    }
    assert.match(coupons[0].code, /^DC-[2-9A-HJKMNP-Z]{8}$/)
    assert.equal(normalizeCouponCode(coupons[1].code), coupons[1].code)
    assert.notEqual(coupons[0].code, coupons[1].code)
    assert.deepEqual(coupons[2], { code: null }, 'the quantity is a hard limit')
    assert.equal((await value('public.pesquisa_publica($1)', [token])).reward.available, false)
    assert.equal(await value('public.cupom_do_envio($1,$2)', [token, randomUUID()]), null)
    await assert.rejects(db.query('select * from public.cupons'), denied('42501'))
    await assert.rejects(value('public.utilizar_cupom($1)', [coupons[0].code]), denied('42501'))

    await role('authenticated', other)
    assert.equal(await value('public.consultar_cupom($1)', [coupons[0].code]), null)
    assert.equal(await value('public.utilizar_cupom($1)', [coupons[0].code]), null)
    await assert.rejects(value('public.resumo_cupons($1)', [id]), denied('42501'))

    await role('authenticated', owner)
    await assert.rejects(db.query('select * from public.cupons'), denied('42501'), 'the owner cannot link coupons to responses')
    assert.equal((await value('public.consultar_cupom($1)', [coupons[0].code])).status, 'valid')
    assert.equal((await value('public.utilizar_cupom($1)', [coupons[0].code])).status, 'redeemed')
    const again = await value('public.utilizar_cupom($1)', [coupons[0].code])
    assert.equal(again.status, 'used'); assert.ok(again.usedAt)
    assert.deepEqual(await value('public.resumo_cupons($1)', [id]), { quantity: 2, delivered: 2, used: 1 })

    // Validade vencida: a coluna é travada depois de publicar, então o teste a altera como administrador.
    await db.exec('reset role; alter table public.pesquisas disable trigger proteger_publicacao_trg')
    await db.query("update public.pesquisas set recompensa_validade='2000-01-01' where id=$1", [id])
    await role('authenticated', owner)
    assert.equal((await value('public.utilizar_cupom($1)', [coupons[1].code])).status, 'expired')
    assert.equal((await value('public.resumo_cupons($1)', [id])).used, 1)

    const copy = randomUUID()
    await value('public.duplicar_pesquisa($1,$2)', [id, copy])
    const copied = (await db.query('select * from public.pesquisas where id=$1', [copy])).rows[0]
    assert.equal(copied.recompensa, 'cupom'); assert.equal(copied.recompensa_nome, reward.name); assert.equal(copied.recompensa_validade, null)

    // Excluir a pesquisa encerrada leva respostas e cupons.
    await value('public.encerrar_pesquisa($1)', [id])
    await value('public.excluir_pesquisa($1)', [id])
    await db.exec('reset role')
    assert.equal((await db.query('select count(*)::int as n from public.cupons')).rows[0].n, 0)
  } finally { await db.close() }
})
