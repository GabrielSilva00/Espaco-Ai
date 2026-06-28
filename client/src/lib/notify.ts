import { supabase } from './supabase'

const useSupabase = import.meta.env.VITE_USE_SUPABASE === 'true'

/**
 * Dispara o e-mail de confirmação de reserva (Edge Function `notify`).
 * Fire-and-forget: erros não interrompem o fluxo. No-op em modo mock.
 */
export async function sendBookingConfirmation(bookingId: string): Promise<void> {
  if (!useSupabase) return
  try {
    await supabase.functions.invoke('notify', { body: { bookingId } })
  } catch (e) {
    console.warn('Falha ao enviar e-mail de confirmação:', e)
  }
}
