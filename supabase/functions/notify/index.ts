// Edge Function: notify
// Envia o e-mail de confirmação de reserva. Chamada pelo app após criar a reserva.
// POST { bookingId }. Verifica o usuário autenticado e envia ao e-mail do cliente.
//
// Secrets: RESEND_API_KEY, EMAIL_FROM, (SUPABASE_URL/ANON/SERVICE_ROLE injetados)
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { corsHeaders, json } from '../_shared/cors.ts'
import { bookingConfirmationHtml, formatLongDate, sendEmail } from '../_shared/email.ts'
import { rateLimitOk } from '../_shared/sign.ts'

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
    const { bookingId } = await req.json()
    if (!bookingId) return json({ error: 'bookingId é obrigatório' }, 400)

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

    if (!(await rateLimitOk(admin, `notify:${userData.user.id}`, 20, 60))) {
      return json({ error: 'Muitas requisições. Aguarde um instante.' }, 429)
    }

    const { data: booking } = await admin.from('bookings').select('*').eq('id', bookingId).single()
    if (!booking) return json({ error: 'Reserva não encontrada' }, 404)

    const [{ data: space }, { data: client }, { data: contract }] = await Promise.all([
      admin.from('spaces').select('name, host_id').eq('id', booking.space_id).single(),
      admin.from('profiles').select('name, email').eq('id', booking.client_id).single(),
      admin.from('contracts').select('contract_number').eq('booking_id', bookingId).maybeSingle(),
    ])
    // Só o cliente da reserva ou o anfitrião do espaço podem disparar o e-mail
    if (booking.client_id !== userData.user.id && space?.host_id !== userData.user.id) {
      return json({ error: 'Sem permissão' }, 403)
    }
    if (!client?.email) return json({ error: 'Cliente sem e-mail' }, 422)
    // Só confirma o que está confirmado: sem isto, uma reserva ainda aguardando
    // pagamento recebia "Reserva confirmada" (a confirmação real vem do webhook).
    if (booking.status !== 'CONFIRMED' && booking.status !== 'COMPLETED') {
      return json({ error: 'Reserva ainda não confirmada' }, 409)
    }

    await sendEmail({
      to: client.email,
      subject: 'Reserva confirmada | GFespaço',
      html: bookingConfirmationHtml({
        clientName: client.name ?? 'cliente',
        spaceName: space?.name ?? 'Espaço',
        dateLong: formatLongDate(booking.date),
        period: PERIOD_LABELS[booking.period] ?? booking.period,
        total: Number(booking.total_price),
        contractNumber: contract?.contract_number,
      }),
    })

    return json({ ok: true })
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : 'erro' }, 500)
  }
})
