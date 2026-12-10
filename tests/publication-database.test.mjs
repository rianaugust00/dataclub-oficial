import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import { PGlite } from '@electric-sql/pglite'

test('publication, anonymous collection, owner results and immutable published research', async () => {
  const db = new PGlite()
  const owner = randomUUID(), other = randomUUID(), id = randomUUID()
  const qs = ['single','multiple','scale','text','text'].map((type,i) => ({ id: randomUUID(), title: 'Pergunta ' + i, type, required: i < 4, options: type==='single'||type==='multiple' ? ['A','B'] : [] }))
  const answers = { [qs[0].id]: 'A', [qs[1].id]: ['A','B'], [qs[2].id]: 4, [qs[3].id]: 'Muito bom' }
  const denied = code => error => error.code === code
  async function role(name, user = '') { await db.exec('reset role; set role ' + name); await db.query("select set_config('request.jwt.claim.sub',$1,false)", [user]) }
  async function seed(newId, scheduled = false, seconds = 86400) {
    await role('authenticated', owner)
    await db.query('insert into public.pesquisas(id,user_id,tipo,objetivo) values($1,$2,$3,$4)', [newId,owner,'Satisfação','Objetivo privado'])
    await db.query(`update public.pesquisas set nome='Pesquisa pública',publico='Público privado',contexto='Segredo interno',perguntas=$2,status='configuracao',fim_em=clock_timestamp()+($3 * interval '1 second'),inicio_modo=$4,inicio_em=case when $4='scheduled' then clock_timestamp()+interval '1 hour' else null end where id=$1`, [newId,JSON.stringify(qs),seconds,scheduled?'scheduled':'immediate'])
  }
  try {
    await db.exec(`create role anon; create role authenticated; create schema auth; create table auth.users(id uuid primary key);
      create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
      grant usage on schema auth to anon,authenticated; grant execute on function auth.uid() to anon,authenticated;`)
    await db.query('insert into auth.users values($1),($2)', [owner,other])
    const migrations = new URL('../supabase/migrations/', import.meta.url)
    for (const file of (await readdir(migrations)).filter(f=>f.endsWith('.sql')).sort()) await db.exec(await readFile(new URL(file,migrations),'utf8'))
    await seed(id)
    assert.equal((await db.query('select public.public_research($1) as result',[randomUUID()])).rows[0].result,null)
    await assert.rejects(db.query('select public.publish_research($1,0)',[id]), denied('P0001'))
    await role('authenticated',other)
    await assert.rejects(db.query('select public.publish_research($1,1)',[id]), denied('42501'))
    await role('authenticated',owner)
    const token = (await db.query('select public.publish_research($1,1) as token',[id])).rows[0].token
    assert.equal((await db.query('select public.publish_research($1,1) as token',[id])).rows[0].token,token)
    for (const assignment of ["nome='Changed'", "objetivo='Changed'", "perguntas='[]'::jsonb", "meta_respostas=99", "status='configuracao'", "fim_em=fim_em+interval '1 day'", "inicio_modo='scheduled',inicio_em=now()+interval '1 hour'", "publico='Changed'"]) {
      await assert.rejects(db.query('update public.pesquisas set '+assignment+' where id=$1',[id]), denied('P0001'))
    }
    await assert.rejects(db.query('update public.pesquisas set published_at=null where id=$1',[id]),denied('42501'))
    await assert.rejects(db.query('update public.pesquisas set closed_at=now() where id=$1',[id]),denied('42501'))
    await role('anon')
    await assert.rejects(db.query('select * from public.pesquisas'),denied('42501'))
    await assert.rejects(db.query('select * from public.research_responses'),denied('42501'))
    await assert.rejects(db.query('select public.close_research($1)',[id]),denied('42501'))
    const projection = (await db.query('select public.public_research($1) as result',[token])).rows[0].result
    assert.deepEqual(Object.keys(projection).sort(),['endsAt','name','questions','startsAt','state'])
    assert.equal(projection.state,'active'); assert.deepEqual(projection.questions,qs)
    assert.equal(JSON.stringify(projection).includes('privado'),false)
    const submission = randomUUID()
    const receipt = (await db.query('select public.submit_response($1,$2,$3) as id',[token,submission,JSON.stringify(answers)])).rows[0].id
    assert.equal((await db.query('select public.submit_response($1,$2,$3) as id',[token,submission,JSON.stringify(answers)])).rows[0].id,receipt)
    for (const invalid of [
      {}, { ...answers, [randomUUID()]:'extra' }, { ...answers,[qs[0].id]:'C' },
      { ...answers,[qs[1].id]:['A','A'] }, { ...answers,[qs[1].id]:[] }, { ...answers,[qs[1].id]:['C'] },
      { ...answers,[qs[2].id]:'4' }, { ...answers,[qs[2].id]:6 }, { ...answers,[qs[2].id]:2.5 },
      { ...answers,[qs[3].id]:' ' }, { ...answers,[qs[3].id]:null }, { ...answers,[qs[3].id]:'x'.repeat(2001) },
    ]) await assert.rejects(db.query('select public.submit_response($1,$2,$3)',[token,randomUUID(),JSON.stringify(invalid)]),denied('P0001'))
    await assert.rejects(db.query('insert into public.research_responses(research_id,submission_id,answers) values($1,$2,$3)',[id,randomUUID(),'{}']),denied('42501'))
    for(let n=0;n<24;n++) await db.query('select public.submit_response($1,$2,$3)',[token,randomUUID(),JSON.stringify(answers)])
    await role('authenticated',other)
    assert.equal((await db.query('select * from public.research_responses')).rows.length,0)
    await assert.rejects(db.query('select public.research_results($1)',[id]),denied('42501'))
    await assert.rejects(db.query('select public.close_research($1)',[id]),denied('42501'))
    await assert.rejects(db.query('select public.duplicate_research($1,$2)',[id,randomUUID()]),denied('42501'))
    await role('authenticated',owner)
    const results = (await db.query('select public.research_results($1) as result',[id])).rows[0].result
    await assert.rejects(db.query('select public.begin_analysis($1,true,true)',[id]),error=>error.message==='not_closed')
    assert.equal(results.total,25)
    assert.equal(results.questions[qs[0].id].answered,25)
    assert.deepEqual(results.questions[qs[1].id].counts,[{label:'A',count:25},{label:'B',count:25}])
    assert.equal(results.questions[qs[4].id].answered,0)
    await assert.rejects(db.query('update public.research_responses set answers=\'{}\''),denied('42501'))
    await assert.rejects(db.query('delete from public.research_responses'),denied('42501'))
    const copy = randomUUID()
    await db.query('select public.duplicate_research($1,$2)',[id,copy])
    await db.query('select public.duplicate_research($1,$2)',[id,copy])
    const copied = (await db.query('select * from public.pesquisas where id=$1',[copy])).rows[0]
    assert.equal(copied.published_at,null); assert.equal(copied.public_token,null); assert.equal(copied.fim_em,null)
    assert.deepEqual(copied.perguntas,qs)
    await db.query("update public.pesquisas set nome='Editable copy' where id=$1",[copy])
    assert.equal((await db.query('select count(*)::int as n from public.research_responses where research_id=$1',[copy])).rows[0].n,0)
    await db.query('select public.close_research($1)',[id])
    await db.query('select public.close_research($1)',[id])
    const claim=(await db.query('select public.begin_analysis($1,true,true) as a',[id])).rows[0].a
    assert.equal(claim.status,'started'); assert.equal(claim.count,25)
    assert.equal((await db.query('select public.begin_analysis($1,true,true) as a',[id])).rows[0].a.status,'busy')
    assert.equal((await db.query('select count(*)::int as n from public.research_ai_requests')).rows[0].n,1)
    await assert.rejects(db.query("update public.research_analyses set report='{}'"),denied('42501'))
    await role('authenticated',other)
    assert.equal((await db.query('select * from public.research_analyses')).rows.length,0)
    await assert.rejects(db.query('select public.begin_analysis($1,true,true)',[id]),denied('42501'))
    assert.equal((await db.query('select public.finish_analysis($1,$2,$3,$4,$5,$6) as ok',[id,claim.run,'{}','[]','{}','test'])).rows[0].ok,false)
    await role('authenticated',owner)
    assert.equal((await db.query('select public.finish_analysis($1,$2,null,null,null,$3) as ok',[id,claim.run,'test'])).rows[0].ok,true)
    const retry=(await db.query('select public.begin_analysis($1,true,true) as a',[id])).rows[0].a
    assert.notEqual(retry.run,claim.run)
    assert.equal((await db.query('select public.finish_analysis($1,$2,$3,$4,$5,$6) as ok',[id,claim.run,'{}','[]','{}','test'])).rows[0].ok,false)
    assert.equal((await db.query('select public.finish_analysis($1,$2,$3,$4,$5,$6) as ok',[id,retry.run,'{"summary":"saved"}','[]','{}','test'])).rows[0].ok,true)
    assert.equal((await db.query('select public.begin_analysis($1,false,false) as a',[id])).rows[0].a.status,'ready')
    assert.equal((await db.query('select count(*)::int as n from public.research_ai_requests')).rows[0].n,2)
    assert.equal((await db.query('select report from public.research_analyses where research_id=$1',[id])).rows[0].report.summary,'saved')
    await role('anon')
    await assert.rejects(db.query('select * from public.research_analyses'),denied('42501'))
    await assert.rejects(db.query('select public.begin_analysis($1,true,true)',[id]),denied('42501'))
    assert.equal((await db.query('select public.public_research($1) as r',[token])).rows[0].r.state,'closed')
    assert.equal((await db.query('select public.public_research($1) as r',[token])).rows[0].r.questions.length,0)
    await assert.rejects(db.query('select public.submit_response($1,$2,$3)',[token,randomUUID(),JSON.stringify(answers)]),denied('P0001'))
    assert.equal((await db.query('select public.submit_response($1,$2,$3) as id',[token,submission,JSON.stringify(answers)])).rows[0].id,receipt)
    const future = randomUUID(); await seed(future,true)
    const futureToken = (await db.query('select public.publish_research($1,1) as token',[future])).rows[0].token
    await role('anon')
    const scheduled = (await db.query('select public.public_research($1) as r',[futureToken])).rows[0].r
    assert.equal(scheduled.state,'scheduled'); assert.deepEqual(scheduled.questions,[])
    await assert.rejects(db.query('select public.submit_response($1,$2,$3)',[futureToken,randomUUID(),JSON.stringify(answers)]),denied('P0001'))
    const invalid = randomUUID(); await seed(invalid)
    await db.query("update public.pesquisas set perguntas='[]' where id=$1",[invalid])
    await assert.rejects(db.query('select public.publish_research($1,2)',[invalid]),denied('P0001'))
    // Time alone closes collection; no cron or dashboard visit is required.
    const expiring = randomUUID(); await seed(expiring, false, 1)
    const expiringToken = (await db.query('select public.publish_research($1,1) as token',[expiring])).rows[0].token
    await new Promise(resolve => setTimeout(resolve, 1100))
    await role('anon')
    assert.equal((await db.query('select public.public_research($1) as r',[expiringToken])).rows[0].r.state,'closed')
    await assert.rejects(db.query('select public.submit_response($1,$2,$3)',[expiringToken,randomUUID(),JSON.stringify(answers)]),denied('P0001'))
    // Deletion is owner-only; both active and scheduled surveys must first close.
    await assert.rejects(db.query('select public.delete_research($1)',[id]),denied('42501'))
    await role('authenticated',other)
    await assert.rejects(db.query('select public.delete_research($1)',[id]),denied('42501'))
    await role('authenticated',owner)
    await assert.rejects(db.query('delete from public.pesquisas where id=$1',[copy]),denied('42501'))
    await assert.rejects(db.query('select public.delete_research($1)',[future]),error=>error.message==='close_before_delete')
    const active = randomUUID(); await seed(active)
    const activeToken = (await db.query('select public.publish_research($1,1) as token',[active])).rows[0].token
    await db.query('select public.submit_response($1,$2,$3)',[activeToken,randomUUID(),JSON.stringify(answers)])
    await assert.rejects(db.query('select public.delete_research($1)',[active]),error=>error.message==='close_before_delete')
    assert.equal((await db.query('select count(*)::int as n from public.research_responses where research_id=$1',[active])).rows[0].n,1)
    await db.query('select public.delete_research($1)',[copy])
    assert.equal((await db.query('select id from public.pesquisas where id=$1',[copy])).rows.length,0)
    const draftId = randomUUID()
    await db.query('insert into public.pesquisas(id,user_id,tipo,objetivo) values($1,$2,$3,$4)',[draftId,owner,'Satisfação','Rascunho para excluir'])
    await db.query('select public.delete_research($1)',[draftId])
    assert.equal((await db.query('select id from public.pesquisas where id=$1',[draftId])).rows.length,0)
    await db.query('select public.delete_research($1)',[id])
    assert.equal((await db.query('select * from public.research_analyses where research_id=$1',[id])).rows.length,0)
    assert.equal((await db.query('select id from public.research_responses where research_id=$1',[id])).rows.length,0)
    await assert.rejects(db.query('select public.begin_analysis($1,false,true)',[expiring]),error=>error.message==='no_responses')
    await db.query('select public.delete_research($1)',[expiring])
    await db.query('select public.close_research($1)',[active])
    await db.query('select public.delete_research($1)',[active])
    assert.equal((await db.query('select id from public.research_responses where research_id=$1',[active])).rows.length,0)
    assert.equal((await db.query('select id from public.pesquisas where id=$1',[future])).rows.length,1)
    await role('anon')
    assert.equal((await db.query('select public.public_research($1) as r',[token])).rows[0].r,null)
  } finally { await db.close() }
})
