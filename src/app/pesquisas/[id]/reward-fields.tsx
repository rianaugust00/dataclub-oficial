import { EMPTY_REWARD, REWARD_LABELS, REWARD_LIMITS, type ConfigurationFieldIssues, type ResearchConfiguration, type RewardDetails, type RewardType } from '@/lib/research-configuration'
import ui from '@/components/forms.module.css'
import css from './workspace.module.css'

export default function RewardFields({ value, errors, onChange }: { value: ResearchConfiguration; errors: ConfigurationFieldIssues; onChange: (value: ResearchConfiguration) => void }) {
  const details = value.rewardDetails ?? EMPTY_REWARD
  const change = (patch: Partial<RewardDetails>) => onChange({ ...value, rewardDetails: { ...details, ...patch } })

  function choose(reward: RewardType) {
    const { startMode, startsAt, endsAt } = value
    onChange(reward === 'none' ? { startMode, startsAt, endsAt, reward } : { startMode, startsAt, endsAt, reward, rewardDetails: details })
  }

  const field = (id: keyof ConfigurationFieldIssues, label: string, input: (props: { id: string; className: string; 'aria-invalid': boolean; 'aria-describedby'?: string }) => React.ReactNode) => <div className={ui.field}>
    <label htmlFor={id} className={ui.label}>{label}</label>
    {input({ id, className: ui.control, 'aria-invalid': !!errors[id], 'aria-describedby': errors[id] ? id + '-error' : undefined })}
    {errors[id] && <p id={id + '-error'} className={ui.fieldError}>{errors[id]}</p>}
  </div>

  return <div className={css.rewardFields}>
    <div className={ui.field}>
      <label htmlFor="rewardType" className={ui.label}>Tipo de recompensa</label>
      <select id="rewardType" className={ui.control} value={value.reward} onChange={event => choose(event.target.value as RewardType)}>
        {Object.entries(REWARD_LABELS).map(([type, label]) => <option key={type} value={type}>{label}</option>)}
      </select>
    </div>
    {value.reward === 'none' ? <p className={css.participationCopy}>As pessoas participam voluntariamente, sem receber cupons ou descontos.</p> : <>
      {field('rewardName', 'Nome da recompensa *', props => <input {...props} maxLength={REWARD_LIMITS.name} placeholder="Ex.: 10% de desconto na próxima compra" value={details.name} onChange={event => change({ name: event.target.value })} />)}
      {field('rewardPlace', 'Onde usar *', props => <input {...props} maxLength={REWARD_LIMITS.place} placeholder="Ex.: Café Aurora, loja do Centro" value={details.place} onChange={event => change({ place: event.target.value })} />)}
      <div className={css.twoColumns}>
        {field('rewardValidUntil', 'Válido até *', props => <input {...props} type="date" min={value.endsAt ? value.endsAt.slice(0, 10) : undefined} value={details.validUntil} onChange={event => change({ validUntil: event.target.value })} />)}
        {field('rewardQuantity', 'Quantidade *', props => <input {...props} type="number" min={1} max={REWARD_LIMITS.quantity} step={1} placeholder="Ex.: 100" value={details.quantity ?? ''} onChange={event => {
          const quantity = Math.trunc(Number(event.target.value))
          change({ quantity: quantity >= 1 ? Math.min(quantity, REWARD_LIMITS.quantity) : null })
        }} />)}
      </div>
      <div className={ui.field}>
        <label htmlFor="rewardDescription" className={ui.label}>Descrição (opcional)</label>
        <textarea id="rewardDescription" className={ui.control} rows={2} maxLength={REWARD_LIMITS.description} value={details.description} onChange={event => change({ description: event.target.value })} />
      </div>
      <div className={ui.field}>
        <label htmlFor="rewardRules" className={ui.label}>Regras de uso (opcional)</label>
        <textarea id="rewardRules" className={ui.control} rows={3} maxLength={REWARD_LIMITS.rules} placeholder="Ex.: um cupom por compra, não cumulativo." value={details.rules} onChange={event => change({ rules: event.target.value })} />
      </div>
      <p className={ui.hint}>Cada resposta enviada recebe um código único, até acabar a quantidade. Como a pesquisa não identifica as pessoas, alguém pode responder mais de uma vez para ganhar outro cupom: a quantidade é o seu limite.</p>
    </>}
  </div>
}
