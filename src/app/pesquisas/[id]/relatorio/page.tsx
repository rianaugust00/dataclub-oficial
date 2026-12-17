import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { UUID_PATTERN } from '@/lib/research-draft'
import { logServerError } from '@/lib/errors'
import { collectionState, type ResearchResults } from '@/lib/publication'
import { parseQuestions } from '@/lib/questionnaire'
import { rewardFromRow } from '@/lib/research-configuration'
import ReportDocument from './report-document'
import PrintButton from './print-button'
import ui from '@/components/forms.module.css'
import css from './report.module.css'
import workspace from '../workspace.module.css'

export const metadata = { title: 'Relatório | DataClub' }

export default async function ReportPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!UUID_PATTERN.test(id)) notFound()
  const client = await createClient()
  const { data: { user } } = await client.auth.getUser()
  if (!user) redirect('/login')
  const { data: research, error } = await client.from('pesquisas').select('*').eq('id', id).eq('usuario_id', user.id).maybeSingle()
  if (error) { logServerError('pagina.relatorio', error, { pesquisa: id }); return <p role="alert">Não foi possível carregar o relatório.</p> }
  if (!research) notFound()
  // O relatório descreve o conjunto final de respostas.
  if (collectionState(research) !== 'closed') redirect('/pesquisas/' + id + '/resultados')
  const { data: results, error: resultsError } = await client.rpc('resultados_pesquisa', { p_id: id })
  if (resultsError || !results) { logServerError('pagina.relatorio.calcular', resultsError, { pesquisa: id }); return <p role="alert">Não foi possível calcular os resultados. Tente novamente.</p> }
  const { data: analysis, error: analysisError } = await client.from('analises_pesquisa')
    .select('status,completed_at:concluida_em,response_count:total_respostas,is_test:eh_teste,report:relatorio,evidence:evidencias')
    .eq('pesquisa_id', id).eq('usuario_id', user.id).maybeSingle()
  if (analysisError) { logServerError('pagina.relatorio.analise', analysisError, { pesquisa: id }); return <p role="alert">Não foi possível carregar a análise. Atualize a página.</p> }
  const reward = rewardFromRow(research).rewardDetails
  return <div className={ui.editor}>
    <div className={css.actions}><Link className={workspace.outline} href={'/pesquisas/' + id + '/resultados'}>← Voltar aos resultados</Link><PrintButton /></div>
    <ReportDocument
      research={{
        name: research.nome, type: research.tipo, objective: research.objetivo, decisions: research.decisoes, company: research.empresa,
        audience: research.publico, region: research.regiao, startsAt: research.inicio_em || research.publicada_em,
        endsAt: research.encerrada_em || research.fim_em, target: research.meta_respostas, reward: reward?.name ?? '',
      }}
      questions={parseQuestions(research.perguntas) || []}
      results={results as ResearchResults}
      analysis={analysis?.status === 'pronta' && analysis.report ? {
        report: analysis.report, evidence: analysis.evidence || [], responseCount: analysis.response_count, completedAt: analysis.completed_at, isTest: analysis.is_test,
      } : null}
    />
  </div>
}
