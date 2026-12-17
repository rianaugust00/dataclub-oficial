import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { PGlite } from '@electric-sql/pglite'

// O cliente do Supabase não tem tipos: um nome de coluna ou de parâmetro errado só falharia em produção.
// Este teste aplica as migrações e confere, no código-fonte, as tabelas, colunas, funções e parâmetros usados.
const db = new PGlite()
await db.exec(`create role anon; create role authenticated; create schema auth; create table auth.users(id uuid primary key);
  create function auth.uid() returns uuid language sql stable as $$ select null::uuid $$;`)
const migrations = new URL('../supabase/migrations/', import.meta.url)
for (const file of (await readdir(migrations)).filter(f => f.endsWith('.sql')).sort()) await db.exec(await readFile(new URL(file, migrations), 'utf8'))

const columns = {}
for (const { table_name, column_name } of (await db.query("select table_name,column_name from information_schema.columns where table_schema='public'")).rows) (columns[table_name] ??= new Set()).add(column_name)
const functions = {}
for (const { proname, proargnames } of (await db.query("select p.proname, p.proargnames from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public'")).rows) functions[proname] = new Set(proargnames || [])

async function sources(dir) {
  const found = []
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) found.push(...await sources(path))
    else if (/\.(ts|tsx)$/.test(entry.name) && !path.includes('modules')) found.push(path)
  }
  return found
}
const files = await sources(fileURLToPath(new URL('../src/', import.meta.url)))
const code = new Map(await Promise.all(files.map(async file => [file, await readFile(file, 'utf8')])))

// Texto do objeto literal que começa em `open` (índice de "{"), até a chave que o fecha.
function objectAt(text, open) {
  let depth = 0
  for (let i = open; i < text.length; i++) {
    if (text[i] === '{') depth++
    else if (text[i] === '}' && --depth === 0) return text.slice(open, i + 1)
  }
  return ''
}

test('every table the app queries exists', () => {
  const tables = new Set()
  for (const text of code.values()) for (const [, table] of text.matchAll(/\.from\('([a-z_]+)'\)/g)) tables.add(table)
  assert.ok(tables.size >= 4, 'the scan finds the app tables: ' + [...tables])
  for (const table of tables) assert.ok(columns[table], `table "${table}" is queried but not created by the migrations`)
})

test('columns used in filters, orderings, selects and writes exist in the tables each file queries', () => {
  let checked = 0
  for (const [file, text] of code) {
    const tables = [...text.matchAll(/\.from\('([a-z_]+)'\)/g)].map(match => match[1])
    if (!tables.length) continue
    const allowed = new Set(tables.flatMap(table => [...(columns[table] || [])]))
    const used = []
    for (const [, column] of text.matchAll(/\.(?:eq|order|in|neq|gt|lt)\('([a-z_]+)'/g)) used.push(column)
    for (const [, list] of text.matchAll(/\.select\('([^'*]+)'\)/g)) for (const part of list.split(',')) used.push(part.trim().split(':').pop().trim())
    for (const [, method] of text.matchAll(/\.(update|insert|upsert)\(\{/g)) void method
    for (const match of text.matchAll(/\.(?:update|insert|upsert)\((\{)/g)) {
      const body = objectAt(text, match.index + match[0].length - 1)
      for (const [, key] of body.matchAll(/[{,]\s*([a-z_]+)\s*:/g)) used.push(key)
    }
    for (const column of used) { checked++; assert.ok(allowed.has(column), `${file}: column "${column}" is not in ${tables.join(', ')}`) }
  }
  assert.ok(checked > 40, `checked ${checked} column references`)
})

test('row properties with underscores read in the code are real columns', () => {
  const everything = new Set(Object.values(columns).flatMap(set => [...set]))
  // Chaves de retorno das funções e objetos internos que não são colunas.
  const ignored = new Set(['started_at', 'completed_at', 'response_count', 'include_text', 'is_test'])
  for (const [file, text] of code) {
    for (const [, name] of text.matchAll(/\b(?:data|research|saved|row)\??\.([a-z]+(?:_[a-z]+)+)\b/g)) {
      assert.ok(everything.has(name) || ignored.has(name), `${file}: "${name}" is not a column`)
    }
  }
})

test('every database function the app calls exists and receives only its declared parameters', () => {
  const called = new Set()
  for (const [file, text] of code) {
    for (const match of text.matchAll(/\.rpc\('([a-z_]+)'(?:,\s*(\{))?/g)) {
      const [, name, brace] = match
      called.add(name)
      assert.ok(functions[name], `${file}: function "${name}" does not exist in the migrations`)
      if (brace) {
        const params = [...objectAt(text, match.index + match[0].length - 1).matchAll(/\b(p_[a-z_]+)\s*:/g)].map(item => item[1])
        for (const param of params) assert.ok(functions[name].has(param), `${file}: ${name} has no parameter "${param}" (has ${[...functions[name]]})`)
        assert.equal(new Set(params).size, functions[name].size, `${file}: ${name} must receive all its parameters`)
      }
    }
  }
  assert.ok(called.size >= 8, 'the scan finds the RPC calls: ' + [...called])
})
