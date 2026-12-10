import { redirect } from 'next/navigation'
import AuthForm from '@/components/auth-form'
import { createClient } from '@/lib/supabase/server'
import { safeAuthNext } from '@/lib/auth-navigation'

export default async function LoginPage({ searchParams }: {
  searchParams: Promise<{ next?: string; error?: string }>
}) {
  const params = await searchParams
  const next = safeAuthNext(params.next)
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (user) redirect(next)
  return <AuthForm mode="login" next={next} confirmationError={params.error === 'confirmation'} />
}
