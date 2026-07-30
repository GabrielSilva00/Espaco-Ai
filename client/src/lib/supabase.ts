import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

if (import.meta.env.VITE_USE_SUPABASE === 'true' && (!url || !anonKey)) {
  // Falha cedo e com mensagem clara se o modo Supabase estiver ligado sem credenciais.
  throw new Error(
    'VITE_USE_SUPABASE=true mas VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY não foram definidos no .env',
  )
}

/**
 * Cliente Supabase compartilhado. Só é efetivamente usado quando
 * VITE_USE_SUPABASE=true (ver services/index.ts). Em modo mock, este módulo
 * não chega a ser importado.
 */
// `||` (não `??`): variável declarada vazia no .env é string vazia, e
// `createClient('')` lança "supabaseUrl is required", derrubando o app todo.
export const supabase = createClient(url || 'http://localhost', anonKey || 'anon', {
  auth: { persistSession: true, autoRefreshToken: true },
})
