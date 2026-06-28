// Edge Function: mp-oauth-start  (requer JWT — verify_jwt ligado)
// Gera a URL de autorização do Mercado Pago com um `state` ASSINADO (HMAC),
// amarrado ao anfitrião autenticado. Evita o sequestro de repasses (um atacante
// não consegue forjar o state de outro anfitrião).
//
// Secrets: MP_CLIENT_ID, MP_REDIRECT_URI, MP_STATE_SECRET, (SUPABASE_* injetados)
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { corsHeaders, json } from '../_shared/cors.ts'
import { hmacHex, rateLimitOk } from '../_shared/sign.ts'

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  try {
    const userClient = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_ANON_KEY')!,
      { global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } } },
    )
    const { data: userData } = await userClient.auth.getUser()
    if (!userData.user) return json({ error: 'Não autenticado' }, 401)

    if (!(await rateLimitOk(userClient, `oauth:${userData.user.id}`, 8, 60))) {
      return json({ error: 'Muitas tentativas. Aguarde um instante.' }, 429)
    }

    const hostId = userData.user.id
    const sig = await hmacHex(hostId, Deno.env.get('MP_STATE_SECRET')!)
    const state = `${hostId}.${sig}`

    const params = new URLSearchParams({
      client_id: Deno.env.get('MP_CLIENT_ID') ?? '',
      response_type: 'code',
      platform_id: 'mp',
      state,
      redirect_uri: Deno.env.get('MP_REDIRECT_URI') ?? '',
    })
    return json({ url: `https://auth.mercadopago.com/authorization?${params.toString()}` })
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : 'erro' }, 500)
  }
})
