-- ============================================================================
-- 0045 — RESET DOS CADASTROS (executado uma vez em produção em 2026-07-29)
--
-- Apaga TODOS os cadastros e todo o conteúdo gerado por usuário, sem exceção,
-- incluindo a conta de desenvolvedor. Decisão explícita do dono do projeto ao
-- levar o site para o lançamento: o banco tinha só dados de teste.
--
-- PRESERVA a configuração do site, que não é cadastro:
--   * site_settings — taxa de serviço (12%), contato, redes sociais, feature flags
--   * email_settings — SMTP
--
-- Consequência conhecida e aceita: sem nenhum usuário, NÃO existe mais acesso a
-- /admin/*. Um cadastro novo pelo site nunca vira ADMIN — o trigger
-- `guard_profile_update` (0015) reverte. Para recriar o desenvolvedor:
--   1) Supabase → Authentication → Add user (e-mail + senha);
--   2) promover a ADMIN com o bloco service_role de RUNBOOK-HARDENING.md.
--
-- Rodar de novo é inofensivo: em banco vazio todo DELETE é no-op.
-- ============================================================================

do $$
declare
  v_users int; v_spaces int; v_bookings int;
begin
  select count(*) into v_users    from auth.users;
  select count(*) into v_spaces   from public.spaces;
  select count(*) into v_bookings from public.bookings;

  -- A ordem é ditada pelas FKs `on delete restrict` de bookings → spaces →
  -- profiles. Mesma sequência já validada em `remove_test_accounts.sql`.

  -- 1) Filhas de bookings
  delete from public.contracts;
  delete from public.booking_addons;
  -- transactions.booking_id impede apagar a reserva antes da transação; solta o
  -- vínculo e a transação em si é apagada no passo 2.
  update public.transactions set booking_id = null where booking_id is not null;
  delete from public.bookings;

  -- 2) Conteúdo por usuário/espaço
  delete from public.transactions;
  delete from public.reviews;
  delete from public.messages;
  delete from public.conversations;
  delete from public.favorites;

  -- 3) Espaços — cascata para space_photos, space_pricing, space_rules,
  --    space_addons e blocked_dates
  delete from public.spaces;

  -- 4) Anfitrião: modelos de contrato, perfil e credenciais de recebimento
  delete from public.contract_templates;
  delete from public.host_profiles;
  delete from public.mp_credentials;

  -- 5) Efêmeros
  delete from public.email_verification_codes;
  delete from public.rate_limits;

  -- 6) Usuários — cascata para public.profiles
  delete from auth.users;

  raise notice 'Reset: % usuários, % espaços, % reservas removidos.',
    v_users, v_spaces, v_bookings;
end $$;
