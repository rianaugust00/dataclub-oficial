import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import ContinueResearch from './continue-research'

export default async function ContinuePage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/cadastro?next=%2Fpesquisas%2Fcontinuar')
  return <ContinueResearch />
}
