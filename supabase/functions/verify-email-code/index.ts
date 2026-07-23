// Edge Function: verify-email-code  (requer JWT)
// Confere o código de 6 dígitos e marca profiles.email_verified = true (item 26b).
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { corsHeaders, json } from '../_shared/cors.ts'

const MAX_ATTEMPTS = 5

async function sha256Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input)
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('')
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })

  try {
    const { code } = await req.json()
    if (!code || !/^\d{6}$/.test(String(code))) return json({ error: 'Código inválido' }, 400)

    const authHeader = req.headers.get('Authorization') ?? ''
    const userClient = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_ANON_KEY')!,
      { global: { headers: { Authorization: authHeader } } },
    )
    const { data: userData } = await userClient.auth.getUser()
    if (!userData.user) return json({ error: 'Não autenticado' }, 401)
    const uid = userData.user.id

    const admin = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    )

    const { data: row } = await admin
      .from('email_verification_codes')
      .select('code_hash, expires_at, attempts')
      .eq('user_id', uid)
      .maybeSingle()
    // Erros "de negócio" (código errado/expirado) voltam como 200 + ok:false para o
    // cliente exibir a mensagem exata (invoke não expõe o corpo de respostas não-2xx).
    if (!row) return json({ ok: false, error: 'Nenhum código pendente. Solicite um novo.' })
    if (new Date(row.expires_at).getTime() < Date.now()) {
      await admin.from('email_verification_codes').delete().eq('user_id', uid)
      return json({ ok: false, error: 'Código expirado. Solicite um novo.' })
    }
    if ((row.attempts ?? 0) >= MAX_ATTEMPTS) {
      await admin.from('email_verification_codes').delete().eq('user_id', uid)
      return json({ ok: false, error: 'Muitas tentativas. Solicite um novo código.' })
    }

    const codeHash = await sha256Hex(String(code))
    if (codeHash !== row.code_hash) {
      await admin
        .from('email_verification_codes')
        .update({ attempts: (row.attempts ?? 0) + 1 })
        .eq('user_id', uid)
      return json({ ok: false, error: 'Código incorreto. Tente novamente.' })
    }

    // Correto: confirma o e-mail e descarta o código.
    const { error: upErr } = await admin.from('profiles').update({ email_verified: true }).eq('id', uid)
    if (upErr) return json({ error: upErr.message }, 500)
    await admin.from('email_verification_codes').delete().eq('user_id', uid)

    return json({ ok: true })
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : 'Falha ao confirmar o código' }, 500)
  }
})
