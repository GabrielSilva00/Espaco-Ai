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
 * Public key do anfitrião do espaço da reserva, para o Checkout Transparente
 * (Bricks) tokenizar o cartão NO NAVEGADOR. Retorna null se o anfitrião não
 * conectou o Mercado Pago (cai no fluxo de redirecionamento/simulado).
 */
export async function getCheckoutPublicKey(bookingId: string): Promise<string | null> {
  const { data, error } = await supabase.rpc('checkout_public_key', { p_booking_id: bookingId })
  if (error) throw new Error(error.message)
  return (data as string | null) ?? null
}

/** Resultado do processamento de um pagamento (cartão ou Pix). */
export interface ProcessPaymentResult {
  status: string
  status_detail?: string
  payment_id?: number | string
  qr_code?: string | null
  qr_code_base64?: string | null
  ticket_url?: string | null
}

/**
 * Processa o pagamento embutido (Checkout Transparente). Recebe o `formData`
 * do Payment Brick — que já contém o TOKEN do cartão gerado no navegador — e
 * cria o pagamento com split via Edge Function `mp-process-payment`.
 */
export async function processPayment(
  bookingId: string,
  formData: {
    token?: string
    installments?: number
    payment_method_id: string
    issuer_id?: string
    payer?: unknown
  },
): Promise<ProcessPaymentResult> {
  const { data, error } = await supabase.functions.invoke('mp-process-payment', {
    body: {
      bookingId,
      token: formData.token,
      installments: formData.installments,
      paymentMethodId: formData.payment_method_id,
      issuerId: formData.issuer_id,
      payer: formData.payer,
    },
  })
  if (error) throw new Error(error.message)
  return data as ProcessPaymentResult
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
