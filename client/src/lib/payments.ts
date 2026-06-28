import { supabase } from './supabase'

const MP_CLIENT_ID = import.meta.env.VITE_MP_CLIENT_ID as string | undefined
const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string | undefined

/** True quando há client_id do MP + URL do Supabase configurados. */
export const isMercadoPagoConfigured = (): boolean => !!MP_CLIENT_ID && !!SUPABASE_URL

/**
 * URL de autorização OAuth do Mercado Pago. `state` carrega o id do anfitrião
 * para o callback (Edge Function mp-oauth) saber de quem são os tokens.
 */
export function mercadoPagoAuthUrl(hostId: string): string {
  const params = new URLSearchParams({
    client_id: MP_CLIENT_ID ?? '',
    response_type: 'code',
    platform_id: 'mp',
    state: hostId,
    redirect_uri: `${SUPABASE_URL}/functions/v1/mp-oauth`,
  })
  return `https://auth.mercadopago.com/authorization?${params.toString()}`
}

/**
 * Cria a preferência de pagamento com split (Edge Function mp-create-preference)
 * e retorna o init_point (URL do Checkout Pro) para redirecionar o cliente.
 */
export async function createCheckoutPreference(bookingId: string): Promise<string> {
  const { data, error } = await supabase.functions.invoke('mp-create-preference', {
    body: { bookingId },
  })
  if (error) throw new Error(error.message)
  const initPoint = (data as { init_point?: string } | null)?.init_point
  if (!initPoint) throw new Error('Resposta sem init_point do Mercado Pago')
  return initPoint
}
