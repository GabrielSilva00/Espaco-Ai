import { Plus, Pencil, Star } from 'lucide-react'
import type { SpaceStatus } from '@/types'
import { Img, Skeleton, LinkButton, ErrorState } from '@/components/ui'
import { useAuth } from '@/hooks/useAuth'
import { useAsync } from '@/hooks/useAsync'
import { api } from '@/services'
import { formatBRLShort } from '@/utils/format'
import { startingPrice } from '@/utils/pricing'

const statusMeta: Record<SpaceStatus, { label: string; className: string }> = {
  ACTIVE: { label: 'Ativo', className: 'bg-success-soft text-success' },
  PAUSED: { label: 'Pausado', className: 'bg-accent-soft text-accent-strong' },
  DRAFT: { label: 'Rascunho', className: 'bg-content/5 text-content-muted' },
}

export default function SpaceManager() {
  const { user } = useAuth()
  const { data, loading, error: loadError, reload } = useAsync(() => api.spaces.byHost(user?.id ?? ''), [user?.id])

  return (
    <div>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold sm:text-3xl">Meus espaços</h1>
          <p className="text-content-muted">Gerencie seus anúncios.</p>
        </div>
        <LinkButton to="/anfitriao/espacos/novo" fullWidth className="w-full sm:w-auto sm:w-auto">
            <Plus className="h-4 w-4" /> Cadastrar espaço
          </LinkButton>
      </div>

      {loadError ? (
          <ErrorState onRetry={reload} />
        ) : loading ? (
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
                    <LinkButton to={`/anfitriao/espacos/${space.id}/editar`} variant="secondary" size="sm" className="flex-1">
                      <Pencil className="h-4 w-4" aria-hidden /> Editar
                    </LinkButton>
                    <LinkButton to={`/espaco/${space.slug ?? space.id}`} variant="ghost" size="sm" className="flex-1">
                      Ver anúncio
                    </LinkButton>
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
