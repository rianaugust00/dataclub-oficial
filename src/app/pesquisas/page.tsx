import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { collectionState, COLLECTION_LABELS } from '@/lib/publication'
import DeleteResearchButton from './delete-research-button'

export default async function ResearchPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')
  const { data, error } = await supabase.from('pesquisas').select('*')
    .eq('user_id', user.id).order('created_at', { ascending: false })
  return <div>
    <h1 className="mb-2 font-headline text-3xl font-bold text-white">Minhas pesquisas</h1>
    <p className="mb-6 text-sm text-gray-mid">{user.email}</p>
    <Link href="/#solucoes" className="mb-8 inline-flex rounded-lg bg-cryo-cyan px-5 py-3 font-semibold text-abyssal-navy">Criar uma pesquisa</Link>
    {error ? <p role="alert">Não foi possível carregar suas pesquisas. Tente novamente em alguns instantes.</p> : !data?.length ? <p>Você ainda não tem pesquisas salvas. Comece pela sua primeira pergunta.</p> : <div className="grid gap-4">{data.map(research => <article key={research.id} className="overflow-hidden rounded-xl border border-white/10 bg-navy-mid"><Link href={'/pesquisas/' + research.id} className="block p-6 hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-cryo-cyan">
      <div className="mb-3 flex justify-between gap-4"><h2 className="font-semibold text-white">{research.nome || 'Pesquisa · ' + research.tipo}</h2><span className="text-xs text-gray-mid">{research.published_at ? COLLECTION_LABELS[collectionState(research)] : research.status === 'configuracao' ? 'Configuração' : research.status === 'questionario' ? 'Questionário' : 'Rascunho'}</span></div>
      <p className="line-clamp-2 break-words text-sm">{research.objetivo}</p>
      {research.published_at && <p className="mt-4 text-sm text-cryo-cyan">Ver respostas →</p>}
    </Link><DeleteResearchButton userId={user.id} research={{ id: research.id, name: research.nome || 'Pesquisa · ' + research.tipo, published_at: research.published_at ?? null, closed_at: research.closed_at ?? null, inicio_em: research.inicio_em ?? null, fim_em: research.fim_em ?? null }} /></article>)}</div>}
  </div>
}
