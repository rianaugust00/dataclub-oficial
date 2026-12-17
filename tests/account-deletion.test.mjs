import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import { PGlite } from '@electric-sql/pglite'

// Remover uma conta (auth.users) precisa levar tudo do dono junto, em cascata, inclusive pesquisas
// publicadas com respostas e análises. As regras de bloqueio continuam valendo para o dono no uso normal.
async function database() {
  const db = new PGlite()
  await db.exec(`create role anon; create role authenticated; create schema auth; create table auth.users(id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
    grant usage on schema auth to anon,authenticated; grant execute on function auth.uid() to anon,authenticated;`)
  const dir = new URL('../supabase/migrations/', import.meta.url)
  for (const file of (await readdir(dir)).filter(f => f.endsWith('.sql')).sort()) await db.exec(await readFile(new URL(file, dir), 'utf8'))
  const role = async (name, user = '') => { await db.exec('reset role; set role ' + name); await db.query("select set_config('request.jwt.claim.sub',$1,false)", [user]) }
  return { db, role }
}

const question = { id: randomUUID(), title: 'Como avalia?', type: 'scale', required: true, options: [] }
const denied = code => error => error.code === code

async function publishedResearch({ db, role }, owner, { closed }) {
  const id = randomUUID()
  await role('authenticated', owner)
  await db.query('insert into public.pesquisas(id,usuario_id,tipo,objetivo) values($1,$2,$3,$4)', [id, owner, 'Satisfação', 'Objetivo'])
  await db.query(`update public.pesquisas set nome='Pesquisa',publico='Clientes',perguntas=$2,status='configuracao',fim_em=clock_timestamp()+interval '1 day' where id=$1`, [id, JSON.stringify([question])])
  const token = (await db.query('select public.publicar_pesquisa($1,1) as token', [id])).rows[0].token
  await role('anon')
  for (let i = 0; i < 3; i++) await db.query('select public.enviar_resposta($1,$2,$3)', [token, randomUUID(), JSON.stringify({ [question.id]: 1 + i })])
  await role('authenticated', owner)
  if (closed) {
    await db.query('select public.encerrar_pesquisa($1)', [id])
    await db.query("select public.iniciar_analise($1,false,true,'modelo-teste')", [id])
  }
  return id
}
const count = async (db, table, where = '', params = []) => Number((await db.query(`select count(*)::int as n from public.${table} ${where}`, params)).rows[0].n)

test('deleting an account removes its research, responses, analyses and AI usage, including a collection still in progress', async () => {
  const ctx = await database()
  const { db, role } = ctx
  const [owner, other] = [randomUUID(), randomUUID()]
  await db.query('insert into auth.users values($1),($2)', [owner, other])
  const closed = await publishedResearch(ctx, owner, { closed: true })
  const active = await publishedResearch(ctx, owner, { closed: false })
  const otherResearch = await publishedResearch(ctx, other, { closed: false })
  await role('authenticated', owner)
  await db.query('insert into public.pesquisas(id,usuario_id,tipo,objetivo) values($1,$2,$3,$4)', [randomUUID(), owner, 'Mercado', 'Rascunho'])
  await db.query("insert into public.usos_ia(usuario_id,tipo) values($1,'geracao')", [owner])

  await db.exec('reset role')
  assert.equal(await count(db, 'pesquisas', 'where usuario_id=$1', [owner]), 3)
  assert.equal(await count(db, 'respostas_pesquisa', 'where pesquisa_id in ($1,$2)', [closed, active]), 6)
  assert.equal(await count(db, 'analises_pesquisa', 'where usuario_id=$1', [owner]), 1)

  await db.query('delete from auth.users where id=$1', [owner])

  assert.equal(await count(db, 'pesquisas', 'where usuario_id=$1', [owner]), 0)
  assert.equal(await count(db, 'respostas_pesquisa', 'where pesquisa_id in ($1,$2)', [closed, active]), 0)
  assert.equal(await count(db, 'analises_pesquisa', 'where usuario_id=$1', [owner]), 0)
  assert.equal(await count(db, 'usos_ia', 'where usuario_id=$1', [owner]), 0)
  assert.equal(await count(db, 'pesquisas', 'where id=$1', [otherResearch]), 1, 'other accounts are untouched')
  assert.equal(await count(db, 'respostas_pesquisa', 'where pesquisa_id=$1', [otherResearch]), 3)
})

test('in normal use the owner still has to close a running collection before deleting it, and deleting removes its responses', async () => {
  const ctx = await database()
  const { db, role } = ctx
  const owner = randomUUID()
  await db.query('insert into auth.users values($1)', [owner])
  const active = await publishedResearch(ctx, owner, { closed: false })
  const closed = await publishedResearch(ctx, owner, { closed: true })
  await role('authenticated', owner)
  await assert.rejects(db.query('select public.excluir_pesquisa($1)', [active]), error => error.message === 'close_before_delete')
  await assert.rejects(db.query('delete from public.pesquisas where id=$1', [active]), denied('42501'), 'no direct DELETE grant')
  await db.query('select public.excluir_pesquisa($1)', [closed])
  await db.exec('reset role')
  assert.equal(await count(db, 'pesquisas', 'where id=$1', [closed]), 0)
  assert.equal(await count(db, 'respostas_pesquisa', 'where pesquisa_id=$1', [closed]), 0)
  assert.equal(await count(db, 'analises_pesquisa', 'where pesquisa_id=$1', [closed]), 0)
  assert.equal(await count(db, 'pesquisas', 'where id=$1', [active]), 1)
  assert.equal(await count(db, 'respostas_pesquisa', 'where pesquisa_id=$1', [active]), 3)
})

test('AI usage rows record type, model and tokens for their owner only, and keep the hourly limit', async () => {
  const { db, role } = await database()
  const [a, b] = [randomUUID(), randomUUID()]
  await db.query('insert into auth.users values($1),($2)', [a, b])
  await role('authenticated', a)
  const id = (await db.query("insert into public.usos_ia(usuario_id,tipo,modelo) values($1,'revisao','claude-opus-5-5') returning id", [a])).rows[0].id
  await db.query('update public.usos_ia set tokens_entrada=1200,tokens_saida=640 where id=$1', [id])
  const row = (await db.query('select tipo,modelo,tokens_entrada,tokens_saida from public.usos_ia where id=$1', [id])).rows[0]
  assert.deepEqual(row, { tipo: 'revisao', modelo: 'claude-opus-5-5', tokens_entrada: 1200, tokens_saida: 640 })

  await assert.rejects(db.query("insert into public.usos_ia(usuario_id,tipo) values($1,'outro')", [a]), denied('23514'))
  await assert.rejects(db.query("insert into public.usos_ia(usuario_id,tipo) values($1,'geracao')", [b]), denied('42501'), 'cannot spend someone else budget')
  await assert.rejects(db.query('update public.usos_ia set tokens_entrada=-1 where id=$1', [id]), denied('23514'))
  await assert.rejects(db.query("update public.usos_ia set tipo='analise' where id=$1", [id]), denied('42501'), 'only the token columns can change')
  await assert.rejects(db.query('update public.usos_ia set modelo=$2 where id=$1', [id, 'x']), denied('42501'))

  for (let i = 0; i < 9; i++) await db.query("insert into public.usos_ia(usuario_id,tipo) values($1,'geracao')", [a])
  await assert.rejects(db.query("insert into public.usos_ia(usuario_id,tipo) values($1,'analise')", [a]), denied('P0001'), 'the 11th use in an hour is blocked')

  await role('authenticated', b)
  assert.equal((await db.query('select * from public.usos_ia')).rows.length, 0, 'RLS hides other accounts')
  assert.equal((await db.query('update public.usos_ia set tokens_entrada=1 where id=$1', [id])).affectedRows, 0, 'cannot touch other accounts rows')
  await role('anon')
  await assert.rejects(db.query('select * from public.usos_ia'), denied('42501'))
})

test('excluir_conta removes only the caller account, requires the confirmation phrase and is closed to anonymous callers', async () => {
  const ctx = await database()
  const { db, role } = ctx
  const [owner, other] = [randomUUID(), randomUUID()]
  await db.query('insert into auth.users values($1),($2)', [owner, other])
  const active = await publishedResearch(ctx, owner, { closed: false })
  const otherResearch = await publishedResearch(ctx, other, { closed: false })

  await role('anon')
  await assert.rejects(db.query("select public.excluir_conta('excluir minha conta')"), denied('42501'), 'anonymous cannot call it')
  await assert.rejects(db.query("select dataclub_private.excluir_conta('excluir minha conta')"), denied('42501'))

  await role('authenticated', owner)
  for (const phrase of [null, '', 'EXCLUIR', 'excluir minha conta ']) {
    await assert.rejects(db.query('select public.excluir_conta($1)', [phrase]), error => error.message === 'confirmation_required')
  }
  await db.exec('reset role')
  assert.equal(await count(db, 'pesquisas', 'where usuario_id=$1', [owner]), 1, 'nothing removed without the phrase')

  await role('authenticated', owner)
  await db.query("select public.excluir_conta('excluir minha conta')")
  await db.exec('reset role')
  assert.equal(Number((await db.query('select count(*)::int as n from auth.users where id=$1', [owner])).rows[0].n), 0)
  assert.equal(await count(db, 'pesquisas', 'where id=$1', [active]), 0, 'running collection removed with the account')
  assert.equal(await count(db, 'respostas_pesquisa', 'where pesquisa_id=$1', [active]), 0)
  assert.equal(Number((await db.query('select count(*)::int as n from auth.users where id=$1', [other])).rows[0].n), 1, 'other accounts untouched')
  assert.equal(await count(db, 'respostas_pesquisa', 'where pesquisa_id=$1', [otherResearch]), 3)
})
