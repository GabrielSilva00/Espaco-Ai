// Edge Function: mp-refund
// Cancela a reserva do cliente e, quando já houve pagamento online, ESTORNA o
// valor no Mercado Pago (POST /v1/payments/{id}/refunds) usando o token do
// anfitrião (mesma conta que recebeu). O valor do reembolso segue a política de
// cancelamento (integral / 50% / nenhum) calculada pela RPC cancel_booking.
//
// Chamada pelo frontend autenticado (JWT do usuário) — verify_jwt fica TRUE.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { MP_API, corsHeaders, json } from '../_shared/cors.ts'

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })

  try {
    const { bookingId } = await req.json()
    if (!bookingId) return json({ error: 'bookingId ausente' }, 400)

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

    // Reserva do próprio usuário; captura o pagamento a estornar ANTES de cancelar.
    const { data: booking } = await admin
      .from('bookings')
      .select('id, client_id, space_id, is_manual, status, mp_payment_id')
      .eq('id', bookingId)
      .single()
    if (!booking) return json({ error: 'Reserva não encontrada' }, 404)
    if (booking.client_id !== userData.user.id) return json({ error: 'Sem permissão' }, 403)
    if (booking.status === 'CANCELLED') return json({ refund: 0, duplicate: true })

    // Cancela via RPC (valida dono, aplica política, grava contrato/transações e
    // devolve o valor autoritativo do reembolso).
    const { data: rpc, error: rpcErr } = await userClient
      .rpc('cancel_booking', { p_booking_id: bookingId })
      .maybeSingle()
    if (rpcErr) return json({ error: rpcErr.message }, 400)
    const refund = Number((rpc as { refund?: number } | null)?.refund ?? 0)

    // A RPC grava a transação de REFUND como COMPLETED de forma otimista. Enquanto o
    // estorno online não for confirmado pelo Mercado Pago, ela deve ficar PENDING —
    // caso contrário o financeiro/UI mostram "reembolsado" sem o dinheiro ter voltado.
    const markRefundPending = async (reason: string) => {
      await admin
        .from('transactions')
        .update({ status: 'PENDING' })
        .eq('booking_id', bookingId)
        .eq('type', 'REFUND')
        .eq('status', 'COMPLETED')
      console.warn('[refund] estorno pendente — tratativa manual', { bookingId, reason })
    }

    // Nada a estornar.
    if (refund <= 0) return json({ refund, refunded: false })

    // Aluguel manual: o pagamento (e o eventual reembolso) é feito fora da plataforma.
    // Mantém o REFUND como concluído (o anfitrião devolve por fora).
    if (booking.is_manual) return json({ refund, refunded: false, offline: true })

    // Pagamento não foi processado online no MP: não há o que estornar via API.
    if (!booking.mp_payment_id) {
      await markRefundPending('reserva sem pagamento online (mp_payment_id ausente)')
      return json({ refund, refunded: false, warning: 'estorno pendente — sem pagamento online' })
    }

    // Token do anfitrião (conta que recebeu o pagamento).
    const { data: space } = await admin
      .from('spaces')
      .select('host_id')
      .eq('id', booking.space_id)
      .single()
    const { data: cred } = space
      ? await admin.from('mp_credentials').select('access_token').eq('host_id', space.host_id).maybeSingle()
      : { data: null }
    if (!cred?.access_token) {
      await markRefundPending('sem credencial do anfitrião')
      return json({ refund, refunded: false, warning: 'estorno pendente — sem credencial do anfitrião' })
    }

    // Estorno no Mercado Pago (parcial pelo `amount`; idempotente por reserva).
    const mpRes = await fetch(`${MP_API}/v1/payments/${booking.mp_payment_id}/refunds`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${cred.access_token}`,
        'Content-Type': 'application/json',
        'X-Idempotency-Key': `refund:${bookingId}`,
      },
      body: JSON.stringify({ amount: refund }),
    })
    const mpBody = await mpRes.json().catch(() => ({}))
    if (!mpRes.ok) {
      console.error('[refund] falha no estorno MP', { bookingId, status: mpRes.status, detail: mpBody })
      // A reserva já foi cancelada; deixa o REFUND pendente para tratativa manual.
      await markRefundPending(`MP ${mpRes.status}`)
      return json({ refund, refunded: false, warning: 'estorno não concluído no Mercado Pago' })
    }

    console.log('[refund] estorno ok', { bookingId, amount: refund, refund_id: mpBody?.id })
    return json({ refund, refunded: true })
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : 'Erro inesperado' }, 500)
  }
})
