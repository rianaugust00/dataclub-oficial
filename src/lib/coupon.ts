export type Coupon = { code: string | null; name?: string; place?: string; validUntil?: string; rules?: string }
export type CouponStatus = { status: 'valid' | 'redeemed' | 'used' | 'expired'; code: string; name: string; research: string; rules: string; validUntil: string; usedAt: string | null }

// Aceita o código como a pessoa digitar: minúsculas, espaços, sem traço ou sem o prefixo "DC".
export function normalizeCouponCode(input: string): string | null {
  const compact = input.toUpperCase().replace(/[^A-Z0-9]/g, '')
  const body = compact.length === 10 && compact.startsWith('DC') ? compact.slice(2) : compact
  return /^[2-9A-HJKMNP-Z]{8}$/.test(body) ? 'DC-' + body : null
}
