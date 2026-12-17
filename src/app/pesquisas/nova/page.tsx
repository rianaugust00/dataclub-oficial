import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import NewResearchForm from './new-research-form'

export const metadata = { title: 'Nova pesquisa | DataClub' }

export default async function NewResearchPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login?next=%2Fpesquisas%2Fnova')
  return <NewResearchForm />
}
