import { redirect } from 'next/navigation'
import AuthForm from '@/components/auth-form'
import { createClient } from '@/lib/supabase/server'
import { safeAuthNext } from '@/lib/auth-navigation'

export default async function SignupPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeAuthNext((await searchParams).next)
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (user) redirect(next)
  return <AuthForm mode="signup" next={next} />
}
