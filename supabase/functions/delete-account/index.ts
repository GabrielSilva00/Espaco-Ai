// Edge Function: delete-account  (requer JWT)
// Direito de exclusão (LGPD). Como há registros com obrigação legal/contábil
// (contratos, reservas), fazemos ANONIMIZAÇÃO dos dados pessoais + bloqueio do
// login, em vez de apagar linhas (o que quebraria integridade referencial).
//
// Remove PII de profiles/host_profiles, apaga credenciais do Mercado Pago e
// bane a conta de autenticação.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { corsHeaders, json } from '../_shared/cors.ts'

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
    const uid = userData.user.id

    const admin = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    )

    const anonEmail = `removido+${uid}@gfespaco.invalid`

    // 1) Anonimiza o perfil (mantém a linha por integridade referencial)
    await admin.from('profiles').update({
      name: 'Usuário removido',
      email: anonEmail,
      cpf: '',
      phone: '',
      avatar: null,
    }).eq('id', uid)

    // 2) Anonimiza dados do anfitrião e remove credenciais de pagamento
    await admin.from('host_profiles').update({
      cpf_cnpj: '',
      bank_info: {},
      bio: '',
      mp_collector_id: null,
      mp_email: null,
    }).eq('user_id', uid)
    await admin.from('mp_credentials').delete().eq('host_id', uid)

    // 3) Bloqueia o login e troca o e-mail de autenticação
    await admin.auth.admin.updateUserById(uid, {
      email: anonEmail,
      ban_duration: '876600h', // ~100 anos
      user_metadata: { deleted: true },
    })

    return json({ ok: true })
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : 'erro' }, 500)
  }
})
