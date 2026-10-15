import type { EventType, InfraType, SearchFilters } from '@/types'

/**
 * Filtros da busca <-> query string. A URL é a fonte da verdade da página de busca:
 * resultados podem ser compartilhados e o botão Voltar preserva os filtros.
 *
 * Chaves (pt-BR, estáveis — links antigos como `?tipo=` e `?cidade=` continuam válidos):
 * q, cidade, raio, tipo (lista), data, convidados, min, max, infra (lista), nota, ordem.
 */
const list = (v: string | null) => (v ? v.split(',').filter(Boolean) : [])
const num = (v: string | null) => {
  if (!v) return undefined
  const n = Number(v)
  return Number.isFinite(n) && n > 0 ? n : undefined
}

const SORTS = ['relevance', 'price_asc', 'price_desc', 'rating'] as const

export function filtersFromParams(params: URLSearchParams): SearchFilters {
  const guests = num(params.get('convidados'))
  const sort = params.get('ordem')
  return {
    query: params.get('q') || undefined,
    city: params.get('cidade') || undefined,
    radiusKm: num(params.get('raio')),
    eventTypes: list(params.get('tipo')) as EventType[],
    date: params.get('data') || undefined,
    guests,
    minCapacity: guests,
    minPrice: num(params.get('min')),
    maxPrice: num(params.get('max')),
    infra: list(params.get('infra')) as InfraType[],
    minRating: num(params.get('nota')),
    sort: (SORTS as readonly string[]).includes(sort ?? '') ? (sort as SearchFilters['sort']) : 'relevance',
    page: 1,
    limit: 24,
  }
}

export function filtersToParams(f: SearchFilters): URLSearchParams {
  const p = new URLSearchParams()
  const set = (k: string, v: string | number | undefined) => {
    if (v !== undefined && v !== '') p.set(k, String(v))
  }
  set('q', f.query)
  set('cidade', f.city)
  if (f.city) set('raio', f.radiusKm)
  if (f.eventTypes?.length) p.set('tipo', f.eventTypes.join(','))
  set('data', f.date)
  set('convidados', f.minCapacity ?? f.guests)
  set('min', f.minPrice)
  set('max', f.maxPrice)
  if (f.infra?.length) p.set('infra', f.infra.join(','))
  set('nota', f.minRating)
  if (f.sort && f.sort !== 'relevance') p.set('ordem', f.sort)
  return p
}

/** Quantos filtros "de refinamento" estão ativos (para badge e chips). */
export function countActiveFilters(f: SearchFilters): number {
  return (
    (f.query ? 1 : 0) +
    (f.city ? 1 : 0) +
    (f.date ? 1 : 0) +
    (f.minCapacity ? 1 : 0) +
    (f.eventTypes?.length ?? 0) +
    (f.infra?.length ?? 0) +
    (f.minRating ? 1 : 0) +
    (f.minPrice || f.maxPrice ? 1 : 0)
  )
}
