// Edge Function: mp-create-preference
// Cria uma preferência de pagamento (Checkout Pro) com SPLIT:
//   - usa o access_token do VENDEDOR (anfitrião) obtido via OAuth;
//   - marketplace_fee = taxa de serviço da plataforma (vai para sua conta);
//   - o restante (aluguel) é creditado na conta do anfitrião.
// Retorna { init_point } — a URL do checkout para redirecionar o cliente.
//
// Variáveis: APP_URL, MP_WEBHOOK_URL, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, SUPABASE_ANON_KEY
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { MP_API, corsHeaders, json } from '../_shared/cors.ts'
import { rateLimitOk } from '../_shared/sign.ts'

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })

  try {
    const { bookingId } = await req.json()
    if (!bookingId) return json({ error: 'bookingId é obrigatório' }, 400)

    // Verifica o usuário autenticado (token vindo do frontend)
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

    if (!(await rateLimitOk(admin, `pref:${userData.user.id}`, 10, 60))) {
      return json({ error: 'Muitas requisições. Aguarde um instante.' }, 429)
    }

    // Carrega reserva → espaço → anfitrião
    const { data: booking } = await admin.from('bookings').select('*').eq('id', bookingId).single()
    if (!booking) return json({ error: 'Reserva não encontrada' }, 404)
    // Apenas o cliente da reserva pode iniciar o pagamento
    if (booking.client_id !== userData.user.id) return json({ error: 'Sem permissão' }, 403)
    // Só reservas online pendentes e não pagas podem gerar cobrança
    if (booking.is_manual) return json({ error: 'Reserva manual não usa checkout online' }, 400)
    if (booking.is_paid || booking.status !== 'PENDING') {
      return json({ error: 'Reserva não está pendente de pagamento' }, 409)
    }
    const { data: space } = await admin.from('spaces').select('name, host_id').eq('id', booking.space_id).single()
    if (!space) return json({ error: 'Espaço não encontrado' }, 404)

    // Token do vendedor (anfitrião) para o split
    const { data: cred } = await admin
      .from('mp_credentials')
      .select('access_token')
      .eq('host_id', space.host_id)
      .single()
    if (!cred?.access_token) return json({ error: 'Anfitrião não conectou o Mercado Pago' }, 409)

    // total_price e breakdown são calculados e CONGELADOS pelo servidor
    // (trigger compute_booking_total + guard_booking_update). A taxa da
    // plataforma vem do breakdown autoritativo, com clamp defensivo.
    const breakdown = booking.breakdown ?? {}
    const total = Number(booking.total_price)
    let marketplaceFee = Number(breakdown.serviceFee ?? 0)
    if (!(marketplaceFee > 0) || marketplaceFee >= total) marketplaceFee = 0
    const appUrl = Deno.env.get('APP_URL') ?? ''

    const prefRes = await fetch(`${MP_API}/checkout/preferences`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${cred.access_token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        items: [
          {
            title: `Locação — ${space.name}`,
            quantity: 1,
            currency_id: 'BRL',
            unit_price: total,
          },
        ],
        marketplace_fee: marketplaceFee,
        external_reference: bookingId,
        notification_url: Deno.env.get('MP_WEBHOOK_URL'),
        back_urls: {
          success: `${appUrl}/confirmacao/${bookingId}`,
          pending: `${appUrl}/confirmacao/${bookingId}`,
          failure: `${appUrl}/checkout`,
        },
        auto_return: 'approved',
      }),
    })

    if (!prefRes.ok) {
      console.error('MP preference error', await prefRes.text())
      return json({ error: 'Falha ao criar preferência no Mercado Pago' }, 502)
    }

    const pref = await prefRes.json()
    return json({ init_point: pref.init_point, preference_id: pref.id })
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : 'Erro inesperado' }, 500)
  }
})
