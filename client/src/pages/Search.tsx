import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ChevronDown, LayoutGrid, LayoutList, SlidersHorizontal, SearchX } from 'lucide-react'
import type { EventType, InfraType, SearchFilters } from '@/types'
import { SearchBar } from '@/components/shared/SearchBar'
import { LucideIcon } from '@/components/shared/LucideIcon'
import { EmptyState } from '@/components/shared/EmptyState'
import { SpaceCard } from '@/components/cards/SpaceCard'
import { Badge, Button, Checkbox, Select, Sheet, SpaceCardSkeleton } from '@/components/ui'
import { useSpaceSearch } from '@/hooks/useSpaceSearch'
import {
  EVENT_TYPE_LABELS,
  INFRA_ICONS,
  INFRA_LABELS,
} from '@/utils/constants'
import { formatBRLShort } from '@/utils/format'

const ALL_EVENTS = Object.keys(EVENT_TYPE_LABELS) as EventType[]
const ALL_INFRA = Object.keys(INFRA_LABELS) as InfraType[]

const sortOptions = [
  { value: 'relevance', label: 'Relevância' },
  { value: 'price_asc', label: 'Menor preço' },
  { value: 'price_desc', label: 'Maior preço' },
  { value: 'rating', label: 'Melhor avaliação' },
]

export default function Search() {
  const [params] = useSearchParams()
  const [sheetOpen, setSheetOpen] = useState(false)
  const [cols, setCols] = useState<1 | 2>(2)

  const [filters, setFilters] = useState<SearchFilters>(() => ({
    query: params.get('q') ?? undefined,
    eventTypes: params.get('tipo') ? [params.get('tipo') as EventType] : [],
    guests: params.get('convidados') ? Number(params.get('convidados')) : undefined,
    minCapacity: params.get('convidados') ? Number(params.get('convidados')) : undefined,
    date: params.get('data') ?? undefined,
    infra: [],
    sort: 'relevance',
    page: 1,
    limit: 12,
  }))

  const { data, loading } = useSpaceSearch(filters)

  const toggleEvent = (type: EventType) =>
    setFilters((f) => ({
      ...f,
      eventTypes: f.eventTypes?.includes(type)
        ? f.eventTypes.filter((t) => t !== type)
        : [...(f.eventTypes ?? []), type],
    }))

  const toggleInfra = (type: InfraType) =>
    setFilters((f) => ({
      ...f,
      infra: f.infra?.includes(type)
        ? f.infra.filter((t) => t !== type)
        : [...(f.infra ?? []), type],
    }))

  const activeCount =
    (filters.eventTypes?.length ?? 0) +
    (filters.infra?.length ?? 0) +
    (filters.minRating ? 1 : 0) +
    (filters.maxPrice ? 1 : 0)

  const panel = (
    <FilterPanel
      filters={filters}
      onToggleEvent={toggleEvent}
      onToggleInfra={toggleInfra}
      onChange={(patch) => setFilters((f) => ({ ...f, ...patch }))}
    />
  )

  const results = data?.data ?? []
  const gridClass = cols === 1 ? 'grid gap-5 grid-cols-1' : 'grid gap-5 grid-cols-1 sm:grid-cols-2'

  return (
    <div className="container-page py-6">
      <div className="mb-6">
        <SearchBar
          variant="page"
          initial={{
            eventType: filters.eventTypes?.[0],
            date: filters.date,
            guests: filters.guests ? String(filters.guests) : '',
          }}
        />
      </div>

      <div className="flex gap-8">
        {/* Filtros — sidebar desktop */}
        <aside className="hidden w-64 flex-shrink-0 lg:block">
          <div className="sticky top-20">{panel}</div>
        </aside>

        <div className="min-w-0 flex-1">
          <div className="mb-4 flex items-center justify-between gap-3">
            <button
              onClick={() => setSheetOpen(true)}
              className="inline-flex items-center gap-2 rounded-input border border-line px-3 py-2 text-sm font-medium lg:hidden"
            >
              <SlidersHorizontal className="h-4 w-4" />
              Filtros
              {activeCount > 0 && <Badge tone="accent">{activeCount}</Badge>}
            </button>
            <div className="ml-auto flex items-center gap-2">
              {/* Alternador de colunas (1 ou 2) */}
              <div className="hidden items-center rounded-input border border-line p-0.5 sm:flex" role="group" aria-label="Colunas">
                <button
                  onClick={() => setCols(1)}
                  aria-label="Uma coluna"
                  aria-pressed={cols === 1}
                  className={`flex h-8 w-8 items-center justify-center rounded-[3px] ${cols === 1 ? 'bg-primary text-white' : 'text-content-muted hover:bg-surface-alt'}`}
                >
                  <LayoutList className="h-4 w-4" />
                </button>
                <button
                  onClick={() => setCols(2)}
                  aria-label="Duas colunas"
                  aria-pressed={cols === 2}
                  className={`flex h-8 w-8 items-center justify-center rounded-[3px] ${cols === 2 ? 'bg-primary text-white' : 'text-content-muted hover:bg-surface-alt'}`}
                >
                  <LayoutGrid className="h-4 w-4" />
                </button>
              </div>
              <div className="w-44">
                <Select
                  options={sortOptions}
                  value={filters.sort}
                  onChange={(e) =>
                    setFilters((f) => ({ ...f, sort: e.target.value as SearchFilters['sort'] }))
                  }
                  aria-label="Ordenar"
                />
              </div>
            </div>
          </div>

          {loading ? (
            <div className={gridClass}>
              {Array.from({ length: 4 }).map((_, i) => (
                <SpaceCardSkeleton key={i} />
              ))}
            </div>
          ) : results.length === 0 ? (
            <EmptyState
              icon={SearchX}
              title="Nenhum espaço encontrado"
              description="Tente ajustar os filtros ou ampliar a faixa de preço e capacidade."
              action={
                <Button variant="secondary" onClick={() => setFilters((f) => ({ ...f, eventTypes: [], infra: [], minRating: undefined, maxPrice: undefined, minCapacity: undefined }))}>
                  Limpar filtros
                </Button>
              }
            />
          ) : (
            <div className={gridClass}>
              {results.map((s) => (
                <SpaceCard key={s.id} space={s} />
              ))}
            </div>
          )}
        </div>
      </div>

      <Sheet open={sheetOpen} onClose={() => setSheetOpen(false)} title="Filtros">
        {panel}
        <Button fullWidth className="mt-4" onClick={() => setSheetOpen(false)}>
          Ver {data?.meta.total ?? 0} espaços
        </Button>
      </Sheet>
    </div>
  )
}

interface FilterPanelProps {
  filters: SearchFilters
  onToggleEvent: (type: EventType) => void
  onToggleInfra: (type: InfraType) => void
  onChange: (patch: Partial<SearchFilters>) => void
}

function FilterPanel({ filters, onToggleEvent, onToggleInfra, onChange }: FilterPanelProps) {
  return (
    <div className="divide-y divide-line rounded-card border border-line bg-white">
      <FilterGroup title="Tipo de evento" defaultOpen={false}>
        <div className="space-y-2">
          {ALL_EVENTS.map((type) => (
            <Checkbox
              key={type}
              label={EVENT_TYPE_LABELS[type]}
              checked={filters.eventTypes?.includes(type) ?? false}
              onChange={() => onToggleEvent(type)}
            />
          ))}
        </div>
      </FilterGroup>

      <FilterGroup title="Faixa de preço (por período)">
        <div className="flex items-center gap-2">
          <input
            type="number"
            placeholder="Mín"
            value={filters.minPrice ?? ''}
            onChange={(e) => onChange({ minPrice: e.target.value ? Number(e.target.value) : undefined })}
            className="h-10 w-full rounded-input border border-line px-2 text-sm focus:border-primary focus:outline-none"
          />
          <span className="text-content-muted">–</span>
          <input
            type="number"
            placeholder="Máx"
            value={filters.maxPrice ?? ''}
            onChange={(e) => onChange({ maxPrice: e.target.value ? Number(e.target.value) : undefined })}
            className="h-10 w-full rounded-input border border-line px-2 text-sm focus:border-primary focus:outline-none"
          />
        </div>
        {filters.maxPrice ? (
          <p className="mt-1 text-xs text-content-muted">até {formatBRLShort(filters.maxPrice)}</p>
        ) : null}
      </FilterGroup>

      <FilterGroup title="Capacidade mínima">
        <input
          type="number"
          placeholder="Nº de convidados"
          value={filters.minCapacity ?? ''}
          onChange={(e) => onChange({ minCapacity: e.target.value ? Number(e.target.value) : undefined })}
          className="h-10 w-full rounded-input border border-line px-2 text-sm focus:border-primary focus:outline-none"
        />
      </FilterGroup>

      <FilterGroup title="Infraestrutura" defaultOpen={false}>
        <div className="space-y-2">
          {ALL_INFRA.map((type) => (
            <Checkbox
              key={type}
              checked={filters.infra?.includes(type) ?? false}
              onChange={() => onToggleInfra(type)}
              label={
                <span className="inline-flex items-center gap-2">
                  <LucideIcon name={INFRA_ICONS[type]} className="h-4 w-4 text-content-muted" />
                  {INFRA_LABELS[type]}
                </span>
              }
            />
          ))}
        </div>
      </FilterGroup>

      <FilterGroup title="Avaliação mínima">
        <div className="flex gap-2">
          {[4, 4.5, 4.8].map((r) => (
            <button
              key={r}
              onClick={() => onChange({ minRating: filters.minRating === r ? undefined : r })}
              className={`rounded-input border px-3 py-1.5 text-sm transition-colors ${
                filters.minRating === r ? 'border-primary bg-primary text-white' : 'border-line text-content'
              }`}
            >
              {r}+
            </button>
          ))}
        </div>
      </FilterGroup>
    </div>
  )
}

function FilterGroup({
  title,
  children,
  defaultOpen = true,
}: {
  title: string
  children: React.ReactNode
  defaultOpen?: boolean
}) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <div className="px-4">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex w-full items-center justify-between py-3.5 text-left font-sans text-sm font-semibold text-content"
      >
        {title}
        <ChevronDown
          className={`h-4 w-4 flex-shrink-0 text-content-muted transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>
      {open && <div className="pb-4">{children}</div>}
    </div>
  )
}
