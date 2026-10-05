// Edge Function: send-email-code  (requer JWT)
// Gera um código de 6 dígitos, guarda o hash (com expiração) e envia por e-mail
// via Resend/SMTP. Usado na confirmação de e-mail do cadastro (item 26b).
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { corsHeaders, json } from '../_shared/cors.ts'
import { sendEmail } from '../_shared/email.ts'

const CODE_TTL_MIN = 15

async function sha256Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input)
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('')
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })

  try {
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

    const { data: profile } = await admin
      .from('profiles')
      .select('name, email, email_verified')
      .eq('id', userData.user.id)
      .single()
    const to = profile?.email ?? userData.user.email
    if (!to) return json({ error: 'Sua conta não tem e-mail para confirmar' }, 422)
    if (profile?.email_verified) return json({ ok: true, alreadyVerified: true })

    // Código de 6 dígitos (100000–999999).
    const code = String(Math.floor(100000 + Math.random() * 900000))
    const codeHash = await sha256Hex(code)
    const expiresAt = new Date(Date.now() + CODE_TTL_MIN * 60_000).toISOString()

    const { error: upErr } = await admin
      .from('email_verification_codes')
      .upsert({ user_id: userData.user.id, code_hash: codeHash, expires_at: expiresAt, attempts: 0 })
    if (upErr) return json({ error: upErr.message }, 500)

    await sendEmail({
      to,
      subject: 'Seu código de confirmação | GFespaço',
      html: `<!doctype html><html lang="pt-BR"><body style="margin:0;background:#FAF8F5;font-family:Inter,Arial,sans-serif;color:#1A1814">
        <div style="max-width:560px;margin:0 auto;padding:32px 24px">
          <div style="font-size:22px;font-weight:700;color:#2C1810">GF<span style="color:#C4956A">espaço</span></div>
          <div style="background:#fff;border:1px solid #E5DFD7;border-radius:8px;padding:28px;margin-top:20px">
            <h1 style="margin:0 0 8px;font-size:20px;color:#2C1810">Confirme seu e-mail</h1>
            <p style="margin:0 0 16px;color:#8C8279">Olá, ${profile?.name ?? ''}. Use o código abaixo para confirmar seu e-mail:</p>
            <p style="margin:0;font-size:32px;font-weight:700;letter-spacing:8px;color:#2C1810">${code}</p>
            <p style="margin:16px 0 0;font-size:13px;color:#8C8279">O código expira em ${CODE_TTL_MIN} minutos. Se você não solicitou, ignore este e-mail.</p>
          </div>
        </div></body></html>`,
    })

    return json({ ok: true })
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : 'Falha ao enviar o código' }, 500)
  }
})
