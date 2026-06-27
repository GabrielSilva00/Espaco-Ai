import type { Api } from './api'
import { mockApi } from './mock'

/**
 * Ponto único de acesso aos serviços. Hoje aponta para a implementação mock
 * (in-memory). Na Fase 8, uma impl Supabase é selecionada por env flag sem
 * alterar nenhuma página/hook que consome `api`.
 */
const useSupabase = import.meta.env.VITE_USE_SUPABASE === 'true'

export const api: Api = useSupabase ? mockApi /* TODO: supabaseApi */ : mockApi

export * from './api'
