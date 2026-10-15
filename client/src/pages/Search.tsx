import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { CalendarDays, LayoutGrid, LayoutList, MapPin, Navigation, Search as SearchIcon, SearchX, SlidersHorizontal } from 'lucide-react'
import type { SearchFilters } from '@/types'
import { EmptyState } from '@/components/shared/EmptyState'
import { DateInput, SearchSegment, segmentInputClass } from '@/components/shared/SearchFields'
import { SpaceCard } from '@/components/cards/SpaceCard'
import { Button, ErrorState, Select, Sheet, SpaceCardSkeleton } from '@/components/ui'
import { useSpaceSearch } from '@/hooks/useSpaceSearch'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { countActiveFilters, filtersFromParams, filtersToParams } from '@/utils/searchParams'
import { RADIUS_OPTIONS } from '@/utils/geo'
import { cn } from '@/utils/cn'
import { FilterPanel } from './search/FilterPanel'
import { ActiveFilterChips } from './search/ActiveFilterChips'

const sortOptions = [
  { value: 'relevance', label: 'Mais relevantes' },
  { value: 'price_asc', label: 'Menor preço' },
  { value: 'price_desc', label: 'Maior preço' },
  { value: 'rating', label: 'Melhor avaliação' },
]

export default function Search() {
  const [params, setParams] = useSearchParams()
  const [sheetOpen, setSheetOpen] = useState(false)
  const [cols, setCols] = useState<1 | 2>(2)

  // A URL é a fonte da verdade (compartilhável; Voltar preserva os filtros).
  const paramsKey = params.toString()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const filters = useMemo(() => filtersFromParams(params), [paramsKey])
  const update = (patch: Partial<SearchFilters>) =>
    setParams(filtersToParams({ ...filters, ...patch }), { replace: true })
  const clearFilters = () => setParams(filtersToParams({ sort: filters.sort }), { replace: true })

  // Digitação atualiza a URL na hora, mas só busca após 300ms parado.
  const debounced = useDebouncedValue(filters, 300)
  const { data, loading, error, reload } = useSpaceSearch(debounced)
  const results = data?.data ?? []
  const total = data?.meta.total ?? results.length
  const activeCount = countActiveFilters(filters)
  // Filtros do painel lateral (nome, cidade e data ficam no topo)
  const panelCount =
    (filters.eventTypes?.length ?? 0) +
    (filters.infra?.length ?? 0) +
    (filters.minRating ? 1 : 0) +
    (filters.minPrice || filters.maxPrice ? 1 : 0)

  const gridClass = cols === 1 ? 'grid grid-cols-1 gap-6' : 'grid grid-cols-1 gap-x-6 gap-y-8 sm:grid-cols-2 xl:grid-cols-3'
  const countLabel = total === 1 ? '1 espaço' : `${total} espaços`

  return (
    <div className="container-page py-6 sm:py-8">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold sm:text-3xl">
          {filters.city
            ? filters.radiusKm
              ? `Espaços até ${filters.radiusKm} km de ${filters.city}`
              : `Espaços em ${filters.city}`
            : 'Espaços para eventos'}
        </h1>
        <p role="status" aria-live="polite" className="text-content-muted">
          {loading
            ? 'Buscando espaços…'
            : error
              ? 'Não foi possível buscar agora.'
              : total === 1
                ? '1 espaço disponível'
                : `${total} espaços disponíveis`}
        </p>
      </div>

      {/* Nome, cidade e data — sempre visíveis e editáveis ao vivo */}
      <div
        role="search"
        className="mt-5 grid grid-cols-1 gap-0.5 rounded-card border border-line bg-white p-1.5 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_0.9fr_1fr] lg:gap-0 lg:divide-x lg:divide-line"
      >
        <SearchSegment
          icon={SearchIcon}
          label="Buscar"
          onClear={filters.query ? () => update({ query: undefined }) : undefined}
        >
          <input
            type="search"
            value={filters.query ?? ''}
            onChange={(e) => update({ query: e.target.value || undefined })}
            placeholder="Nome do espaço, cidade…"
            aria-label="Buscar pelo nome do espaço"
            className={segmentInputClass}
          />
        </SearchSegment>
        <SearchSegment
          icon={MapPin}
          label="Cidade"
          className="lg:rounded-none lg:px-4"
          onClear={filters.city ? () => update({ city: undefined, radiusKm: undefined }) : undefined}
        >
          <input
            type="text"
            value={filters.city ?? ''}
            onChange={(e) => update({ city: e.target.value || undefined })}
            placeholder="Qualquer cidade"
            autoComplete="address-level2"
            className={segmentInputClass}
          />
        </SearchSegment>
        <SearchSegment icon={Navigation} label="Distância" className="lg:rounded-none lg:px-4">
          <select
            value={filters.city ? (filters.radiusKm ?? '') : ''}
            disabled={!filters.city}
            onChange={(e) => update({ radiusKm: e.target.value ? Number(e.target.value) : undefined })}
            aria-label="Distância a partir da cidade"
            title={filters.city ? undefined : 'Escolha uma cidade primeiro'}
            className={cn(segmentInputClass, 'cursor-pointer appearance-none disabled:cursor-not-allowed disabled:text-content-muted')}
          >
            <option value="">{filters.city ? 'Só a cidade' : 'Escolha a cidade'}</option>
            {RADIUS_OPTIONS.map((km) => (
              <option key={km} value={km}>
                Até {km} km
              </option>
            ))}
          </select>
        </SearchSegment>
        <SearchSegment
          icon={CalendarDays}
          label="Data"
          className="lg:rounded-l-none lg:px-4"
          onClear={filters.date ? () => update({ date: undefined }) : undefined}
        >
          <DateInput
            value={filters.date ?? ''}
            min={new Date().toISOString().slice(0, 10)}
            onChange={(v) => update({ date: v || undefined })}
            ariaLabel="Data do evento"
          />
        </SearchSegment>
      </div>

      <div className="mt-6 flex gap-10">
        {/* Filtros — sidebar desktop */}
        <aside className="hidden w-72 flex-shrink-0 lg:block" aria-label="Filtros">
          <div className="sticky top-24 max-h-[calc(100vh-7rem)] overflow-y-auto pr-2">
            <h2 className="mb-1 text-lg font-semibold">Filtros</h2>
            <FilterPanel filters={filters} onChange={update} />
          </div>
        </aside>

        <div className="min-w-0 flex-1">
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <Button variant="secondary" size="sm" onClick={() => setSheetOpen(true)} className="lg:hidden">
              <SlidersHorizontal className="h-4 w-4" aria-hidden />
              Filtros
              {panelCount > 0 && (
                <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1.5 text-xs text-white">
                  {panelCount}
                </span>
              )}
            </Button>
            <div className="ml-auto flex items-center gap-2">
              <div className="hidden items-center rounded-full border border-line bg-white p-1 sm:flex" role="group" aria-label="Visualização">
                <ViewToggle active={cols === 1} onClick={() => setCols(1)} label="Lista">
                  <LayoutList className="h-4 w-4" aria-hidden />
                </ViewToggle>
                <ViewToggle active={cols === 2} onClick={() => setCols(2)} label="Grade">
                  <LayoutGrid className="h-4 w-4" aria-hidden />
                </ViewToggle>
              </div>
              <div className="w-48">
                <Select
                  options={sortOptions}
                  value={filters.sort}
                  onChange={(e) => update({ sort: e.target.value as SearchFilters['sort'] })}
                  aria-label="Ordenar por"
                  className="h-10"
                />
              </div>
            </div>
          </div>

          {activeCount > 0 && (
            <div className="mb-6">
              <ActiveFilterChips filters={filters} onChange={update} onClear={clearFilters} />
            </div>
          )}

          {error ? (
            <ErrorState onRetry={reload} description="Não conseguimos buscar os espaços. Verifique sua conexão e tente de novo." />
          ) : loading && results.length === 0 ? (
            <div className={gridClass}>
              {Array.from({ length: 6 }).map((_, i) => (
                <SpaceCardSkeleton key={i} />
              ))}
            </div>
          ) : results.length === 0 ? (
            <EmptyState
              icon={SearchX}
              title="Nenhum espaço com esses filtros"
              description="Tente remover algum filtro, mudar a data ou ampliar a faixa de preço."
              action={
                activeCount > 0 ? (
                  <Button variant="secondary" onClick={clearFilters}>
                    Limpar filtros
                  </Button>
                ) : undefined
              }
            />
          ) : (
            // Mantém os resultados antigos visíveis (esmaecidos) enquanto a nova busca carrega
            <div className={cn(gridClass, 'transition-opacity duration-base', loading && 'opacity-60')} aria-busy={loading}>
              {results.map((s) => (
                <SpaceCard key={s.id} space={s} square={cols === 2} />
              ))}
            </div>
          )}
        </div>
      </div>

      <Sheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title="Filtros"
        footer={
          <div className="flex items-center gap-3">
            {panelCount > 0 && (
              <Button variant="ghost" onClick={clearFilters}>
                Limpar
              </Button>
            )}
            <Button fullWidth size="lg" onClick={() => setSheetOpen(false)} loading={loading}>
              {loading ? 'Buscando…' : total === 0 ? 'Nenhum espaço' : `Ver ${countLabel}`}
            </Button>
          </div>
        }
      >
        <FilterPanel filters={filters} onChange={update} />
      </Sheet>
    </div>
  )
}

function ViewToggle({
  active,
  onClick,
  label,
  children,
}: {
  active: boolean
  onClick: () => void
  label: string
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-pressed={active}
      className={cn(
        'flex h-8 w-8 items-center justify-center rounded-full transition-colors duration-fast',
        active ? 'bg-content text-white' : 'text-content-muted hover:bg-surface-alt',
      )}
    >
      {children}
    </button>
  )
}
