import { X } from 'lucide-react'
import type { SearchFilters } from '@/types'
import { EVENT_TYPE_LABELS, INFRA_LABELS } from '@/utils/constants'
import { formatBRLShort, formatShortDate } from '@/utils/format'

interface Chip {
  key: string
  label: string
  remove: Partial<SearchFilters>
}

function buildChips(f: SearchFilters): Chip[] {
  const chips: Chip[] = []
  if (f.city)
    chips.push({
      key: 'city',
      label: f.radiusKm ? `${f.city} + ${f.radiusKm} km` : f.city,
      remove: { city: undefined, radiusKm: undefined },
    })
  if (f.date) chips.push({ key: 'date', label: formatShortDate(f.date), remove: { date: undefined } })
  if (f.minCapacity)
    chips.push({ key: 'cap', label: `${f.minCapacity}+ pessoas`, remove: { minCapacity: undefined, guests: undefined } })
  f.eventTypes?.forEach((t) =>
    chips.push({ key: `t-${t}`, label: EVENT_TYPE_LABELS[t], remove: { eventTypes: f.eventTypes?.filter((x) => x !== t) } }),
  )
  if (f.minPrice || f.maxPrice) {
    const label =
      f.minPrice && f.maxPrice
        ? `${formatBRLShort(f.minPrice)} – ${formatBRLShort(f.maxPrice)}`
        : f.maxPrice
          ? `Até ${formatBRLShort(f.maxPrice)}`
          : `A partir de ${formatBRLShort(f.minPrice ?? 0)}`
    chips.push({ key: 'price', label, remove: { minPrice: undefined, maxPrice: undefined } })
  }
  if (f.minRating) chips.push({ key: 'rating', label: `Nota ${f.minRating.toLocaleString('pt-BR')}+`, remove: { minRating: undefined } })
  f.infra?.forEach((t) =>
    chips.push({ key: `i-${t}`, label: INFRA_LABELS[t], remove: { infra: f.infra?.filter((x) => x !== t) } }),
  )
  if (f.query) chips.push({ key: 'q', label: `“${f.query}”`, remove: { query: undefined } })
  return chips
}

/** Filtros ativos como chips removíveis — o usuário vê e desfaz cada escolha com um toque. */
export function ActiveFilterChips({
  filters,
  onChange,
  onClear,
}: {
  filters: SearchFilters
  onChange: (patch: Partial<SearchFilters>) => void
  onClear: () => void
}) {
  const chips = buildChips(filters)
  if (chips.length === 0) return null
  return (
    <ul className="flex flex-wrap items-center gap-2" aria-label="Filtros ativos">
      {chips.map((c) => (
        <li key={c.key}>
          <button
            type="button"
            onClick={() => onChange(c.remove)}
            aria-label={`Remover filtro ${c.label}`}
            className="pressable inline-flex h-9 items-center gap-1.5 rounded-full bg-surface-alt pl-3.5 pr-2.5 text-sm font-semibold text-content transition-colors duration-fast hover:bg-line"
          >
            {c.label}
            <X className="h-3.5 w-3.5 text-content-muted" aria-hidden />
          </button>
        </li>
      ))}
      <li>
        <button
          type="button"
          onClick={onClear}
          className="h-9 px-2 text-sm font-semibold text-accent underline-offset-4 hover:underline"
        >
          Limpar tudo
        </button>
      </li>
    </ul>
  )
}
