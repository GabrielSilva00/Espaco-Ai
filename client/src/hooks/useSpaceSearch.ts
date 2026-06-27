import type { SearchFilters } from '@/types'
import { api } from '@/services'
import { useAsync } from './useAsync'

/** Busca paginada de espaços a partir de um conjunto de filtros. */
export function useSpaceSearch(filters: SearchFilters) {
  const key = JSON.stringify(filters)
  return useAsync(() => api.spaces.search(filters), [key])
}
