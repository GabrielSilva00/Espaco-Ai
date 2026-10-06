// Edge Function: mp-process-payment
// Checkout Transparente (Bricks): recebe o TOKEN do cartão já gerado no
// navegador (o cartão NUNCA passa por aqui) e cria o pagamento com SPLIT:
//   - usa o access_token do VENDEDOR (anfitrião) obtido via OAuth;
//   - application_fee = taxa de serviço da plataforma;
//   - parcelamento limitado a 3x (clamp no servidor).
// Cartão aprovado retorna { status:'approved' }. Pix retorna os dados do QR.
// A confirmação da reserva continua sendo feita pelo webhook (external_reference).
//
// Variáveis: MP_WEBHOOK_URL, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, SUPABASE_ANON_KEY
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { MP_API, corsHeaders, json } from '../_shared/cors.ts'
import { rateLimitOk } from '../_shared/sign.ts'

const MAX_INSTALLMENTS = 3

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })

  try {
    const { bookingId, token, installments, paymentMethodId, issuerId, payer } = await req.json()
    if (!bookingId || !paymentMethodId) {
      return json({ error: 'Dados de pagamento incompletos' }, 400)
    }

    // Usuário autenticado (token do frontend)
    const authHeader = req.headers.get('Authorization') ?? ''
    const userClient = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_ANON_KEY')!,
      { global: { headers: { Authorization: authHeader } } },
    )
    const { data: userData } = await userClient.auth.getUser()
    if (!userData.user) return json({ error: 'Não autenticado' }, 401)

    const admin = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    )

    if (!(await rateLimitOk(admin, `pay:${userData.user.id}`, 10, 60))) {
      return json({ error: 'Muitas requisições. Aguarde um instante.' }, 429)
    }

    // Reserva → espaço → anfitrião
    const { data: booking } = await admin.from('bookings').select('*').eq('id', bookingId).single()
    if (!booking) return json({ error: 'Reserva não encontrada' }, 404)
    if (booking.client_id !== userData.user.id) return json({ error: 'Sem permissão' }, 403)
    if (booking.is_manual) return json({ error: 'Reserva manual não usa checkout online' }, 400)
    if (booking.is_paid || booking.status !== 'PENDING') {
      return json({ error: 'Reserva não está pendente de pagamento' }, 409)
    }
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

    // Total e taxa CONGELADOS pelo servidor (trigger). Clamp defensivo da taxa.
    const breakdown = booking.breakdown ?? {}
    const total = Number(booking.total_price)
    let fee = Number(breakdown.serviceFee ?? 0)
    if (!(fee > 0) || fee >= total) {
      // Split zerado: o developer NÃO recebe a comissão. Esperado nas reservas de
      // boas-vindas (fee_waived); fora delas indica breakdown.serviceFee ausente.
      if (!booking.fee_waived) console.warn(`[split] application_fee zerado para booking=${bookingId} (serviceFee=${breakdown.serviceFee}, total=${total})`)
      fee = 0
    }

    // Parcelamento: máximo 3x (item 6).
    const inst = Math.min(Math.max(Number(installments) || 1, 1), MAX_INSTALLMENTS)

    // Garante o e-mail do pagador (Pix exige; cartão calcula parcelas com ele).
    // O e-mail cadastrado do usuário autenticado é a fonte da verdade.
    const payerObj: Record<string, unknown> = (payer && typeof payer === 'object') ? { ...payer } : {}
    if (!payerObj.email && userData.user.email) payerObj.email = userData.user.email

    const payload: Record<string, unknown> = {
      transaction_amount: total,
      description: `Locação: ${space.name}`,
      payment_method_id: paymentMethodId,
      installments: inst,
      external_reference: bookingId,
      notification_url: Deno.env.get('MP_WEBHOOK_URL'),
      // Identificador que aparece no extrato do cartão (em vez de "mpqrinter").
      statement_descriptor: 'GFESPACO',
      payer: payerObj,
    }
    if (token) payload.token = token
    if (issuerId) payload.issuer_id = issuerId
    if (fee > 0) payload.application_fee = fee

    const payRes = await fetch(`${MP_API}/v1/payments`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${cred.access_token}`,
        'Content-Type': 'application/json',
        // Idempotência: evita cobrança dupla em reenvio da mesma reserva.
        'X-Idempotency-Key': `${bookingId}:${inst}:${paymentMethodId}`,
      },
      body: JSON.stringify(payload),
    })

    const payment = await payRes.json()
    if (!payRes.ok) {
      console.error('MP payment error', JSON.stringify(payment))
      return json({ error: payment?.message ?? 'Falha ao processar o pagamento' }, 502)
    }

    // Diagnóstico do split: confirma se a MP aceitou o application_fee e para
    // qual conta o pagamento foi coletado. Se application_fee vier ausente/0 mas
    // enviamos fee > 0, o app provavelmente NÃO está em modo Marketplace/split.
    console.log('[split] payment', JSON.stringify({
      payment_id: payment.id,
      status: payment.status,
      sent_application_fee: fee,
      application_fee: payment.application_fee,
      collector_id: payment.collector_id,
      fee_details: payment.fee_details,
    }))

    const poi = payment?.point_of_interaction?.transaction_data
    return json({
      status: payment.status,
      status_detail: payment.status_detail,
      payment_id: payment.id,
      // Dados do Pix (quando payment_method_id === 'pix')
      qr_code: poi?.qr_code ?? null,
      qr_code_base64: poi?.qr_code_base64 ?? null,
      ticket_url: poi?.ticket_url ?? null,
    })
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : 'Erro inesperado' }, 500)
  }
})
