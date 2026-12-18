// Pesquisa de demonstração com um negócio fictício: roda a IA de verdade (cobra da chave em .env.local),
// mede o custo de cada operação e gera o SQL que coloca a pesquisa e as respostas no banco.
//   node --env-file=.env.local --import tsx scripts/demo-pesquisa.mjs preparar   (entrevista, criação, revisão)
//   node --env-file=.env.local --import tsx scripts/demo-pesquisa.mjs analisar   (respostas, análise, SQL)
// Cada etapa de IA fica guardada em scripts/demo/saida.json e não é refeita. Nunca imprime a chave.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import path from 'node:path'

const load = async file => {
  const mod = await import(pathToFileURL(path.join(process.cwd(), 'src/lib', file)).href)
  return mod.default ?? mod
}
const { generateInterview } = await load('interview-ai.ts')
const { generateQuestionnaire } = await load('questionnaire-ai.ts')
const { reviewQuestionnaireWithAI } = await load('questionnaire-review-ai.ts')
const { ANALYSIS_INSTRUCTIONS, ANALYSIS_SCHEMA } = await load('research-analysis-ai.ts')
const { buildAnalysisInput, parseAnalysisReport } = await load('research-analysis.ts')
const { analystFor, analysisGuidance } = await load('analysts.ts')
const { callClaudeJson, questionnaireModel, analysisModel } = await load('claude.ts')

const TOTAL = 40
const PRICES = { 'claude-opus-5-5': [4, 20], 'claude-sonnet-5-5': [2, 10] } // US$ por milhão de tokens (entrada, saída)
const type = 'Satisfação'
const objective = 'Entender a satisfação com atendimento, tempo de espera, preço e produtos'
const brief = {
  name: '[TESTE] Satisfação no Café Aurora', company: 'Café Aurora (fictício)',
  audience: 'Clientes que visitaram a cafeteria no último mês', region: 'Centro', target: TOTAL,
  context: 'Cafeteria de bairro, com fila no horário do almoço.', decisions: 'Decidir se vale contratar mais um atendente no almoço.',
}
const file = 'scripts/demo/saida.json'
mkdirSync('scripts/demo', { recursive: true })
const saved = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : { costs: {} }
const store = () => writeFileSync(file, JSON.stringify(saved, null, 2))

async function step(key, model, fn) {
  if (saved[key]) return saved[key]
  const started = Date.now()
  let usage
  try {
    saved[key] = await fn(value => { usage = value })
  } catch (error) {
    console.log(`${key}: FALHOU (${error.message}) tokens`, usage)
    process.exit(1)
  }
  const [input, output] = PRICES[model] || []
  saved.costs[key] = { model, seconds: Math.round((Date.now() - started) / 1000), ...usage, usd: usage && input ? Number(((usage.input * input + usage.output * output) / 1e6).toFixed(4)) : null }
  store()
  console.log(key, saved.costs[key])
  return saved[key]
}

const stage = process.argv[2]
if (!process.env.ANTHROPIC_API_KEY) throw new Error('ANTHROPIC_API_KEY ausente')

const interview = await step('entrevista', questionnaireModel(), onUsage => generateInterview(brief, type, objective, onUsage))
const answers = interview.map(item => ({
  question: item.question,
  answer: item.suggestions.slice(0, 2).join(', ') || 'A fila do almoço é a principal reclamação; queremos decidir se contratamos mais uma pessoa.',
}))
const questions = await step('criacao', questionnaireModel(), onUsage => generateQuestionnaire(brief, type, objective, onUsage, answers))
await step('revisao', questionnaireModel(), onUsage => reviewQuestionnaireWithAI(brief, type, objective, questions, onUsage))

if (stage === 'preparar') {
  for (const item of answers) console.log('ENTREVISTA:', item.question, '->', item.answer)
  questions.forEach((q, i) => console.log(`${i + 1}. [${q.type}${q.required ? '' : ', opcional'}] ${q.title} ${q.options.join(' | ')}`))
  process.exit(0)
}

// Respostas fictícias, sempre iguais para o mesmo questionário: espera e fila mal avaliadas, produto e equipe bem.
let seed = 42
const random = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648
const weighted = (items, weights) => {
  let mark = random() * weights.reduce((a, b) => a + b, 0)
  return items.find((_, i) => (mark -= weights[i]) < 0) ?? items.at(-1)
}
const optionWeight = (option, index) => /outr|não se aplica|nenhum|não sei|prefiro não/i.test(option) ? 0.3
  : /almoço|fila|espera|demor|11h|12h|13h/i.test(option) ? 6 : 4 / (index + 1)
const praise = ['O café é ótimo e a equipe é muito simpática.', 'Pão de queijo sempre quentinho.', 'Ambiente agradável, gosto de voltar.', 'Atendimento atencioso, mesmo com movimento.']
const problems = ['A fila no almoço é muito longa, quase desisti.', 'Demorou 25 minutos para sair o meu pedido.', 'Só tinha um atendente no caixa na hora do almoço.', 'Faltam mesas nos horários de pico.']
const ideas = ['Coloquem mais uma pessoa no caixa no almoço.', 'Deixem pedir pelo celular para só retirar.', 'Um combo de almoço já pronto agilizaria.', 'Separem a fila de quem só quer um café.', 'Poderiam ter mais opções sem lactose.']
const rows = Array.from({ length: TOTAL }, () => {
  const mood = random() - 0.5
  const row = {}
  for (const q of questions) {
    if (!q.required && random() < (q.type === 'text' ? 0.45 : 0.1)) continue
    if (q.type === 'text') {
      const pool = /melhor|mudar|mudaria|sugest|poderia/i.test(q.title) ? [...ideas, ...problems] : [...praise, ...problems]
      row[q.id] = pool[Math.floor(random() * pool.length)]
    } else if (q.type === 'scale') {
      const base = /espera|fila|demor|tempo|rapidez|agilidade/i.test(q.title) ? 2.4 : /preço|valor|custo/i.test(q.title) ? 3.3 : 4.3
      row[q.id] = Math.min(5, Math.max(1, Math.round(base + mood * 2 + (random() - 0.5) * 1.6)))
    } else if (q.type === 'single') {
      row[q.id] = weighted(q.options, q.options.map(optionWeight))
    } else {
      const first = weighted(q.options, q.options.map(optionWeight))
      const second = random() < 0.6 ? weighted(q.options, q.options.map(optionWeight)) : first
      row[q.id] = [...new Set([first, second])]
    }
  }
  return { answers: row }
})
const results = {
  total: rows.length,
  questions: Object.fromEntries(questions.map(q => {
    const values = rows.map(row => row.answers[q.id]).filter(value => value !== undefined)
    const labels = q.type === 'scale' ? ['1', '2', '3', '4', '5'] : q.options
    return [q.id, { answered: values.length, counts: q.type === 'text' ? [] : labels.map(label => ({ label, count: values.filter(v => Array.isArray(v) ? v.includes(label) : String(v) === label).length })) }]
  })),
}
const input = buildAnalysisInput(questions, results, rows, objective, brief.decisions, true, true)
// Mesmos parâmetros de generateResearchAnalysis, mas guardando a resposta antes da validação.
const raw = await step('analise', analysisModel(), onUsage => callClaudeJson({
  model: analysisModel(), system: ANALYSIS_INSTRUCTIONS + '\n\n' + analysisGuidance(analystFor(type)), input,
  schema: ANALYSIS_SCHEMA, maxTokens: 24000, effort: 'high', timeoutMs: 80000, onUsage,
}))
const sizes = (items, ...keys) => items.map(item => keys.map(key => `${key}=${item[key].length}`).join(' ')).join('; ')
console.log('resumo', raw.summary.length, '| achados', raw.findings.length, sizes(raw.findings, 'title', 'interpretation', 'evidenceIds'))
console.log('temas', raw.themes.length, sizes(raw.themes, 'theme', 'evidenceIds'))
console.log('recomendações', raw.recommendations.length, sizes(raw.recommendations, 'action', 'rationale', 'evidenceIds'))
console.log('limitações', raw.limitations.length, raw.limitations.map(item => item.length).join(','))
const report = parseAnalysisReport(raw, input.evidence)

const json = value => {
  const text = JSON.stringify(value)
  if (text.includes('$j$')) throw new Error('conteúdo inesperado')
  return `$j$${text}$j$::jsonb`
}
const text = value => `'${String(value).replaceAll("'", "''")}'`
const cost = saved.costs.analise
writeFileSync('scripts/demo/pesquisa_ficticia.sql', `-- Pesquisa de demonstração (dados fictícios). Troque SEU_EMAIL pelo e-mail da conta que vai ver o dashboard
-- e execute no SQL Editor. Cria, publica, responde, encerra e grava a análise. Para apagar, use o botão Excluir no app.
do $seed$
declare uid uuid; pid uuid := 'da7ac1ab-0000-4000-8000-000000000001'; token uuid; item jsonb; claim jsonb;
begin
  select id into uid from auth.users where email = 'SEU_EMAIL';
  if uid is null then raise exception 'usuario_nao_encontrado'; end if;
  if exists(select 1 from public.pesquisas where id = pid) then raise exception 'demonstracao_ja_existe'; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  insert into public.pesquisas(id, usuario_id, tipo, objetivo, nome, empresa, publico, regiao, meta_respostas, contexto, decisoes, perguntas, status, fim_em)
  values (pid, uid, ${text(type)}, ${text(objective)}, ${text(brief.name)}, ${text(brief.company)}, ${text(brief.audience)}, ${text(brief.region)}, ${TOTAL}, ${text(brief.context)}, ${text(brief.decisions)}, ${json(questions)}, 'configuracao', now() + interval '1 day');
  token := dataclub_private.publicar_pesquisa(pid, (select revisao from public.pesquisas where id = pid));
  for item in select value from jsonb_array_elements(${json(rows.map(row => row.answers))}) loop
    perform dataclub_private.enviar_resposta(token, gen_random_uuid(), item);
  end loop;
  perform dataclub_private.encerrar_pesquisa(pid);
  claim := dataclub_private.iniciar_analise(pid, true, true, ${text(cost.model)});
  if not dataclub_private.concluir_analise(pid, (claim->>'execucao')::uuid, ${json(report)}, ${json(input.evidence)}, ${json(input.coverage)}, ${text(cost.model)}) then
    raise exception 'analise_nao_gravada';
  end if;
  update public.usos_ia set tokens_entrada = ${Number(cost.input)}, tokens_saida = ${Number(cost.output)} where id = (claim->>'uso')::uuid;
end $seed$;
`)
console.log('total US$', Object.values(saved.costs).reduce((sum, item) => sum + (item.usd || 0), 0).toFixed(4))
