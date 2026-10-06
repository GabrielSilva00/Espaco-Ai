// Edge Function: mp-webhook
// Recebe notificações do Mercado Pago. Ao receber um pagamento aprovado,
// confirma a reserva e registra a transação (com a comissão da plataforma).
//
// Variáveis: MP_ACCESS_TOKEN (token da SUA aplicação/marketplace),
//            SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY
//
// Produção: valide a assinatura (header x-signature) do webhook do MP.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { MP_API, json } from '../_shared/cors.ts'
import { bookingConfirmationHtml, formatLongDate, newBookingHostHtml, sendEmail } from '../_shared/email.ts'
import { hmacHex, safeEqual } from '../_shared/sign.ts'

/**
 * Valida a assinatura do webhook do Mercado Pago (header x-signature).
 * Manifest: "id:<data.id>;request-id:<x-request-id>;ts:<ts>;"
 * Se MP_WEBHOOK_SECRET não estiver definido, apenas avisa (modo dev).
 */
async function validSignature(req: Request, dataId: string): Promise<boolean> {
  const secret = Deno.env.get('MP_WEBHOOK_SECRET')
  if (!secret) {
    // Fail-closed: sem segredo configurado, NÃO confiamos no webhook.
    // Para desenvolvimento local, defina MP_WEBHOOK_ALLOW_UNSIGNED=true.
    if (Deno.env.get('MP_WEBHOOK_ALLOW_UNSIGNED') === 'true') {
      console.warn('MP_WEBHOOK_ALLOW_UNSIGNED=true, assinatura NÃO validada (apenas dev)')
      return true
    }
    console.error('MP_WEBHOOK_SECRET não definido, webhook rejeitado')
    return false
  }
  const xSig = req.headers.get('x-signature') ?? ''
  const requestId = req.headers.get('x-request-id') ?? ''
  const parts = Object.fromEntries(xSig.split(',').map((p) => p.split('=').map((s) => s.trim())))
  const ts = parts['ts']
  const v1 = parts['v1']
  if (!ts || !v1) return false
  const manifest = `id:${dataId};request-id:${requestId};ts:${ts};`
  const expected = await hmacHex(manifest, secret)
  return safeEqual(v1, expected)
}

const PERIOD_LABELS: Record<string, string> = {
  MORNING: 'Manhã',
  AFTERNOON: 'Tarde',
  EVENING: 'Noite',
  FULL_DAY: 'Dia inteiro',
  HOURLY: 'Por hora',
}

/**
 * Avisa o ANFITRIÃO de que uma reserva foi paga. Falha de e-mail só é logada:
 * nunca derruba o webhook (o pagamento já foi gravado).
 */
// deno-lint-ignore no-explicit-any
async function notifyHost(admin: any, args: {
  hostId: string
  clientName: string
  spaceName: string
  booking: { id: string; date: string; period: string; total_price: number | string }
  net?: number
}) {
  try {
    const [{ data: host }, { data: contract }] = await Promise.all([
      admin.from('profiles').select('name, email').eq('id', args.hostId).maybeSingle(),
      admin.from('contracts').select('contract_number').eq('booking_id', args.booking.id).maybeSingle(),
    ])
    if (!host?.email) return
    const appUrl = Deno.env.get('APP_URL')
    await sendEmail({
      to: host.email,
      subject: 'Nova reserva confirmada | GFespaço',
      html: newBookingHostHtml({
        hostName: host.name ?? 'anfitrião',
        clientName: args.clientName,
        spaceName: args.spaceName,
        dateLong: formatLongDate(args.booking.date),
        period: PERIOD_LABELS[args.booking.period] ?? args.booking.period,
        total: Number(args.booking.total_price),
        net: args.net,
        contractNumber: contract?.contract_number,
        panelUrl: appUrl ? `${appUrl.replace(/\/$/, '')}/anfitriao/painel` : null,
      }),
    })
  } catch (err) {
    console.error('[webhook] falha ao avisar o anfitrião', { bookingId: args.booking.id, err })
  }
}

Deno.serve(async (req) => {
  try {
    const url = new URL(req.url)
    const body = await req.json().catch(() => ({}))
    // O MP envia o id do pagamento via query (?id=&topic=payment) ou no corpo (data.id)
    const paymentId = url.searchParams.get('id') ?? body?.data?.id
    const topic = url.searchParams.get('topic') ?? url.searchParams.get('type') ?? body?.type
    if (topic !== 'payment' || !paymentId) return json({ ignored: true })

    // Valida a assinatura antes de processar
    if (!(await validSignature(req, String(paymentId)))) {
      console.error('[webhook] assinatura inválida', { paymentId })
      return json({ error: 'assinatura inválida' }, 401)
    }

    const admin = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    )

    // IMPORTANTE (split): o pagamento pertence à conta do ANFITRIÃO (a cobrança
    // foi criada com o access_token dele). O token do marketplace
    // (MP_ACCESS_TOKEN) NÃO consegue ler esse pagamento — a API do MP retorna
    // 404 e a reserva ficava presa em "Aguardando pagamento". Usamos o token do
    // vendedor, identificado pelo user_id (conta coletora) da notificação.
    const sellerUserId = body?.user_id ?? url.searchParams.get('user_id')
    let mpToken = Deno.env.get('MP_ACCESS_TOKEN')
    if (sellerUserId) {
      const { data: cred } = await admin
        .from('mp_credentials')
        .select('access_token')
        .eq('mp_user_id', String(sellerUserId))
        .maybeSingle()
      if (cred?.access_token) mpToken = cred.access_token
      else console.warn('[webhook] sem credencial p/ user_id, usando token do marketplace', { sellerUserId })
    } else {
      console.warn('[webhook] notificação sem user_id, token do marketplace pode falhar em split')
    }

    const payRes = await fetch(`${MP_API}/v1/payments/${paymentId}`, {
      headers: { Authorization: `Bearer ${mpToken}` },
    })
    if (!payRes.ok) {
      console.error('[webhook] falha ao buscar pagamento', { paymentId, status: payRes.status, detail: await payRes.text() })
      return json({ error: 'payment fetch failed' }, 502)
    }
    const payment = await payRes.json()

    const bookingId = payment.external_reference
    if (!bookingId) return json({ ignored: 'sem external_reference' })

    console.log('[webhook] pagamento', { paymentId, status: payment.status, bookingId, application_fee: payment.application_fee, collector_id: payment.collector_id })

    // Taxa cobrada pelo Mercado Pago (deduzida do repasse ao anfitrião).
    const mpFee = Array.isArray(payment.fee_details)
      ? payment.fee_details
          .filter((f: { type?: string }) => f?.type === 'mercadopago_fee')
          .reduce((s: number, f: { amount?: number | string }) => s + Number(f?.amount ?? 0), 0)
      : 0

    if (payment.status === 'approved') {
      const { data: booking } = await admin.from('bookings').select('*').eq('id', bookingId).single()
      if (booking && booking.is_manual) {
        // ---- Link de pagamento (aluguel manual) ----------------------------
        // Idempotência: is_paid já marcado = replay.
        if (booking.is_paid) return json({ ok: true, duplicate: true })

        await admin
          .from('bookings')
          .update({ is_paid: true, manual_payment_type: 'PAYMENT_LINK', mp_payment_id: String(payment.id) })
          .eq('id', bookingId)

        const { data: space } = await admin
          .from('spaces')
          .select('host_id, name')
          .eq('id', booking.space_id)
          .single()

        // Completa a transação PENDING criada na geração do link (ou cria uma).
        const { data: pendingTx } = await admin
          .from('transactions')
          .select('id')
          .eq('booking_id', bookingId)
          .eq('status', 'PENDING')
          .maybeSingle()
        if (pendingTx) {
          await admin
            .from('transactions')
            .update({ status: 'COMPLETED', mp_fee: mpFee })
            .eq('id', pendingTx.id)
        } else if (space) {
          const { data: settings } = await admin
            .from('site_settings')
            .select('service_fee_rate')
            .eq('id', 1)
            .maybeSingle()
          // Mesma regra do trigger: taxa configurada (sem fallback mudo de 5%)
          // sobre o SUBTOTAL da reserva.
          const rate = Number(settings?.service_fee_rate)
          if (!Number.isFinite(rate) || rate < 0 || rate >= 1) {
            throw new Error('Taxa de serviço não configurada (site_settings id=1).')
          }
          const amount = Number(booking.total_price)
          const feeBase = Number(booking.breakdown?.total ?? amount)
          // Reserva de boas-vindas (0048): sem comissão.
          const fee = booking.fee_waived ? 0 : Math.round(feeBase * rate)
          await admin.from('transactions').insert({
            booking_id: bookingId,
            host_id: space.host_id,
            type: 'PAYMENT',
            description: `Link de pagamento pago: ${space.name}`,
            amount,
            platform_fee: fee,
            mp_fee: mpFee,
            net_amount: amount - fee - mpFee,
            status: 'COMPLETED',
          })
        }

        // O pagamento implica o aceite do contrato: registra a assinatura do cliente.
        await admin
          .from('contracts')
          .update({ signed_by_client_at: new Date().toISOString(), status: 'SIGNED' })
          .eq('booking_id', bookingId)
          .eq('status', 'PENDING_SIGNATURE')

        // E-mail ao cliente offline, se informado no registro manual
        try {
          if (booking.client_email) {
            await sendEmail({
              to: booking.client_email,
              subject: 'Pagamento confirmado | GFespaço',
              html: bookingConfirmationHtml({
                clientName: booking.client_name ?? 'cliente',
                spaceName: space?.name ?? 'Espaço',
                dateLong: formatLongDate(booking.date),
                period: PERIOD_LABELS[booking.period] ?? booking.period,
                total: Number(booking.total_price),
              }),
            })
          }
        } catch (mailErr) {
          console.error('Falha ao enviar e-mail do link de pagamento:', mailErr)
        }
        if (space) {
          await notifyHost(admin, {
            hostId: space.host_id,
            clientName: booking.client_name ?? 'Seu cliente',
            spaceName: space.name,
            booking,
          })
        }

        return json({ ok: true, status: payment.status })
      }
      if (booking) {
        // ---- Reserva online (checkout do cliente) --------------------------
        // Idempotência: reserva confirmada ou transação COMPLETED = replay.
        const { count: txCount } = await admin
          .from('transactions')
          .select('id', { count: 'exact', head: true })
          .eq('booking_id', bookingId)
          .eq('status', 'COMPLETED')
        if (booking.status === 'CONFIRMED' || (txCount ?? 0) > 0) {
          return json({ ok: true, duplicate: true })
        }

        await admin
          .from('bookings')
          .update({ status: 'CONFIRMED', mp_payment_id: String(payment.id) })
          .eq('id', bookingId)

        // O pagamento aprovado implica o aceite do contrato (o cliente aceitou no
        // checkout): registra a assinatura do cliente. O host já pré-assinou, então
        // o contrato passa a SIGNED.
        await admin
          .from('contracts')
          .update({ signed_by_client_at: new Date().toISOString(), status: 'SIGNED' })
          .eq('booking_id', bookingId)
          .eq('status', 'PENDING_SIGNATURE')

        const { data: space } = await admin.from('spaces').select('host_id, name').eq('id', booking.space_id).single()
        const breakdown = booking.breakdown ?? {}
        const fee = Number(breakdown.serviceFee ?? 0)
        const amount = Number(booking.total_price)
        if (space) {
          await admin.from('transactions').insert({
            booking_id: bookingId,
            host_id: space.host_id,
            type: 'PAYMENT',
            description: `Pagamento aprovado: ${space.name}`,
            amount,
            platform_fee: fee,
            mp_fee: mpFee,
            net_amount: amount - fee - mpFee,
            status: 'COMPLETED',
          })
        }

        // E-mail de confirmação ao cliente (não bloqueia a resposta do webhook)
        try {
          const [{ data: client }, { data: contract }] = await Promise.all([
            admin.from('profiles').select('name, email').eq('id', booking.client_id).single(),
            admin.from('contracts').select('contract_number').eq('booking_id', bookingId).maybeSingle(),
          ])
          if (client?.email) {
            await sendEmail({
              to: client.email,
              subject: 'Reserva confirmada | GFespaço',
              html: bookingConfirmationHtml({
                clientName: client.name ?? 'cliente',
                spaceName: space?.name ?? 'Espaço',
                dateLong: formatLongDate(booking.date),
                period: PERIOD_LABELS[booking.period] ?? booking.period,
                total: amount,
                contractNumber: contract?.contract_number,
              }),
            })
          }
        } catch (mailErr) {
          console.error('Falha ao enviar e-mail de confirmação:', mailErr)
        }
        if (space) {
          const { data: clientName } = await admin.from('profiles').select('name').eq('id', booking.client_id).maybeSingle()
          await notifyHost(admin, {
            hostId: space.host_id,
            clientName: clientName?.name ?? 'Um cliente',
            spaceName: space.name,
            booking,
            net: amount - fee - mpFee,
          })
        }
      }
    }

    return json({ ok: true, status: payment.status })
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : 'erro' }, 500)
  }
})
