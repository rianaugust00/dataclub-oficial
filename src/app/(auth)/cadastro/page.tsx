import { redirect } from 'next/navigation'
import AuthForm from '@/components/auth-form'
import { getSessionUser } from '@/lib/supabase/session'
import { safeAuthNext } from '@/lib/auth-navigation'

export default async function SignupPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeAuthNext((await searchParams).next)
  const user = await getSessionUser()
  if (user) redirect(next)
  return <AuthForm mode="signup" next={next} />
}
