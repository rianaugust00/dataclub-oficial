import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getSessionUser } from '@/lib/supabase/session'
import { UUID_PATTERN } from '@/lib/research-draft'
import { logServerError } from '@/lib/errors'
import { collectionState, type ResearchResults } from '@/lib/publication'
import { parseQuestions } from '@/lib/questionnaire'
import { rewardFromRow } from '@/lib/research-configuration'
import ReportDocument from './report-document'
import PrintButton from './print-button'
import css from './report.module.css'
import workspace from '../workspace.module.css'

export const metadata = { title: 'Relatório | DataClub' }

export default async function ReportPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ imprimir?: string }> }) {
  const { id } = await params
  const { imprimir } = await searchParams
  if (!UUID_PATTERN.test(id)) notFound()
  const client = await createClient()
  const user = await getSessionUser()
  if (!user) redirect('/login')
  // Consultas independentes: rodam juntas, uma ida ao banco só.
  const [{ data: research, error }, { data: results, error: resultsError }, { data: analysis, error: analysisError }] = await Promise.all([
    client.from('pesquisas').select('*').eq('id', id).eq('usuario_id', user.id).maybeSingle(),
    client.rpc('resultados_pesquisa', { p_id: id }),
    client.from('analises_pesquisa')
      .select('status,completed_at:concluida_em,response_count:total_respostas,is_test:eh_teste,report:relatorio,evidence:evidencias,coverage:cobertura')
      .eq('pesquisa_id', id).eq('usuario_id', user.id).maybeSingle(),
  ])
  if (error) { logServerError('pagina.relatorio', error, { pesquisa: id }); return <p role="alert">Não foi possível carregar o relatório.</p> }
  if (!research) notFound()
  // O relatório descreve o conjunto final de respostas.
  if (collectionState(research) !== 'closed') redirect('/pesquisas/' + id + '/resultados')
  if (resultsError || !results) { logServerError('pagina.relatorio.calcular', resultsError, { pesquisa: id }); return <p role="alert">Não foi possível calcular os resultados. Tente novamente.</p> }
  if (analysisError) { logServerError('pagina.relatorio.analise', analysisError, { pesquisa: id }); return <p role="alert">Não foi possível carregar a análise. Atualize a página.</p> }
  const reward = rewardFromRow(research).rewardDetails
  const ready = analysis?.status === 'pronta' && !!analysis.report
  return <div className={css.page}>
    <div className={css.actions}><Link className={workspace.outline} href={'/pesquisas/' + id + '/resultados'}>← Voltar aos resultados</Link><PrintButton auto={imprimir === '1' && ready} /></div>
    <p className={css.hint}>{ready ? 'No diálogo de impressão, escolha “Salvar como PDF” como destino. Se ele não abriu, use o botão Baixar PDF.' : 'A análise por IA ainda não foi gerada, então o PDF sairia incompleto. Gere a análise na tela de resultados e abra o relatório de novo.'}</p>
    <ReportDocument
      research={{
        name: research.nome, type: research.tipo, objective: research.objetivo, decisions: research.decisoes, company: research.empresa,
        audience: research.publico, region: research.regiao, startsAt: research.inicio_em || research.publicada_em,
        endsAt: research.encerrada_em || research.fim_em, target: research.meta_respostas, reward: reward?.name ?? '',
      }}
      questions={parseQuestions(research.perguntas) || []}
      results={results as ResearchResults}
      analysis={ready && analysis ? {
        report: analysis.report, evidence: analysis.evidence || [], coverage: analysis.coverage || null, responseCount: analysis.response_count, completedAt: analysis.completed_at, isTest: analysis.is_test,
      } : null}
    />
  </div>
}
