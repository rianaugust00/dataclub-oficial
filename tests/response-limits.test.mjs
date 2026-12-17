import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import { PGlite } from '@electric-sql/pglite'

// A coleta pública é anônima: qualquer pessoa com o link chama enviar_resposta.
// A migração 20261217000100 limita o ritmo (120/min) e o volume (10.000) por pesquisa.
test('public collection is throttled per research and retries of recorded submissions still succeed', async () => {
  const db = new PGlite()
  const owner = randomUUID(), id = randomUUID(), other = randomUUID()
  const question = { id: randomUUID(), title: 'Nota', type: 'scale', required: true, options: [] }
  const answers = { [question.id]: 5 }
  const role = async (name, user = '') => { await db.exec('reset role; set role ' + name); await db.query("select set_config('request.jwt.claim.sub',$1,false)", [user]) }
  const sendFails = async (token, code) => assert.rejects(db.query('select public.enviar_resposta($1,$2,$3)', [token, randomUUID(), JSON.stringify(answers)]), error => error.code === 'P0001' && error.message === code)
  try {
    await db.exec(`create role anon; create role authenticated; create schema auth; create table auth.users(id uuid primary key);
      create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
      grant usage on schema auth to anon,authenticated; grant execute on function auth.uid() to anon,authenticated;`)
    await db.query('insert into auth.users values($1),($2)', [owner, other])
    const migrations = new URL('../supabase/migrations/', import.meta.url)
    for (const file of (await readdir(migrations)).filter(f => f.endsWith('.sql')).sort()) await db.exec(await readFile(new URL(file, migrations), 'utf8'))

    await role('authenticated', owner)
    await db.query('insert into public.pesquisas(id,usuario_id,tipo,objetivo) values($1,$2,$3,$4)', [id, owner, 'Satisfação', 'Objetivo'])
    await db.query(`update public.pesquisas set nome='Limites',publico='Todos',perguntas=$2,status='configuracao',fim_em=clock_timestamp()+interval '1 day',inicio_modo='imediato' where id=$1`, [id, JSON.stringify([question])])
    const token = (await db.query('select public.publicar_pesquisa($1,1) as token', [id])).rows[0].token

    // Preenche o último minuto até o limite, como o administrador do banco (sem passar pela função).
    await db.exec('reset role')
    await db.query(`insert into public.respostas_pesquisa(pesquisa_id,envio_id,respostas) select $1, gen_random_uuid(), $2::jsonb from generate_series(1,119)`, [id, JSON.stringify(answers)])

    await role('anon')
    // A resposta 120 ainda entra; a 121 no mesmo minuto é recusada.
    const receipt = (await db.query('select public.enviar_resposta($1,$2,$3) as id', [token, randomUUID(), JSON.stringify(answers)])).rows[0].id
    assert.ok(receipt)
    await sendFails(token, 'rate_limited')

    // Reenviar um envio que já foi registrado devolve o recibo, mesmo com o limite ativo (retentativa de rede).
    const known = randomUUID()
    await db.exec('reset role')
    const stored = (await db.query('insert into public.respostas_pesquisa(pesquisa_id,envio_id,respostas) values($1,$2,$3) returning id', [id, known, JSON.stringify(answers)])).rows[0].id
    await role('anon')
    assert.equal((await db.query('select public.enviar_resposta($1,$2,$3) as id', [token, known, JSON.stringify(answers)])).rows[0].id, stored)

    // Depois que o minuto passa, a coleta volta ao normal.
    await db.exec(`reset role; update public.respostas_pesquisa set criado_em=clock_timestamp()-interval '2 minutes' where pesquisa_id='${id}'`)
    await role('anon')
    assert.ok((await db.query('select public.enviar_resposta($1,$2,$3) as id', [token, randomUUID(), JSON.stringify(answers)])).rows[0].id)

    // Limite de volume: 10.000 respostas por pesquisa (todas antigas, para não acionar o limite de ritmo).
    await db.exec('reset role')
    const have = Number((await db.query('select count(*) as n from public.respostas_pesquisa where pesquisa_id=$1', [id])).rows[0].n)
    await db.query(`insert into public.respostas_pesquisa(pesquisa_id,envio_id,respostas,criado_em) select $1, gen_random_uuid(), $2::jsonb, clock_timestamp()-interval '1 day' from generate_series(1,$3::int)`, [id, JSON.stringify(answers), 10000 - have])
    await role('anon')
    await sendFails(token, 'response_limit')
  } finally { await db.close() }
})
