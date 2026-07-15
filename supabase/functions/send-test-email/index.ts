// Edge Function: send-test-email  (requer JWT — verify_jwt ligado)
// Envia um e-mail de TESTE para o próprio admin, para validar a configuração de
// SMTP (Gmail) feita no painel /admin/email. Só o papel ADMIN pode chamar.
//
// Secrets: (SUPABASE_URL / SUPABASE_ANON_KEY / SUPABASE_SERVICE_ROLE_KEY injetados)
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { corsHeaders, json } from '../_shared/cors.ts'
import { sendEmail } from '../_shared/email.ts'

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
      .select('role, name, email')
      .eq('id', userData.user.id)
      .single()
    if (profile?.role !== 'ADMIN') return json({ error: 'Apenas administradores' }, 403)

    const to = profile.email ?? userData.user.email
    if (!to) return json({ error: 'Seu perfil não tem e-mail para o teste' }, 422)

    await sendEmail({
      to,
      subject: 'Teste de e-mail — EspaçoAI',
      html: `<!doctype html><html lang="pt-BR"><body style="margin:0;background:#FAF8F5;font-family:Inter,Arial,sans-serif;color:#1A1814">
        <div style="max-width:560px;margin:0 auto;padding:32px 24px">
          <div style="font-size:22px;font-weight:700;color:#2C1810">espaço<span style="color:#C4956A">ai</span></div>
          <div style="background:#fff;border:1px solid #E5DFD7;border-radius:8px;padding:28px;margin-top:20px">
            <h1 style="margin:0 0 8px;font-size:22px;color:#2C1810">Configuração de e-mail OK ✅</h1>
            <p style="margin:0;color:#8C8279">Olá, ${profile.name ?? 'admin'}. Se você recebeu este e-mail, o envio pelo servidor SMTP está funcionando.</p>
          </div>
        </div></body></html>`,
    })

    return json({ ok: true, to })
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : 'Falha ao enviar o e-mail de teste' }, 500)
  }
})
