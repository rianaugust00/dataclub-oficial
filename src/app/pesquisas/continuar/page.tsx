import { redirect } from 'next/navigation'
import { getSessionUser } from '@/lib/supabase/session'
import ContinueResearch from './continue-research'

export default async function ContinuePage() {
  const user = await getSessionUser()
  if (!user) redirect('/cadastro?next=%2Fpesquisas%2Fcontinuar')
  return <ContinueResearch />
}
