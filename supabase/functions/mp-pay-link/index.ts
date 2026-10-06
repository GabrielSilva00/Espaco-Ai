// Edge Function: mp-pay-link
// Cria a preferência do Checkout Pro para um LINK DE PAGAMENTO (aluguel
// manual). O pagador não precisa estar autenticado: o token do link é a
// credencial. Split: marketplace_fee = taxa de serviço da plataforma; o
// restante vai para a conta Mercado Pago do anfitrião (OAuth).
// O pagamento só é confirmado pelo mp-webhook — nunca aqui.
//
// Variáveis: APP_URL, MP_WEBHOOK_URL, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { MP_API, corsHeaders, json } from '../_shared/cors.ts'
import { rateLimitOk } from '../_shared/sign.ts'

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })

  try {
    const { token, method } = await req.json()
    if (!token) return json({ error: 'token é obrigatório' }, 400)

    const admin = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    )

    if (!(await rateLimitOk(admin, `paylink:${token}`, 10, 60))) {
      return json({ error: 'Muitas requisições. Aguarde um instante.' }, 429)
    }

    // Reserva manual associada ao token (a credencial do pagador é o próprio link)
    const { data: booking } = await admin
      .from('bookings')
      .select('*')
      .eq('payment_link_token', token)
      .maybeSingle()
    if (!booking) return json({ error: 'Link de pagamento inválido ou cancelado' }, 404)
    if (!booking.is_manual) return json({ error: 'Reserva inválida para link de pagamento' }, 400)
    if (booking.is_paid) return json({ error: 'Este aluguel já foi pago' }, 409)

    const { data: space } = await admin
      .from('spaces')
      .select('name, host_id')
      .eq('id', booking.space_id)
      .single()
    if (!space) return json({ error: 'Espaço não encontrado' }, 404)

    // Token do vendedor (anfitrião) para o split
    const { data: cred } = await admin
      .from('mp_credentials')
      .select('access_token')
      .eq('host_id', space.host_id)
      .single()
    if (!cred?.access_token) return json({ error: 'Anfitrião não conectou o Mercado Pago' }, 409)

    // Taxa de serviço da plataforma (fonte única: site_settings)
    const { data: settings } = await admin
      .from('site_settings')
      .select('service_fee_rate')
      .eq('id', 1)
      .maybeSingle()
    // Sem taxa configurada, ABORTA: arbitrar um valor faria a plataforma cobrar
    // errado em silêncio (antes caía para 5%).
    const rate = Number(settings?.service_fee_rate)
    if (!Number.isFinite(rate) || rate < 0 || rate >= 1) {
      return json(
        { error: 'Taxa de serviço não configurada. Defina o valor em /admin/taxa.' },
        500,
      )
    }
    const total = Number(booking.total_price)
    // Mesma base do trigger compute_booking_total: o SUBTOTAL da reserva
    // (breakdown.total), não o total_price. Hoje coincidem; a base explícita
    // evita divergência se um dos dois mudar.
    const feeBase = Number(booking.breakdown?.total ?? total)
    // Reserva de boas-vindas (fee_waived, decidido em generate_payment_link): sem comissão.
    let marketplaceFee = booking.fee_waived ? 0 : Math.round(feeBase * rate)
    if (!(marketplaceFee > 0) || marketplaceFee >= total) marketplaceFee = 0

    // Marca a intenção de pagamento (estado "processando" na UI)
    await admin
      .from('bookings')
      .update({
        payment_method: method === 'CARD' ? 'CARD' : 'PIX',
        manual_payment_type: 'PAYMENT_LINK',
      })
      .eq('id', booking.id)

    const appUrl = Deno.env.get('APP_URL') ?? ''
    // Restringe os meios de pagamento à escolha do cliente (Pix vs. cartão)
    const paymentMethods =
      method === 'PIX'
        ? { excluded_payment_types: [{ id: 'credit_card' }, { id: 'debit_card' }, { id: 'ticket' }] }
        : { excluded_payment_types: [{ id: 'bank_transfer' }, { id: 'ticket' }] }

    const prefRes = await fetch(`${MP_API}/checkout/preferences`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${cred.access_token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        items: [
          {
            title: `Locação: ${space.name}`,
            quantity: 1,
            currency_id: 'BRL',
            unit_price: total,
          },
        ],
        marketplace_fee: marketplaceFee,
        external_reference: booking.id,
        notification_url: Deno.env.get('MP_WEBHOOK_URL'),
        payment_methods: paymentMethods,
        back_urls: {
          success: `${appUrl}/pagar/${token}`,
          pending: `${appUrl}/pagar/${token}`,
          failure: `${appUrl}/pagar/${token}`,
        },
        auto_return: 'approved',
      }),
    })

    if (!prefRes.ok) {
      console.error('MP pay-link preference error', await prefRes.text())
      return json({ error: 'Falha ao criar preferência no Mercado Pago' }, 502)
    }

    const pref = await prefRes.json()
    return json({ init_point: pref.init_point, preference_id: pref.id })
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : 'Erro inesperado' }, 500)
  }
})
