import Link from 'next/link'
import { projects, demoMilestones } from '@/modules/projects/demo'
import { notFound } from 'next/navigation'
import { Card, Badge } from '@/components/ui'

const statusLabels: Record<string, string> = {
  ativo: 'Ativo',
  concluido: 'Concluído',
  pausado: 'Pausado',
}

const statusTones: Record<string, 'positive' | 'amber' | 'neutral'> = {
  ativo: 'positive',
  concluido: 'neutral',
  pausado: 'amber',
}

const milestoneLabels: Record<string, string> = {
  planejado: 'Planejado',
  em_andamento: 'Em andamento',
  concluido: 'Concluído',
  atrasado: 'Atrasado',
}

const milestoneTones: Record<string, 'neutral' | 'accent' | 'positive' | 'negative'> = {
  planejado: 'neutral',
  em_andamento: 'accent',
  concluido: 'positive',
  atrasado: 'negative',
}

export function generateStaticParams() {
  return projects.map(({ id }) => ({ id }))
}

export const dynamicParams = false

export default async function ProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const project = projects.find((project) => project.id === id)
  if (!project) notFound()
  const milestones = demoMilestones.filter((milestone) => milestone.project_id === id)

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <Link
            href="/projetos"
            className="mb-2 block text-sm text-cryo-cyan no-underline hover:underline"
          >
            &larr; Voltar
          </Link>
          <h1 className="font-headline text-2xl font-bold text-base">{project.nome}</h1>
        </div>
        <Badge tone={statusTones[project.status] ?? 'neutral'}>
          {statusLabels[project.status] ?? project.status}
        </Badge>
      </div>

      <Card interactive={false}>
        <div className="grid grid-cols-2 gap-4 text-sm">
          <div>
            <span className="text-[13px] font-semibold uppercase tracking-[0.125em] text-gray-mid">
              Tipo
            </span>
            <p className="mt-1 text-base">{project.tipo}</p>
          </div>
          <div>
            <span className="text-[13px] font-semibold uppercase tracking-[0.125em] text-gray-mid">
              Criado em
            </span>
            <p className="mt-1 text-base">
              {new Date(project.created_at).toLocaleDateString('pt-BR')}
            </p>
          </div>
        </div>
      </Card>

      <h2 className="font-headline text-lg font-bold text-base">Marcos</h2>

      {milestones.length === 0 ? (
        <Card interactive={false}>
          <p className="text-gray-mid">Nenhum marco registrado.</p>
        </Card>
      ) : (
        <Card interactive={false}>
          <ul className="space-y-3">
            {milestones.map((m) => (
              <li key={m.id} className="flex items-center justify-between">
                <div>
                  <p className="text-base font-medium">{m.titulo}</p>
                  <p className="text-sm text-gray-mid">
                    {new Date(m.data).toLocaleDateString('pt-BR')}
                  </p>
                </div>
                <Badge tone={milestoneTones[m.status] ?? 'neutral'}>
                  {milestoneLabels[m.status] ?? m.status}
                </Badge>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  )
}
