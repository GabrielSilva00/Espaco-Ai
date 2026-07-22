-- ============================================================================
-- 0033 — Guarda a taxa do Mercado Pago na transação
--
--   Para o financeiro do anfitrião mostrar o LÍQUIDO real (já sem a taxa do MP
--   e sem a comissão da plataforma), o webhook passa a gravar a taxa cobrada
--   pelo MP (fee_details / mercadopago_fee) em transactions.mp_fee.
--   net_amount = amount - platform_fee - mp_fee.
-- Idempotente.
-- ============================================================================
alter table public.transactions
  add column if not exists mp_fee numeric not null default 0;

comment on column public.transactions.mp_fee is
  'Taxa cobrada pelo Mercado Pago no pagamento (deduzida do repasse ao anfitrião).';
