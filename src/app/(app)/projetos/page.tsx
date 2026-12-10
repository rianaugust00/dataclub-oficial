import Link from 'next/link'
import { projects } from '@/modules/projects/demo'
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

export default function ProjetosPage() {

  return (
    <div>
      <h1 className="font-headline mb-2 text-2xl font-bold text-base">Projetos</h1>
      <p className="mb-6 text-sm text-gray-mid">Demonstração com dados de exemplo.</p>

      {projects.length === 0 ? (
        <Card interactive={false}>
          <p className="text-gray-mid">Nenhum projeto encontrado.</p>
        </Card>
      ) : (
        <div className="grid gap-4">
          {projects.map((p) => (
            <Link key={p.id} href={`/projetos/${p.id}`} className="no-underline">
              <Card className="flex items-center justify-between">
                <div>
                  <h2 className="text-base font-semibold">{p.nome}</h2>
                  <p className="text-sm text-gray-mid">{p.tipo}</p>
                </div>
                <Badge tone={statusTones[p.status] ?? 'neutral'}>
                  {statusLabels[p.status] ?? p.status}
                </Badge>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
