import { useMemo, useState } from 'react'
import { FileText, Search, Settings2 } from 'lucide-react'
import type { ContractStatus } from '@/types'
import { Input, Select, Skeleton, LinkButton, ErrorState } from '@/components/ui'
import { useAuth } from '@/hooks/useAuth'
import { useAsync } from '@/hooks/useAsync'
import { api } from '@/services'
import { formatShortDate } from '@/utils/format'

const statusMeta: Record<ContractStatus, { label: string; className: string }> = {
  SIGNED: { label: 'Assinado', className: 'bg-success-soft text-success' },
  PENDING_SIGNATURE: { label: 'Aguardando assinatura', className: 'bg-accent-soft text-accent-strong' },
  DRAFT: { label: 'Rascunho', className: 'bg-content/5 text-content-muted' },
  CANCELLED: { label: 'Cancelado', className: 'bg-error-soft text-error' },
}

type SortKey = 'date_desc' | 'date_asc' | 'status' | 'client'
type StatusFilter = 'all' | 'SIGNED' | 'CANCELLED'

const sortOptions: { value: SortKey; label: string }[] = [
  { value: 'date_desc', label: 'Mais recentes' },
  { value: 'date_asc', label: 'Mais antigos' },
  { value: 'status', label: 'Status' },
  { value: 'client', label: 'Cliente (A–Z)' },
]

const statusFilterOptions: { value: StatusFilter; label: string }[] = [
  { value: 'all', label: 'Todos os status' },
  { value: 'SIGNED', label: 'Assinados' },
  { value: 'CANCELLED', label: 'Cancelados' },
]

export default function Contracts() {
  const { user } = useAuth()
  const hostId = user?.id ?? ''
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState<SortKey>('date_desc')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')

  const { data, loading, error: loadError, reload } = useAsync(async () => {
    const contracts = await api.contracts.byHost(hostId)
    const bundles = await Promise.all(
      contracts.map(async (c) => {
        const booking = await api.bookings.getById(c.bookingId)
        const client = booking ? await api.users.getById(booking.clientId) : null
        return { contract: c, clientName: client?.name ?? 'Cliente' }
      }),
    )
    return bundles
  }, [hostId])

  const visible = useMemo(() => {
    let list = data ?? []
    if (statusFilter !== 'all') {
      list = list.filter((b) => b.contract.status === statusFilter)
    }
    const q = query.trim().toLowerCase()
    if (q) {
      list = list.filter(
        (b) =>
          b.contract.contractNumber.toLowerCase().includes(q) ||
          b.clientName.toLowerCase().includes(q),
      )
    }
    const sorted = [...list]
    sorted.sort((a, b) => {
      switch (sort) {
        case 'date_asc':
          return a.contract.createdAt.localeCompare(b.contract.createdAt)
        case 'status':
          return a.contract.status.localeCompare(b.contract.status)
        case 'client':
          return a.clientName.localeCompare(b.clientName)
        case 'date_desc':
        default:
          return b.contract.createdAt.localeCompare(a.contract.createdAt)
      }
    })
    return sorted
  }, [data, query, sort, statusFilter])

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold sm:text-3xl">Contratos</h1>
          <p className="text-content-muted">Todos os contratos gerados para suas reservas.</p>
        </div>
        <LinkButton to="/anfitriao/contrato-modelo" variant="secondary">
            <Settings2 className="h-4 w-4" /> Configurar modelo
          </LinkButton>
      </div>

      {/* Busca + filtro de status + ordenação */}
      <div className="mt-6 flex flex-col gap-3 sm:flex-row">
        <div className="flex-1">
          <Input
            leftIcon={<Search className="h-4 w-4" />}
            placeholder="Buscar por número ou cliente"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <div className="sm:w-48">
          <Select
            aria-label="Filtrar por status"
            options={statusFilterOptions}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
          />
        </div>
        <div className="sm:w-56">
          <Select options={sortOptions} value={sort} onChange={(e) => setSort(e.target.value as SortKey)} />
        </div>
      </div>

      <div className="mt-4 overflow-hidden rounded-card border border-line bg-white">
        {loadError ? (
          <ErrorState onRetry={reload} />
        ) : loading ? (
          <Skeleton className="m-4 h-40" />
        ) : !visible.length ? (
          <p className="p-6 text-content-muted">
            {query ? 'Nenhum contrato encontrado para a busca.' : 'Nenhum contrato gerado ainda.'}
          </p>
        ) : (
          <ul className="divide-y divide-line">
            {visible.map(({ contract, clientName }) => {
              const meta = statusMeta[contract.status]
              return (
                <li key={contract.id} className="flex items-center gap-4 p-4">
                  <span className="flex h-10 w-10 items-center justify-center rounded-input bg-surface-alt text-content-muted">
                    <FileText className="h-5 w-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{contract.contractNumber}</p>
                    <p className="text-sm text-content-muted">
                      {clientName} · {formatShortDate(contract.createdAt)}
                    </p>
                  </div>
                  <span className={`hidden rounded-badge px-2 py-0.5 text-xs font-medium sm:inline ${meta.className}`}>
                    {meta.label}
                  </span>
                  <LinkButton
                    to={`/contrato/${contract.id}`}
                    state={{ from: '/anfitriao/contratos', label: 'Contratos' }}
                    variant="secondary"
                    size="sm"
                  >
                    Abrir
                  </LinkButton>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </div>
  )
}
