// Edge Function: mp-refund
// Cancela a reserva e, quando já houve pagamento online, ESTORNA o valor no
// Mercado Pago (POST /v1/payments/{id}/refunds) usando o token do anfitrião
// (mesma conta que recebeu).
//
// Dois autores possíveis, com regras diferentes:
//   * CLIENTE  → RPC cancel_booking: reembolso pela política de antecedência
//                (integral / 50% / nenhum).
//   * ANFITRIÃO → RPC host_cancel_booking (0044): exige `reason` e reembolsa
//                INTEGRAL, porque o cliente não teve culpa. Além disso avisa o
//                cliente por e-mail, com o motivo.
//
// Chamada pelo frontend autenticado (JWT do usuário) — verify_jwt fica TRUE.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { MP_API, corsHeaders, json } from '../_shared/cors.ts'
import { bookingCancellationHtml, formatLongDate, sendEmail } from '../_shared/email.ts'

const PERIOD_LABELS: Record<string, string> = {
  MORNING: 'Manhã',
  AFTERNOON: 'Tarde',
  EVENING: 'Noite',
  FULL_DAY: 'Dia inteiro',
  HOURLY: 'Por hora',
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })

  try {
    const { bookingId, reason } = await req.json()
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

    // Captura o pagamento a estornar ANTES de cancelar.
    const { data: booking } = await admin
      .from('bookings')
      .select(
        'id, client_id, space_id, is_manual, status, mp_payment_id, date, period, total_price, client_name, client_email',
      )
      .eq('id', bookingId)
      .single()
    if (!booking) return json({ error: 'Reserva não encontrada' }, 404)

    const { data: space } = await admin
      .from('spaces')
      .select('name, host_id')
      .eq('id', booking.space_id)
      .single()

    // Quem está cancelando decide a RPC (e, por consequência, a regra de reembolso).
    const isClient = booking.client_id === userData.user.id
    const isHost = space?.host_id === userData.user.id
    if (!isClient && !isHost) return json({ error: 'Sem permissão' }, 403)
    if (booking.status === 'CANCELLED') return json({ refund: 0, duplicate: true })

    // Cancela via RPC (valida o autor, aplica a regra, grava contrato/transações e
    // devolve o valor autoritativo do reembolso). O anfitrião tem prioridade: se a
    // mesma pessoa for cliente e anfitriã, o motivo enviado indica a intenção.
    const asHost = isHost && (!isClient || typeof reason === 'string')
    const { data: rpc, error: rpcErr } = asHost
      ? await userClient
          .rpc('host_cancel_booking', { p_booking_id: bookingId, p_reason: reason ?? '' })
          .maybeSingle()
      : await userClient.rpc('cancel_booking', { p_booking_id: bookingId }).maybeSingle()
    if (rpcErr) return json({ error: rpcErr.message }, 400)
    const refund = Number((rpc as { refund?: number } | null)?.refund ?? 0)

    // Aviso ao cliente. Só no cancelamento pelo anfitrião: quando o próprio
    // cliente cancela, ele já viu o resultado na tela. Falha de e-mail NÃO
    // invalida o cancelamento, que já está gravado.
    let emailed = false
    if (asHost) {
      try {
        const [{ data: clientProfile }, { data: contract }] = await Promise.all([
          admin.from('profiles').select('name, email').eq('id', booking.client_id).maybeSingle(),
          admin.from('contracts').select('contract_number').eq('booking_id', bookingId).maybeSingle(),
        ])
        // Aluguel manual: `client_id` é um PLACEHOLDER com o id do anfitrião (ver
        // createManual), então o perfil traria o e-mail dele. O contato do cliente
        // real está nas colunas da própria reserva.
        const to = booking.is_manual
          ? (booking.client_email ?? null)
          : (clientProfile?.email ?? booking.client_email ?? null)
        const name = booking.is_manual
          ? (booking.client_name ?? 'cliente')
          : (clientProfile?.name ?? booking.client_name ?? 'cliente')
        if (to) {
          await sendEmail({
            to,
            subject: 'Reserva cancelada — GFespaço',
            html: bookingCancellationHtml({
              clientName: name,
              spaceName: space?.name ?? 'Espaço',
              dateLong: formatLongDate(booking.date),
              period: PERIOD_LABELS[booking.period] ?? booking.period,
              total: Number(booking.total_price),
              contractNumber: contract?.contract_number,
              reason: String(reason ?? ''),
              refund,
            }),
          })
          emailed = true
        } else {
          console.warn('[refund] cliente sem e-mail — aviso não enviado', { bookingId })
        }
      } catch (mailErr) {
        console.error('[refund] falha ao enviar aviso de cancelamento', { bookingId, mailErr })
      }
    }

    // A RPC grava a transação de REFUND como COMPLETED de forma otimista. Enquanto o
    // estorno online não for confirmado pelo Mercado Pago, ela deve ficar PENDING —
    // caso contrário o financeiro/UI mostram "reembolsado" sem o dinheiro ter voltado.
    const markRefundPending = async (why: string) => {
      await admin
        .from('transactions')
        .update({ status: 'PENDING' })
        .eq('booking_id', bookingId)
        .eq('type', 'REFUND')
        .eq('status', 'COMPLETED')
      console.warn('[refund] estorno pendente — tratativa manual', { bookingId, why })
    }

    // Nada a estornar.
    if (refund <= 0) return json({ refund, refunded: false, emailed })

    // Aluguel manual: o pagamento (e o eventual reembolso) é feito fora da plataforma.
    // Mantém o REFUND como concluído (o anfitrião devolve por fora).
    if (booking.is_manual) return json({ refund, refunded: false, offline: true, emailed })

    // Pagamento não foi processado online no MP: não há o que estornar via API.
    if (!booking.mp_payment_id) {
      await markRefundPending('reserva sem pagamento online (mp_payment_id ausente)')
      return json({
        refund,
        refunded: false,
        emailed,
        warning: 'estorno pendente — sem pagamento online',
      })
    }

    // Token do anfitrião (conta que recebeu o pagamento) — `space` já foi lido acima.
    const { data: cred } = space
      ? await admin.from('mp_credentials').select('access_token').eq('host_id', space.host_id).maybeSingle()
      : { data: null }
    if (!cred?.access_token) {
      await markRefundPending('sem credencial do anfitrião')
      return json({
        refund,
        refunded: false,
        emailed,
        warning: 'estorno pendente — sem credencial do anfitrião',
      })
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
      return json({
        refund,
        refunded: false,
        emailed,
        warning: 'estorno não concluído no Mercado Pago',
      })
    }

    console.log('[refund] estorno ok', { bookingId, amount: refund, refund_id: mpBody?.id })
    return json({ refund, refunded: true, emailed })
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : 'Erro inesperado' }, 500)
  }
})
