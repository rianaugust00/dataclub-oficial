"use server";
import { createClient } from '@/lib/supabase/server'
import { logServerError } from '@/lib/errors'
import { normalizeCouponCode, type CouponStatus } from '@/lib/coupon'

export async function checkCoupon(input: string, redeem: boolean): Promise<{ coupon?: CouponStatus; error?: string }> {
  const code = typeof input === 'string' ? normalizeCouponCode(input) : null
  if (!code) return { error: 'Confira o código. Ele tem o formato DC-XXXXXXXX.' }
  const client = await createClient()
  const { data: { user } } = await client.auth.getUser()
  if (!user) return { error: 'Entre na sua conta para validar cupons.' }
  const { data, error } = redeem === true
    ? await client.rpc('utilizar_cupom', { p_codigo: code })
    : await client.rpc('consultar_cupom', { p_codigo: code })
  if (error) { logServerError('cupom.validar', error); return { error: 'Não foi possível validar o cupom agora. Tente novamente.' } }
  if (!data) return { error: 'Cupom não encontrado nas suas pesquisas.' }
  return { coupon: data as CouponStatus }
}
