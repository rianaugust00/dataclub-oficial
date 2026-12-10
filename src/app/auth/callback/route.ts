import { NextResponse, type NextRequest } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { safeAuthNext } from '@/lib/auth-navigation'

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get('code')
  const next = safeAuthNext(request.nextUrl.searchParams.get('next'))
  if (code) {
    const supabase = await createClient()
    const { error } = await supabase.auth.exchangeCodeForSession(code)
    if (!error) {
      return NextResponse.redirect(new URL(next, request.url), { headers: { 'Cache-Control': 'private, no-store' } })
    }
  }
  const target = new URL('/login', request.url)
  target.searchParams.set('error', 'confirmation')
  target.searchParams.set('next', next)
  return NextResponse.redirect(target, { headers: { 'Cache-Control': 'private, no-store' } })
}
