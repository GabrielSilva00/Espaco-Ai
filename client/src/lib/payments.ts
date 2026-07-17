import { supabase } from './supabase'

const MP_CLIENT_ID = import.meta.env.VITE_MP_CLIENT_ID as string | undefined
const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string | undefined

/** True quando o Mercado Pago está habilitado no frontend. */
export const isMercadoPagoConfigured = (): boolean => !!MP_CLIENT_ID && !!SUPABASE_URL

/**
 * Inicia a conexão OAuth: pede à Edge Function `mp-oauth-start` a URL de
 * autorização com `state` ASSINADO (amarrado ao anfitrião autenticado) e
 * redireciona o navegador. Evita forjar o state de outro anfitrião.
 */
export async function startMercadoPagoConnect(): Promise<void> {
  const { data, error } = await supabase.functions.invoke('mp-oauth-start', { body: {} })
  if (error) throw new Error(error.message)
  const url = (data as { url?: string } | null)?.url
  if (!url) throw new Error('URL de autorização ausente')
  window.location.href = url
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

/**
 * Cria o checkout do LINK DE PAGAMENTO (aluguel manual) via Edge Function
 * `mp-pay-link`. O token do link é a credencial — o pagador não precisa de
 * conta. Retorna a URL do Checkout Pro para redirecionar o cliente.
 */
export async function createPayLinkCheckout(token: string, method: 'CARD' | 'PIX'): Promise<string> {
  const { data, error } = await supabase.functions.invoke('mp-pay-link', {
    body: { token, method },
  })
  if (error) throw new Error(error.message)
  const initPoint = (data as { init_point?: string } | null)?.init_point
  if (!initPoint) throw new Error('Resposta sem init_point do Mercado Pago')
  return initPoint
}
