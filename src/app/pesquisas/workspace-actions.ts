"use server";

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { parseDraft } from '@/lib/research-draft'
import { logServerError } from '@/lib/errors'
import { briefIssues, parseBrief, parseQuestions, questionnaireErrors, type Workspace } from '@/lib/questionnaire'
import { configurationInstant, configurationIssues, parseConfiguration, rewardToRow, startModeToDb } from '@/lib/research-configuration'

export async function saveWorkspace(input: Omit<Workspace, 'configuration'> & { configuration?: Workspace['configuration'] }, finishConfiguration = false): Promise<{ revision?: number; error?: string; conflict?: boolean }> {
  const basic = parseDraft(input)
  const brief = parseBrief(input?.brief)
  const questions = parseQuestions(input?.questions)
  if (!basic || !brief || !questions || !Number.isSafeInteger(input.revision) || input.revision < 0
    || !['rascunho', 'questionario', 'configuracao'].includes(input.step)) return { error: 'Confira os campos e os limites do questionário.' }
  const config = input.configuration === undefined ? undefined : parseConfiguration(input.configuration)
  if (config === null || (input.step === 'configuracao' && !config)) return { error: 'Confira a configuração da pesquisa.' }
  if (input.step === 'configuracao') {
    const issues = [...briefIssues(brief, basic.objective), ...questionnaireErrors(questions)]
    if (issues.length) return { error: issues.join(' ') }
  }
  if (config?.startsAt && config.endsAt && config.endsAt <= config.startsAt) return { error: 'O encerramento deve ser posterior ao início.' }
  if (finishConfiguration) {
    if (input.step !== 'configuracao' || !config) return { error: 'Abra a configuração da pesquisa antes de concluir.' }
    const issues = configurationIssues(config)
    if (issues.length) return { error: issues.join(' ') }
  }
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Sua sessão expirou. Suas alterações foram mantidas neste navegador. Entre novamente para salvar.' }
  const { data, error } = await supabase.from('pesquisas').update({
    tipo: basic.type, objetivo: basic.objective,
    nome: brief.name, empresa: brief.company, publico: brief.audience, regiao: brief.region,
    meta_respostas: brief.target, contexto: brief.context, decisoes: brief.decisions,
    perguntas: questions, status: input.step,
    ...(config ? { inicio_modo: startModeToDb(config.startMode), inicio_em: configurationInstant(config.startsAt), fim_em: configurationInstant(config.endsAt), ...rewardToRow(config) } : {}),
  }).eq('id', input.id).eq('usuario_id', user.id).eq('revisao', input.revision).in('status', ['rascunho', 'questionario', 'configuracao']).select('revisao').maybeSingle()
  if (error) logServerError('pesquisa.salvar_editor', error, { pesquisa: input.id })
  if (error) return { error: 'Não foi possível salvar na conta. As alterações continuam neste navegador. Tente novamente.' }
  if (!data) return { error: 'A pesquisa foi alterada ou publicada em outra aba. Copie suas alterações e recarregue antes de continuar.', conflict: true }
  revalidatePath('/pesquisas')
  return { revision: data.revisao }
}
