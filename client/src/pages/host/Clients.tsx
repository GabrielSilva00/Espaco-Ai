import { useMemo, useState } from 'react'
import { Mail, MessageCircle, Phone, Repeat, Search, Users, Wallet } from 'lucide-react'
import { Avatar, ErrorState, Input, PageHeader, Select, Skeleton, StatCard } from '@/components/ui'
import { useAuth } from '@/hooks/useAuth'
import { useAsync } from '@/hooks/useAsync'
import { api } from '@/services'
import { groupHostClients, type HostClient } from '@/utils/hostClients'
import { formatBRL, formatShortDate } from '@/utils/format'

type SortKey = 'recent' | 'bookings' | 'spent' | 'name'

const sortOptions: { value: SortKey; label: string }[] = [
  { value: 'recent', label: 'Evento mais recente' },
  { value: 'bookings', label: 'Mais reservas' },
  { value: 'spent', label: 'Maior valor' },
  { value: 'name', label: 'Nome (A–Z)' },
]

interface ClientRow extends HostClient {
  displayName: string
  avatar: string | null
  location: string | null
  spaceNames: string[]
}

const digits = (v: string) => v.replace(/\D/g, '')

/** Todos que já alugaram algum espaço do anfitrião, pela plataforma ou por aluguel manual. */
export default function Clients() {
  const { user } = useAuth()
  const hostId = user?.id ?? ''
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState<SortKey>('recent')

  const { data, loading, error, reload } = useAsync(async (): Promise<ClientRow[]> => {
    const [bookings, spaces] = await Promise.all([api.bookings.byHost(hostId), api.spaces.byHost(hostId)])
    const clients = groupHostClients(bookings)
    const spaceName = new Map(spaces.map((s) => [s.id, s.name]))
    // Perfil público (nome, foto, cidade) de quem reservou pela plataforma
    const profiles = await Promise.all(
      clients.map((c) => (c.userId ? api.users.getById(c.userId).catch(() => null) : Promise.resolve(null))),
    )
    return clients.map((c, i) => {
      const p = profiles[i]
      return {
        ...c,
        displayName: p?.name ?? c.name ?? 'Cliente',
        avatar: p?.avatar ?? null,
        location: p?.city ? `${p.city}${p.state ? ` – ${p.state}` : ''}` : null,
        spaceNames: c.spaceIds.map((id) => spaceName.get(id) ?? 'Espaço removido'),
      }
    })
  }, [hostId])

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    const list = (data ?? []).filter(
      (c) =>
        !q ||
        c.displayName.toLowerCase().includes(q) ||
        c.email?.toLowerCase().includes(q) ||
        (c.phone && digits(c.phone).includes(digits(q)) && digits(q).length > 0),
    )
    return [...list].sort((a, b) => {
      switch (sort) {
        case 'bookings':
          return b.bookingsCount - a.bookingsCount || b.lastEventDate.localeCompare(a.lastEventDate)
        case 'spent':
          return b.totalSpent - a.totalSpent
        case 'name':
          return a.displayName.localeCompare(b.displayName, 'pt-BR')
        case 'recent':
        default:
          return b.lastEventDate.localeCompare(a.lastEventDate)
      }
    })
  }, [data, query, sort])

  const total = data?.length ?? 0
  const returning = data?.filter((c) => c.bookingsCount > 1).length ?? 0
  const revenue = data?.reduce((sum, c) => sum + c.totalSpent, 0) ?? 0

  return (
    <div>
      <PageHeader
        title="Clientes"
        description="Todos que já alugaram seus espaços, pela GFespaço ou em aluguéis registrados por você."
      />

      {error ? (
        <div className="mt-6">
          <ErrorState onRetry={reload} />
        </div>
      ) : (
        <>
          <div className="mt-6 grid gap-3 sm:grid-cols-3">
            <StatCard label="Clientes" value={loading ? '…' : total} icon={Users} />
            <StatCard
              label="Voltaram a alugar"
              value={loading ? '…' : returning}
              icon={Repeat}
              hint={total > 0 ? `${Math.round((returning / total) * 100)}% dos clientes` : undefined}
            />
            <StatCard
              label="Valor médio por cliente"
              value={loading ? '…' : formatBRL(total ? revenue / total : 0)}
              icon={Wallet}
            />
          </div>

          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <div className="flex-1">
              <Input
                leftIcon={<Search className="h-4 w-4" />}
                placeholder="Buscar por nome, e-mail ou telefone"
                aria-label="Buscar cliente"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
            <div className="sm:w-56">
              <Select
                aria-label="Ordenar clientes"
                options={sortOptions}
                value={sort}
                onChange={(e) => setSort(e.target.value as SortKey)}
              />
            </div>
          </div>

          <div className="mt-4 overflow-hidden rounded-card border border-line bg-white">
            {loading ? (
              <Skeleton className="m-4 h-40" />
            ) : !visible.length ? (
              <p className="p-6 text-content-muted">
                {query
                  ? 'Nenhum cliente encontrado para a busca.'
                  : 'Ainda não há clientes. Eles aparecem aqui assim que uma reserva for confirmada.'}
              </p>
            ) : (
              <ul className="divide-y divide-line">
                {visible.map((c) => (
                  <ClientItem key={c.key} client={c} />
                ))}
              </ul>
            )}
          </div>
        </>
      )}
    </div>
  )
}

function ClientItem({ client: c }: { client: ClientRow }) {
  return (
    <li className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:gap-4">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <Avatar name={c.displayName} src={c.avatar} />
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="truncate font-semibold">{c.displayName}</p>
            <span
              className={
                c.source === 'platform'
                  ? 'rounded-badge bg-accent-soft px-2 py-0.5 text-xs font-medium text-accent-strong'
                  : 'rounded-badge bg-surface-alt px-2 py-0.5 text-xs font-medium text-content-muted'
              }
            >
              {c.source === 'platform' ? 'Pela GFespaço' : 'Aluguel manual'}
            </span>
          </div>
          <p className="truncate text-sm text-content-muted">
            {[c.location, c.spaceNames.join(', ')].filter(Boolean).join(' · ')}
          </p>
          {(c.phone || c.email) && (
            <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm">
              {c.phone && (
                <a
                  href={`https://wa.me/55${digits(c.phone)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-medium text-accent underline-offset-4 hover:underline"
                >
                  <Phone className="h-3.5 w-3.5" aria-hidden /> {c.phone}
                </a>
              )}
              {c.email && (
                <a
                  href={`mailto:${c.email}`}
                  className="inline-flex items-center gap-1 font-medium text-accent underline-offset-4 hover:underline"
                >
                  <Mail className="h-3.5 w-3.5" aria-hidden /> {c.email}
                </a>
              )}
            </p>
          )}
          {c.source === 'platform' && (
            <p className="mt-1 inline-flex items-center gap-1 text-xs text-content-muted">
              <MessageCircle className="h-3.5 w-3.5" aria-hidden /> Contato pelo chat da reserva
            </p>
          )}
        </div>
      </div>

      <dl className="grid grid-cols-3 gap-4 text-sm sm:w-80 sm:text-right">
        <div>
          <dt className="text-xs text-content-muted">Reservas</dt>
          <dd className="font-semibold">{c.bookingsCount}</dd>
        </div>
        <div>
          <dt className="text-xs text-content-muted">Total</dt>
          <dd className="font-semibold">{formatBRL(c.totalSpent)}</dd>
        </div>
        <div>
          <dt className="text-xs text-content-muted">Último evento</dt>
          <dd className="font-semibold">{formatShortDate(c.lastEventDate)}</dd>
        </div>
      </dl>
    </li>
  )
}
