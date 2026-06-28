import { supabase } from './supabase'

const useSupabase = import.meta.env.VITE_USE_SUPABASE === 'true'

/**
 * Solicita a exclusão (anonimização) da conta do usuário autenticado.
 * No Supabase, chama a Edge Function `delete-account`. No mock, é no-op
 * (o chamador apenas faz logout em seguida).
 */
export async function deleteAccount(): Promise<void> {
  if (!useSupabase) return
  const { error } = await supabase.functions.invoke('delete-account', { body: {} })
  if (error) throw new Error(error.message)
}
