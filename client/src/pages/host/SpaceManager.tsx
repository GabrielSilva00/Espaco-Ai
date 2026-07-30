import { Link } from 'react-router-dom'
import { Plus, Pencil, Star } from 'lucide-react'
import type { SpaceStatus } from '@/types'
import { Button, Img, Skeleton } from '@/components/ui'
import { useAuth } from '@/hooks/useAuth'
import { useAsync } from '@/hooks/useAsync'
import { api } from '@/services'
import { formatBRLShort } from '@/utils/format'
import { startingPrice } from '@/utils/pricing'

const statusMeta: Record<SpaceStatus, { label: string; className: string }> = {
  ACTIVE: { label: 'Ativo', className: 'bg-success/10 text-success' },
  PAUSED: { label: 'Pausado', className: 'bg-accent/15 text-accent-hover' },
  DRAFT: { label: 'Rascunho', className: 'bg-content/5 text-content-muted' },
}

export default function SpaceManager() {
  const { user } = useAuth()
  const { data, loading } = useAsync(() => api.spaces.byHost(user?.id ?? ''), [user?.id])

  return (
    <div>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl">Meus espaços</h1>
          <p className="text-content-muted">Gerencie seus anúncios.</p>
        </div>
        <Link to="/anfitriao/espacos/novo" className="w-full sm:w-auto">
          <Button fullWidth className="sm:w-auto">
            <Plus className="h-4 w-4" /> Cadastrar espaço
          </Button>
        </Link>
      </div>

      {loading ? (
        <div className="mt-6 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          <Skeleton className="h-64" />
          <Skeleton className="h-64" />
        </div>
      ) : (
        <div className="mt-6 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {data?.map((space) => {
            const meta = statusMeta[space.status]
            return (
              <div key={space.id} className="overflow-hidden rounded-card border border-line bg-white">
                <div className="relative aspect-[16/10]">
                  <Img src={space.photos[0]?.url} alt={space.name} fallbackSeed={space.id} className="h-full w-full" />
                  <span className={`absolute left-3 top-3 rounded-badge px-2 py-0.5 text-xs font-medium ${meta.className}`}>
                    {meta.label}
                  </span>
                </div>
                <div className="p-4">
                  <h2 className="font-display text-lg">{space.name}</h2>
                  <p className="text-sm text-content-muted">
                    {/* Número sequencial da migration 0046 (o id é UUID). */}
                    {space.numero != null && <span className="font-mono">#{space.numero} · </span>}
                    {space.city} – {space.state}
                  </p>
                  <div className="mt-2 flex items-center justify-between">
                    <span className="flex items-center gap-1 text-sm">
                      <Star className="h-3.5 w-3.5 fill-accent text-accent" /> {space.rating.toFixed(1)} · {space.reviewCount}
                    </span>
                    <span className="font-display font-semibold">{formatBRLShort(startingPrice(space))}</span>
                  </div>
                  <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                    <Link to={`/anfitriao/espacos/${space.id}/editar`} className="flex-1">
                      <Button variant="secondary" size="sm" fullWidth>
                        <Pencil className="h-4 w-4" /> Editar
                      </Button>
                    </Link>
                    <Link to={`/espaco/${space.slug ?? space.id}`} className="flex-1">
                      <Button variant="ghost" size="sm" fullWidth>Ver anúncio</Button>
                    </Link>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
