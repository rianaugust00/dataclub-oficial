import { redirect } from 'next/navigation'
import { getSessionUser } from '@/lib/supabase/session'
import NewResearchForm from './new-research-form'

export const metadata = { title: 'Nova pesquisa | DataClub' }

export default async function NewResearchPage() {
  const user = await getSessionUser()
  if (!user) redirect('/login?next=%2Fpesquisas%2Fnova')
  return <NewResearchForm />
}
