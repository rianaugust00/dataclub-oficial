import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'

test('migrations preserve drafts, enforce ownership, validate questions and limit AI usage', async () => {
  const db = new PGlite()
  const a = '00000000-0000-4000-8000-000000000001'
  const b = '00000000-0000-4000-8000-000000000002'
  const id = '10000000-0000-4000-8000-000000000001'
  try {
    await db.exec(`
      create role anon; create role authenticated;
      create schema auth;
      create table auth.users (id uuid primary key);
      create function auth.uid() returns uuid language sql stable as $$
        select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
      $$;
      grant usage on schema auth to authenticated, anon;
      grant execute on function auth.uid() to authenticated, anon;
      insert into auth.users values ('${a}'), ('${b}');
    `)
    await db.exec(await readFile(new URL('../supabase/migrations/202610010001_create_research.sql', import.meta.url), 'utf8'))
    await db.query('insert into public.pesquisas (id,user_id,tipo,objetivo) values ($1,$2,$3,$4)', [id,a,'Satisfação','Entender a experiência'])
    await db.exec(await readFile(new URL('../supabase/migrations/20261001170336_research_questionnaire_workspace.sql', import.meta.url), 'utf8'))
    await db.exec(await readFile(new URL('../supabase/migrations/20261001180607_research_configuration.sql', import.meta.url), 'utf8'))
    const original = await db.query('select revision,perguntas,objetivo from public.pesquisas')
    assert.equal(original.rows[0].revision, 0)
    assert.deepEqual(original.rows[0].perguntas, [])
    assert.equal(original.rows[0].objetivo, 'Entender a experiência')
    await db.exec("set role anon")
    await assert.rejects(db.query('select * from public.pesquisas'), error => error.code === '42501')
    await db.exec("reset role; set role authenticated")
    await db.query("select set_config('request.jwt.claim.sub',$1,false)", [a])
    const question = { id, title: 'Como você avalia sua experiência?', type: 'scale', required: true, options: [] }
    const update = await db.query('update public.pesquisas set nome=$1,perguntas=$2,status=$3 where id=$4 and revision=0 returning revision', ['Pesquisa',JSON.stringify([question]),'questionario',id])
    assert.equal(update.rows[0].revision, 1)
    const configured = await db.query(`update public.pesquisas set status='configuracao', inicio_modo='scheduled', inicio_em=$1, fim_em=$2, meta_respostas=300 where id=$3 and revision=1 returning revision`, ['2026-10-10T11:00:00Z', '2026-10-20T21:00:00Z', id])
    assert.equal(configured.rows[0].revision, 2)
    const restored = (await db.query('select * from public.pesquisas where id=$1', [id])).rows[0]
    assert.equal(restored.status, 'configuracao')
    assert.equal(restored.meta_respostas, 300)
    assert.equal(restored.recompensa, 'none')
    assert.equal(new Date(restored.inicio_em).toISOString(), '2026-10-10T11:00:00.000Z')
    assert.deepEqual(restored.perguntas, [question])
    await assert.rejects(db.query("update public.pesquisas set fim_em=inicio_em where id=$1", [id]), error => error.code === '23514')
    await assert.rejects(db.query("update public.pesquisas set inicio_modo='immediate' where id=$1", [id]), error => error.code === '23514')
    await assert.rejects(db.query("update public.pesquisas set recompensa='coupon' where id=$1", [id]), error => error.code === '23514')
    await assert.rejects(db.query("update public.pesquisas set fim_em='infinity' where id=$1", [id]), error => error.code === '23514')
    await db.query("update public.pesquisas set inicio_modo='immediate', inicio_em=null, fim_em=null where id=$1", [id])
    const stale = await db.query("update public.pesquisas set nome='Stale' where id=$1 and revision=0 returning revision", [id])
    assert.equal(stale.rows.length, 0)
    await assert.rejects(db.query('update public.pesquisas set revision=100 where id=$1',[id]), error => error.code === '42501')
    await assert.rejects(db.query('update public.pesquisas set user_id=$1 where id=$2',[b,id]), error => error.code === '42501')
    await assert.rejects(db.query("update public.pesquisas set status='ativa' where id=$1",[id]), error => error.code === '23514')
    await assert.rejects(db.query('update public.pesquisas set perguntas=$1 where id=$2',[JSON.stringify([{ ...question, type: 'html' }]),id]), error => error.code === '23514')
    for (let i=0;i<10;i++) await db.query('insert into public.research_ai_requests (user_id) values ($1)',[a])
    await assert.rejects(db.query('insert into public.research_ai_requests (user_id) values ($1)',[a]), error => error.code === 'P0001')
    await assert.rejects(db.query('delete from public.research_ai_requests'), error => error.code === '42501')
    await db.query("select set_config('request.jwt.claim.sub',$1,false)", [b])
    assert.equal((await db.query('select * from public.pesquisas')).rows.length,0)
    assert.equal((await db.query("update public.pesquisas set nome='Other account' where id=$1 returning id",[id])).rows.length,0)
    assert.equal((await db.query("update public.pesquisas set fim_em='2026-11-01T12:00:00Z', status='configuracao' where id=$1 returning id",[id])).rows.length,0)
    await assert.rejects(db.query('insert into public.pesquisas (id,user_id,tipo,objetivo) values (gen_random_uuid(),$1,$2,$3)',[a,'Satisfação','Forbidden']), error => error.code === '42501')
    assert.equal((await db.query('select * from public.research_ai_requests')).rows.length,0)
    await db.query('insert into public.research_ai_requests (user_id) values ($1)',[b])
  } finally { await db.close() }
})
