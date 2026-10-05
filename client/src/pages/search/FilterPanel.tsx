import { useState } from 'react'
import { ChevronDown, Search as SearchIcon, Star } from 'lucide-react'
import type { EventType, InfraType, SearchFilters } from '@/types'
import { LucideIcon } from '@/components/shared/LucideIcon'
import { Checkbox } from '@/components/ui'
import { EVENT_TYPE_ICONS, EVENT_TYPE_LABELS, INFRA_ICONS, INFRA_LABELS } from '@/utils/constants'
import { cn } from '@/utils/cn'

const ALL_EVENTS = Object.keys(EVENT_TYPE_LABELS).filter((t) => t !== 'ANY') as EventType[]
const ALL_INFRA = Object.keys(INFRA_LABELS) as InfraType[]

interface FilterPanelProps {
  filters: SearchFilters
  onChange: (patch: Partial<SearchFilters>) => void
}

const smallInput =
  'h-11 w-full rounded-input border-[1.5px] border-line-strong bg-white px-3 text-base text-content transition-[border-color,box-shadow] duration-fast focus:border-accent focus:outline-none focus:ring-4 focus:ring-accent/15'

/** Filtros de refinamento (tipo, preço, infraestrutura, nota, nome). Onde/quando/quantos ficam no topo. */
export function FilterPanel({ filters, onChange }: FilterPanelProps) {
  const toggle = <T extends string>(list: T[] | undefined, v: T) =>
    list?.includes(v) ? list.filter((x) => x !== v) : [...(list ?? []), v]

  return (
    <div className="divide-y divide-line">
      <FilterGroup title="Tipo de evento" count={filters.eventTypes?.length ?? 0}>
        <div className="flex flex-wrap gap-2">
          {ALL_EVENTS.map((type) => {
            const active = filters.eventTypes?.includes(type) ?? false
            return (
              <button
                key={type}
                type="button"
                onClick={() => onChange({ eventTypes: toggle(filters.eventTypes, type) })}
                aria-pressed={active}
                className={cn(
                  'pressable inline-flex h-10 items-center gap-2 rounded-full border-[1.5px] px-3.5 text-sm font-semibold transition-colors duration-fast',
                  active
                    ? 'border-content bg-content text-white'
                    : 'border-line bg-white text-content hover:border-content-muted',
                )}
              >
                <LucideIcon name={EVENT_TYPE_ICONS[type]} className="h-4 w-4 flex-shrink-0" />
                {EVENT_TYPE_LABELS[type]}
              </button>
            )
          })}
        </div>
      </FilterGroup>

      <FilterGroup title="Preço por período" count={filters.minPrice || filters.maxPrice ? 1 : 0}>
        <div className="flex items-center gap-2">
          <label className="flex-1">
            <span className="mb-1 block text-xs font-semibold text-content-muted">Mínimo (R$)</span>
            <input
              type="number"
              inputMode="numeric"
              min={0}
              value={filters.minPrice ?? ''}
              onChange={(e) => onChange({ minPrice: e.target.value ? Number(e.target.value) : undefined })}
              className={smallInput}
            />
          </label>
          <span className="mt-5 text-content-muted" aria-hidden>
            –
          </span>
          <label className="flex-1">
            <span className="mb-1 block text-xs font-semibold text-content-muted">Máximo (R$)</span>
            <input
              type="number"
              inputMode="numeric"
              min={0}
              value={filters.maxPrice ?? ''}
              onChange={(e) => onChange({ maxPrice: e.target.value ? Number(e.target.value) : undefined })}
              className={smallInput}
            />
          </label>
        </div>
      </FilterGroup>

      <FilterGroup title="Avaliação mínima" count={filters.minRating ? 1 : 0}>
        <div className="flex flex-wrap gap-2">
          {[4, 4.5, 4.8].map((r) => {
            const active = filters.minRating === r
            return (
              <button
                key={r}
                type="button"
                aria-pressed={active}
                onClick={() => onChange({ minRating: active ? undefined : r })}
                className={cn(
                  'pressable inline-flex h-10 items-center gap-1.5 rounded-full border-[1.5px] px-3.5 text-sm font-semibold transition-colors duration-fast',
                  active ? 'border-content bg-content text-white' : 'border-line bg-white text-content hover:border-content-muted',
                )}
              >
                <Star className={cn('h-3.5 w-3.5', active ? 'fill-white' : 'fill-gold text-gold')} aria-hidden />
                {r.toLocaleString('pt-BR')}+
              </button>
            )
          })}
        </div>
      </FilterGroup>

      <FilterGroup title="Infraestrutura" count={filters.infra?.length ?? 0} defaultOpen={(filters.infra?.length ?? 0) > 0}>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
          {ALL_INFRA.map((type) => (
            <Checkbox
              key={type}
              checked={filters.infra?.includes(type) ?? false}
              onChange={() => onChange({ infra: toggle(filters.infra, type) })}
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

      <FilterGroup title="Nome do espaço" count={filters.query ? 1 : 0} defaultOpen={!!filters.query}>
        <div className="relative">
          <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-content-muted" aria-hidden />
          <input
            type="search"
            placeholder="Ex.: Villa Aurora"
            value={filters.query ?? ''}
            onChange={(e) => onChange({ query: e.target.value || undefined })}
            aria-label="Buscar pelo nome do espaço"
            className={cn(smallInput, 'pl-9')}
          />
        </div>
      </FilterGroup>
    </div>
  )
}

function FilterGroup({
  title,
  count = 0,
  children,
  defaultOpen = true,
}: {
  title: string
  count?: number
  children: React.ReactNode
  defaultOpen?: boolean
}) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <div className="py-1">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex min-h-[48px] w-full items-center gap-2 text-left text-base font-semibold text-content"
      >
        {title}
        {count > 0 && (
          <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1.5 text-xs font-semibold text-white">
            {count}
          </span>
        )}
        <ChevronDown
          className={cn('ml-auto h-4 w-4 flex-shrink-0 text-content-muted transition-transform duration-base ease-soft', open && 'rotate-180')}
          aria-hidden
        />
      </button>
      {open && <div className="pb-4">{children}</div>}
    </div>
  )
}
