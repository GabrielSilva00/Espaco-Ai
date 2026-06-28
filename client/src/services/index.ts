import type { Api } from './api'
import { mockApi } from './mock'
import { supabaseApi } from './supabase'

/**
 * Ponto único de acesso aos serviços. Por padrão usa a implementação mock
 * (in-memory). Com `VITE_USE_SUPABASE=true` (+ URL/anon key no .env), passa a
 * usar o Supabase — sem alterar nenhuma página/hook que consome `api`.
 */
const useSupabase = import.meta.env.VITE_USE_SUPABASE === 'true'

export const api: Api = useSupabase ? supabaseApi : mockApi

export * from './api'
