"use client";
import Link from 'next/link'
import { DEFAULT_COLLECTION_DAYS, REWARD_LABELS, type ConfigurationFieldIssues, type ResearchConfiguration } from '@/lib/research-configuration'
import RewardFields from './reward-fields'
import ui from '@/components/forms.module.css'
import css from './workspace.module.css'

export default function Configuration({ value, target, name, questionCount, saving, errors, onChange, onTarget, onBack, onSave, onContinue, publicationAvailable, rewardsAvailable }: {
  value: ResearchConfiguration; target: number | null; name: string; questionCount: number; saving: boolean
  errors: ConfigurationFieldIssues
  onChange: (value: ResearchConfiguration) => void; onTarget: (value: number | null) => void
  onBack: () => void; onSave: () => void
  onContinue: () => void; publicationAvailable: boolean; rewardsAvailable: boolean
}) {
  const scheduled = value.startMode === 'scheduled'
  const format = (date: string) => date ? date.slice(0, 10).split('-').reverse().join('/') + ' às ' + date.slice(11) : 'A definir'
  return <div className={css.configurationGrid}>
      <section className={css.configurationCard} aria-labelledby="period-title">
        <header className={css.configurationSectionHeader}>
          <span className={css.sectionNumber} aria-hidden="true">01</span>
          <div><h2 id="period-title" className={css.sectionTitle}>Período da pesquisa</h2>
          <p className={css.sectionDescription}>Defina quando você quer começar e até quando receber respostas.</p></div>
        </header>
        <fieldset className={css.startOptions}>
          <legend className={ui.label}>Início da pesquisa</legend>
          <label className={css.choiceCard}>
            <input type="radio" name="startMode" checked={!scheduled} onChange={() => onChange({ ...value, startMode: 'immediate', startsAt: '' })} />
            <span><strong>Após a publicação</strong><small>A coleta começa quando você publicar a pesquisa.</small></span>
          </label>
          <label className={css.choiceCard}>
            <input type="radio" name="startMode" checked={scheduled} onChange={() => onChange({ ...value, startMode: 'scheduled' })} />
            <span><strong>Escolher uma data</strong><small>Prepare o período para uma coleta futura.</small></span>
          </label>
        </fieldset>
        <div className={css.configurationDates}>
          {scheduled && <div className={ui.field}>
            <label htmlFor="startsAt" className={ui.label}>Data e horário de início *</label>
            <input id="startsAt" type="datetime-local" className={ui.control} aria-invalid={!!errors.startsAt} aria-describedby={(errors.startsAt ? 'startsAt-error ' : '') + 'configuration-timezone'} value={value.startsAt} onChange={event => onChange({ ...value, startsAt: event.target.value })} />
            {errors.startsAt && <p id="startsAt-error" className={ui.fieldError}>{errors.startsAt}</p>}
          </div>}
          <div className={ui.field}>
            <label htmlFor="endsAt" className={ui.label}>Data e horário de encerramento *</label>
            <input id="endsAt" type="datetime-local" className={ui.control} aria-invalid={!!errors.endsAt} aria-describedby={(errors.endsAt ? 'endsAt-error ' : '') + 'endsAt-hint configuration-timezone'} value={value.endsAt} min={scheduled && value.startsAt ? value.startsAt : undefined} onChange={event => onChange({ ...value, endsAt: event.target.value })} />
            {errors.endsAt && <p id="endsAt-error" className={ui.fieldError}>{errors.endsAt}</p>}
            <p id="endsAt-hint" className={ui.hint}>Sugerimos {DEFAULT_COLLECTION_DAYS} dias de coleta. Ajuste como preferir.</p>
          </div>
        </div>
        <p id="configuration-timezone" className={css.timezoneNote}>Horário de Brasília · UTC−03:00 <span>Campos com * são obrigatórios.</span></p>
      </section>
      <div className={css.configurationDetails}>
      <section className={css.configurationCard} aria-labelledby="target-title">
        <header className={css.configurationSectionHeader}>
          <span className={css.sectionNumber} aria-hidden="true">02</span>
          <div><h2 id="target-title" className={css.sectionTitle}>Meta de respostas</h2>
          <p className={css.sectionDescription}>Quantas pessoas você quer ouvir?</p></div>
        </header>
        <div className={ui.field}>
          <label htmlFor="configuration-target" className={ui.label}>Meta de respostas (opcional)</label>
          <input id="configuration-target" type="number" min={1} max={1000000} step={1} className={ui.control} placeholder="Ex.: 100" value={target ?? ''} aria-describedby="target-help" onChange={event => onTarget(event.target.value === '' ? null : Number(event.target.value))} />
          <p id="target-help" className={ui.hint}>Use a meta para acompanhar o progresso. Ela não encerra a pesquisa automaticamente.</p>
        </div>
      </section>
      <section className={css.configurationCard} aria-labelledby="reward-title">
        <header className={css.configurationSectionHeader}>
          <span className={css.sectionNumber} aria-hidden="true">03</span>
          <div><h2 id="reward-title" className={css.sectionTitle}>Recompensa</h2>
          <p className={css.sectionDescription}>Você quer oferecer algo a quem responder?</p></div>
        </header>
        {rewardsAvailable ? <RewardFields value={value} errors={errors} onChange={onChange} />
          : <p className={css.participationCopy}>As pessoas participam voluntariamente. A opção de recompensa está temporariamente indisponível.</p>}
      </section>
      </div>
    <aside className={css.configurationSummary} aria-labelledby="summary-title">
      <header className={css.summaryHeader}>
        <div><p className={css.eyebrow}>Confira antes de salvar</p>
        <h2 id="summary-title" className={css.sectionTitle}>{name}</h2></div>
        <span className={css.configurationBadge}>Em preparação</span>
      </header>
      <dl className={css.summaryList}>
        <div><dt>Questionário</dt><dd>{questionCount} {questionCount === 1 ? 'pergunta' : 'perguntas'}</dd></div>
        <div><dt>Início</dt><dd>{scheduled ? format(value.startsAt) : 'Após a publicação'}</dd></div>
        <div><dt>Encerramento</dt><dd>{format(value.endsAt)}</dd></div>
        <div><dt>Meta</dt><dd>{target === null ? 'Sem meta definida' : target.toLocaleString('pt-BR') + ' respostas'}</dd></div>
        <div><dt>Recompensa</dt><dd>{value.reward === 'none' ? 'Sem recompensa' : value.rewardDetails?.name.trim() || REWARD_LABELS[value.reward]}</dd></div>
      </dl>
      <p className={css.publicationNote}>Salvar mantém sua pesquisa em preparação. Na próxima etapa, revise as informações antes de publicar e gerar o link.</p>
    </aside>
    <footer className={css.configurationFooter}>
      <div className={css.configurationActions}>
        <button type="button" className={css.outline} disabled={saving} onClick={onBack}>← Voltar ao questionário</button>
        <button type="button" className={css.outline} disabled={saving} onClick={onSave}>Salvar configuração</button>
        <button type="button" className={ui.primary} disabled={saving || !publicationAvailable} onClick={onContinue}>{saving ? 'Salvando…' : 'Revisar e publicar →'}</button>
      </div>
      {!publicationAvailable && <p className={ui.hint}>Esta etapa está temporariamente indisponível. Tente novamente mais tarde.</p>}
      <Link href="/pesquisas" className={css.returnLink}>Voltar para minhas pesquisas</Link>
    </footer>
  </div>
}
