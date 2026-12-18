"use client";
import { useState } from 'react'
import type { CouponStatus } from '@/lib/coupon'
import { formatDay, formatResearchDate } from '@/lib/publication'
import { checkCoupon } from './actions'
import ui from '@/components/forms.module.css'
import css from '../[id]/workspace.module.css'

const TITLES: Record<CouponStatus['status'], string> = {
  valid: '✅ Cupom válido', redeemed: '✅ Cupom utilizado com sucesso', used: '❌ Este cupom já foi utilizado', expired: '❌ Cupom expirado',
}

export default function CouponValidator() {
  const [code, setCode] = useState('')
  const [coupon, setCoupon] = useState<CouponStatus | null>(null)
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)

  async function run(value: string, redeem: boolean) {
    if (pending) return
    setPending(true); setError('')
    if (!redeem) setCoupon(null)
    try {
      const result = await checkCoupon(value, redeem)
      if (result.error) setError(result.error)
      else setCoupon(result.coupon ?? null)
    } catch { setError('A conexão falhou. Consulte o cupom de novo antes de entregar a recompensa.') }
    finally { setPending(false) }
  }

  return <div className={css.stack}>
    <form className={css.configurationCard} onSubmit={event => { event.preventDefault(); void run(code, false) }}>
      <div className={ui.field}>
        <label htmlFor="coupon-code" className={ui.label}>Código do cupom</label>
        <input id="coupon-code" className={ui.control} value={code} maxLength={20} autoComplete="off" autoCapitalize="characters" spellCheck={false} placeholder="DC-XXXXXXXX"
          onChange={event => { setCode(event.target.value); setCoupon(null); setError('') }} />
      </div>
      <div className={css.toolbar}><button type="submit" className={ui.primary} disabled={pending || !code.trim()}>{pending ? 'Consultando…' : 'Consultar'}</button></div>
    </form>
    {error && <p role="alert" className={ui.feedback + ' ' + ui.error}>{error}</p>}
    {coupon && <section className={css.coupon} role="status" aria-label="Resultado da consulta">
      <h2 className={css.sectionTitle}>{TITLES[coupon.status]}</h2>
      <p className={css.couponCode}>{coupon.code}</p>
      <p><strong>{coupon.name}</strong> · {coupon.research}</p>
      <p>Validade: {formatDay(coupon.validUntil)}{coupon.usedAt && ' · Utilizado em ' + formatResearchDate(coupon.usedAt)}</p>
      {coupon.rules && <p className={ui.hint}>{coupon.rules}</p>}
      {coupon.status === 'valid' && <button type="button" className={ui.primary} disabled={pending} onClick={() => run(coupon.code, true)}>{pending ? 'Registrando…' : 'Utilizar cupom'}</button>}
    </section>}
  </div>
}
