import { notFound, redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getSessionUser } from '@/lib/supabase/session'
import { UUID_PATTERN } from '@/lib/research-draft'
import { logServerError } from '@/lib/errors'
import ResearchEditor from './research-editor'
import { claudeConfigured } from '@/lib/claude'
import { EMPTY_BRIEF, parseQuestions } from '@/lib/questionnaire'
import { EMPTY_CONFIGURATION, rewardFromRow, startModeFromDb, toConfigurationTime } from '@/lib/research-configuration'

export default async function ResearchDetail({ params }: { params: Promise<{ id: string }> }) {
  const supabase = await createClient()
  const user = await getSessionUser()
  if (!user) redirect('/login')
  const { id } = await params
  if (!UUID_PATTERN.test(id)) notFound()
  const { data, error } = await supabase.from('pesquisas').select('*')
    .eq('id', id).eq('usuario_id', user.id).maybeSingle()
  if (error) logServerError('pagina.editor', error, { pesquisa: id })
  if (error) return <p role="alert">Não foi possível carregar a pesquisa. Atualize a página para tentar novamente.</p>
  if (!data) notFound()
  if (data.publicada_em) redirect('/pesquisas/' + id + '/respostas')
  if (data.revisao === undefined || data.token_publico === undefined || data.inicio_modo === undefined) logServerError('pagina.editor.esquema', 'colunas ausentes: migração não aplicada', { pesquisa: id })
  if (data.revisao === undefined) return <p role="alert">Esta função está temporariamente indisponível. Seu rascunho está preservado; tente novamente mais tarde.</p>
  return <ResearchEditor key={user.id + ':' + data.id} userId={user.id} publicationAvailable={data.token_publico !== undefined} configurationAvailable={data.inicio_modo !== undefined} rewardsAvailable={data.recompensa_nome !== undefined} aiAvailable={claudeConfigured()} initial={{
    id: data.id, type: data.tipo, objective: data.objetivo, revision: data.revisao,
    step: data.status === 'configuracao' ? 'configuracao' : data.status === 'questionario' ? 'questionario' : 'rascunho',
    configuration: { ...EMPTY_CONFIGURATION, startMode: startModeFromDb(data.inicio_modo), startsAt: toConfigurationTime(data.inicio_em), endsAt: toConfigurationTime(data.fim_em), ...rewardFromRow(data) },
    brief: { ...EMPTY_BRIEF, name: data.nome, company: data.empresa, audience: data.publico, region: data.regiao, target: data.meta_respostas, context: data.contexto, decisions: data.decisoes },
    questions: parseQuestions(data.perguntas) || [],
  }} />
}
