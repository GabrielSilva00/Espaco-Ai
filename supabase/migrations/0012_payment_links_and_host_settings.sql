-- EspaçoAI — Link de pagamento p/ aluguéis manuais, configurações do anfitrião
-- e taxa de serviço configurável (Fase 12)

-- ============================================================================
-- 1) Link de pagamento em aluguéis manuais
-- ============================================================================
-- Origem do pagamento de um aluguel manual: combinado por fora ('MANUAL') ou
-- pago pelo cliente via link de pagamento gerado ('PAYMENT_LINK').
alter table public.bookings
  add column if not exists manual_payment_type text
    check (manual_payment_type in ('MANUAL', 'PAYMENT_LINK'));

-- Token do link de pagamento (usado na página pública /pagar/:token).
alter table public.bookings
  add column if not exists payment_link_token text unique;

-- ============================================================================
-- 2) Campos adicionais de configuração do anfitrião
-- ============================================================================
alter table public.host_profiles add column if not exists phone             text;
alter table public.host_profiles add column if not exists whatsapp          text;
alter table public.host_profiles add column if not exists person_type       text check (person_type in ('PF', 'PJ'));
alter table public.host_profiles add column if not exists company_name      text;
alter table public.host_profiles add column if not exists notification_prefs jsonb;
alter table public.host_profiles add column if not exists booking_prefs      jsonb;

-- ============================================================================
-- 3) Taxa de serviço configurável pelo desenvolvedor
-- ============================================================================
alter table public.site_settings
  add column if not exists service_fee_rate numeric(4,3) not null default 0.120;
