import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ChevronDown, LayoutGrid, LayoutList, MapPin, Search as SearchIcon, SlidersHorizontal, SearchX, CalendarHeart, Wallet, Users, Wrench, Star } from 'lucide-react'
import type { EventType, InfraType, SearchFilters } from '@/types'
import { SearchBar } from '@/components/shared/SearchBar'
import { LucideIcon } from '@/components/shared/LucideIcon'
import { EmptyState } from '@/components/shared/EmptyState'
import { SpaceCard } from '@/components/cards/SpaceCard'
import { Badge, Button, Checkbox, Select, Sheet, SpaceCardSkeleton } from '@/components/ui'
import { useSpaceSearch } from '@/hooks/useSpaceSearch'
import {
  EVENT_TYPE_ICONS,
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
    city: params.get('cidade') ?? undefined,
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
    (filters.query ? 1 : 0) +
    (filters.city ? 1 : 0) +
    (filters.eventTypes?.length ?? 0) +
    (filters.infra?.length ?? 0) +
    (filters.minRating ? 1 : 0) +
    (filters.maxPrice ? 1 : 0)

  const clearFilters = () =>
    setFilters((f) => ({
      ...f,
      query: undefined,
      city: undefined,
      eventTypes: [],
      infra: [],
      minRating: undefined,
      minPrice: undefined,
      maxPrice: undefined,
      minCapacity: undefined,
    }))

  const panel = (
    <FilterPanel
      filters={filters}
      activeCount={activeCount}
      onToggleEvent={toggleEvent}
      onToggleInfra={toggleInfra}
      onChange={(patch) => setFilters((f) => ({ ...f, ...patch }))}
      onClear={clearFilters}
    />
  )

  const results = data?.data ?? []
  const gridClass =
    cols === 1
      ? 'grid gap-5 grid-cols-1'
      : 'grid gap-5 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'

  return (
    <div className="container-page py-6">
      {/* Título da página: só para SEO e leitor de tela — o layout usa a barra de busca. */}
      <h1 className="sr-only">
        {filters.city
          ? `Espaços para eventos em ${filters.city}`
          : 'Buscar espaços para eventos'}
      </h1>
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
                  className={`flex h-8 w-8 items-center justify-center rounded-input ${cols === 1 ? 'bg-primary text-white' : 'text-content-muted hover:bg-surface-alt'}`}
                >
                  <LayoutList className="h-4 w-4" />
                </button>
                <button
                  onClick={() => setCols(2)}
                  aria-label="Duas colunas"
                  aria-pressed={cols === 2}
                  className={`flex h-8 w-8 items-center justify-center rounded-input ${cols === 2 ? 'bg-primary text-white' : 'text-content-muted hover:bg-surface-alt'}`}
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

          {!loading && results.length > 0 && (
            <p role="status" aria-live="polite" className="mb-4 text-sm text-content-muted">
              {data?.meta.total === 1
                ? '1 espaço encontrado'
                : `${data?.meta.total ?? results.length} espaços encontrados`}
            </p>
          )}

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
                <Button variant="secondary" onClick={clearFilters}>
                  Limpar filtros
                </Button>
              }
            />
          ) : (
            <div className={gridClass}>
              {results.map((s) => (
                <SpaceCard key={s.id} space={s} square={cols === 2} />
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
  activeCount: number
  onToggleEvent: (type: EventType) => void
  onToggleInfra: (type: InfraType) => void
  onChange: (patch: Partial<SearchFilters>) => void
  onClear: () => void
}

function FilterPanel({ filters, activeCount, onToggleEvent, onToggleInfra, onChange, onClear }: FilterPanelProps) {
  return (
    <div className="overflow-hidden rounded-card border border-line bg-white">
      {/* Cabeçalho do painel */}
      <div className="flex items-center justify-between gap-2 border-b border-line bg-surface-alt/50 px-4 py-3">
        <span className="inline-flex items-center gap-2 font-display text-base font-semibold text-content">
          <SlidersHorizontal className="h-4 w-4 text-accent" />
          Filtros
          {activeCount > 0 && (
            <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1.5 text-xs font-semibold text-white">
              {activeCount}
            </span>
          )}
        </span>
        {activeCount > 0 && (
          <button
            type="button"
            onClick={onClear}
            className="text-xs font-medium text-accent underline-offset-2 hover:underline"
          >
            Limpar
          </button>
        )}
      </div>

      {/* Busca por nome e cidade */}
      <div className="space-y-2.5 border-b border-line px-4 py-3.5">
        <div className="relative">
          <SearchIcon className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-content-muted" />
          <input
            type="search"
            placeholder="Nome do espaço"
            value={filters.query ?? ''}
            onChange={(e) => onChange({ query: e.target.value || undefined })}
            aria-label="Buscar por nome do espaço"
            className="h-10 w-full rounded-input border border-line-strong pl-9 pr-2 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary"
          />
        </div>
        <div className="relative">
          <MapPin className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-content-muted" />
          <input
            type="text"
            placeholder="Cidade"
            value={filters.city ?? ''}
            onChange={(e) => onChange({ city: e.target.value || undefined })}
            aria-label="Filtrar por cidade"
            className="h-10 w-full rounded-input border border-line-strong pl-9 pr-2 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary"
          />
        </div>
      </div>

      <div className="divide-y divide-line">
        <FilterGroup title="Tipo de evento" icon={CalendarHeart} defaultOpen={false} count={filters.eventTypes?.length ?? 0}>
          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-1">
            {ALL_EVENTS.map((type) => {
              const active = filters.eventTypes?.includes(type) ?? false
              return (
                <button
                  key={type}
                  type="button"
                  onClick={() => onToggleEvent(type)}
                  aria-pressed={active}
                  className={`inline-flex items-center gap-2 rounded-input border px-2.5 py-2 text-left text-sm transition-colors ${
                    active
                      ? 'border-primary bg-primary/5 font-medium text-primary'
                      : 'border-line text-content hover:border-primary/40 hover:bg-surface-alt'
                  }`}
                >
                  <LucideIcon
                    name={EVENT_TYPE_ICONS[type]}
                    className={`h-4 w-4 flex-shrink-0 ${active ? 'text-primary' : 'text-content-muted'}`}
                  />
                  <span className="leading-tight">{EVENT_TYPE_LABELS[type]}</span>
                </button>
              )
            })}
          </div>
        </FilterGroup>

        <FilterGroup title="Faixa de preço" icon={Wallet} count={filters.minPrice || filters.maxPrice ? 1 : 0}>
          <div className="flex items-center gap-2">
            <input
              type="number"
              placeholder="Mín"
              aria-label="Preço mínimo por período, em reais"
              value={filters.minPrice ?? ''}
              onChange={(e) => onChange({ minPrice: e.target.value ? Number(e.target.value) : undefined })}
              className="h-10 w-full rounded-input border border-line-strong px-2 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary"
            />
            <span className="text-content-muted">–</span>
            <input
              type="number"
              placeholder="Máx"
              aria-label="Preço máximo por período, em reais"
              value={filters.maxPrice ?? ''}
              onChange={(e) => onChange({ maxPrice: e.target.value ? Number(e.target.value) : undefined })}
              className="h-10 w-full rounded-input border border-line-strong px-2 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>
          <p className="mt-1.5 text-xs text-content-muted">Valor por período</p>
          {filters.maxPrice ? (
            <p className="mt-0.5 text-xs font-medium text-accent">até {formatBRLShort(filters.maxPrice)}</p>
          ) : null}
        </FilterGroup>

        <FilterGroup title="Capacidade mínima" icon={Users} count={filters.minCapacity ? 1 : 0}>
          <input
            type="number"
            placeholder="Nº de convidados"
            aria-label="Capacidade mínima, em número de convidados"
            value={filters.minCapacity ?? ''}
            onChange={(e) => onChange({ minCapacity: e.target.value ? Number(e.target.value) : undefined })}
            className="h-10 w-full rounded-input border border-line-strong px-2 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary"
          />
        </FilterGroup>

        <FilterGroup title="Infraestrutura" icon={Wrench} defaultOpen={false} count={filters.infra?.length ?? 0}>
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

        <FilterGroup title="Avaliação mínima" icon={Star} count={filters.minRating ? 1 : 0}>
          <div className="flex gap-2">
            {[4, 4.5, 4.8].map((r) => (
              <button
                key={r}
                onClick={() => onChange({ minRating: filters.minRating === r ? undefined : r })}
                className={`inline-flex items-center gap-1 rounded-input border px-3 py-1.5 text-sm font-medium transition-colors ${
                  filters.minRating === r
                    ? 'border-primary bg-primary text-white'
                    : 'border-line text-content hover:border-primary/40 hover:bg-surface-alt'
                }`}
              >
                <Star className={`h-3.5 w-3.5 ${filters.minRating === r ? 'fill-white' : 'fill-accent text-accent'}`} />
                {r}+
              </button>
            ))}
          </div>
        </FilterGroup>
      </div>
    </div>
  )
}

function FilterGroup({
  title,
  icon: Icon,
  count = 0,
  children,
  defaultOpen = true,
}: {
  title: string
  icon: React.ComponentType<{ className?: string }>
  count?: number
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
        className="flex w-full items-center gap-2 py-3.5 text-left font-sans text-sm font-semibold text-content"
      >
        <Icon className="h-4 w-4 flex-shrink-0 text-accent" />
        {title}
        {count > 0 && (
          <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-accent/15 px-1 text-[11px] font-semibold text-accent-hover">
            {count}
          </span>
        )}
        <ChevronDown
          className={`ml-auto h-4 w-4 flex-shrink-0 text-content-muted transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>
      {open && <div className="pb-4">{children}</div>}
    </div>
  )
}
