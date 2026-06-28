// Edge Function: mp-oauth
// Callback do OAuth do Mercado Pago. O anfitrião autoriza a aplicação; o MP
// redireciona para cá com ?code&state. Trocamos o code pelos tokens do vendedor
// e guardamos em mp_credentials (protegida). Depois redirecionamos de volta ao app.
//
// Variáveis (supabase secrets set ...):
//   MP_CLIENT_ID, MP_CLIENT_SECRET, MP_REDIRECT_URI (a URL desta function),
//   APP_URL (origem do frontend), SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { MP_API } from '../_shared/cors.ts'
import { hmacHex, safeEqual } from '../_shared/sign.ts'

Deno.serve(async (req) => {
  const url = new URL(req.url)
  const code = url.searchParams.get('code')
  const state = url.searchParams.get('state') // = "<host_id>.<hmac>"
  const appUrl = Deno.env.get('APP_URL') ?? ''

  if (!code || !state) {
    return Response.redirect(`${appUrl}/anfitriao/configuracoes?mp=erro`, 302)
  }

  // Valida a assinatura do state (anti-CSRF / anti-sequestro de repasse)
  const [hostId, sig] = state.split('.')
  const expected = await hmacHex(hostId ?? '', Deno.env.get('MP_STATE_SECRET')!)
  if (!hostId || !sig || !safeEqual(sig, expected)) {
    return Response.redirect(`${appUrl}/anfitriao/configuracoes?mp=erro`, 302)
  }

  // Troca o authorization code pelos tokens do vendedor
  const tokenRes = await fetch(`${MP_API}/oauth/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      grant_type: 'authorization_code',
      client_id: Deno.env.get('MP_CLIENT_ID'),
      client_secret: Deno.env.get('MP_CLIENT_SECRET'),
      code,
      redirect_uri: Deno.env.get('MP_REDIRECT_URI'),
    }),
  })

  if (!tokenRes.ok) {
    console.error('MP token error', await tokenRes.text())
    return Response.redirect(`${appUrl}/anfitriao/configuracoes?mp=erro`, 302)
  }

  const t = await tokenRes.json()
  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  )

  // Guarda tokens (tabela protegida) + status público no host_profiles
  await supabase.from('mp_credentials').upsert({
    host_id: hostId,
    mp_user_id: String(t.user_id),
    access_token: t.access_token,
    refresh_token: t.refresh_token,
    public_key: t.public_key,
    token_type: t.token_type,
    expires_at: t.expires_in ? new Date(Date.now() + t.expires_in * 1000).toISOString() : null,
    scope: t.scope,
    updated_at: new Date().toISOString(),
  })

  await supabase
    .from('host_profiles')
    .update({ mp_collector_id: String(t.user_id) })
    .eq('user_id', hostId)

  return Response.redirect(`${appUrl}/anfitriao/configuracoes?mp=connected`, 302)
})
