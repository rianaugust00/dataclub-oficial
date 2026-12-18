"use client";
import { useCallback, useEffect, useState } from 'react'
import { UUID_PATTERN } from '@/lib/research-draft'
import { formatDay } from '@/lib/publication'
import type { Coupon } from '@/lib/coupon'
import ui from '@/components/forms.module.css'
import css from '@/app/pesquisas/[id]/workspace.module.css'

export const responseStorageKey = (token: string) => 'dataclub-response:' + token

export function CouponReceipt({ token, submission }: { token: string; submission: string }) {
  const [coupon, setCoupon] = useState<Coupon | null>(null)
  const [failed, setFailed] = useState(false)
  const load = useCallback(async () => {
    setFailed(false)
    try {
      const response = await fetch('/api/public/pesquisas/' + token + '/cupom', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ submission }),
      })
      if (!response.ok) { setFailed(true); return }
      setCoupon((await response.json()).coupon)
    } catch { setFailed(true) }
  }, [token, submission])
  useEffect(() => { void load() }, [load])

  if (failed) return <div className={css.coupon}><p role="alert">Sua resposta foi registrada, mas não foi possível mostrar o cupom agora.</p><button type="button" className={css.outline} onClick={load}>Tentar novamente</button></div>
  if (!coupon) return <p role="status" className={ui.hint}>Carregando seu cupom…</p>
  if (!coupon.code) return <p className={ui.hint}>Os cupons desta pesquisa já acabaram. Sua resposta foi registrada normalmente.</p>
  return <div className={css.coupon} role="status">
    <p>Seu cupom: <strong>{coupon.name}</strong></p>
    <p className={css.couponCode}>{coupon.code}</p>
    <p>Use em {coupon.place} até {formatDay(coupon.validUntil ?? '')}. Vale uma única vez.</p>
    {coupon.rules && <p className={ui.hint}>{coupon.rules}</p>}
    <p className={ui.hint}>Anote ou fotografe este código antes de fechar a página.</p>
  </div>
}

// Quem já respondeu e reabre o link depois do encerramento ainda consegue ver o próprio cupom.
export function ReturningCoupon({ token }: { token: string }) {
  const [submission, setSubmission] = useState('')
  useEffect(() => {
    try {
      const sent = localStorage.getItem(responseStorageKey(token) + ':sent')
      if (sent && UUID_PATTERN.test(sent)) setSubmission(sent)
    } catch { /* Sem armazenamento no navegador, não há como saber quem já respondeu. */ }
  }, [token])
  return submission ? <CouponReceipt token={token} submission={submission} /> : null
}
