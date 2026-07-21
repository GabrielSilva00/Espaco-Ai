-- ============================================================================
-- 0031 — Guarda o ID do pagamento do Mercado Pago na reserva
--
--   Para ESTORNAR automaticamente ao cancelar, precisamos do id do pagamento
--   aprovado (endpoint POST /v1/payments/{id}/refunds). O webhook passa a
--   gravar esse id em bookings.mp_payment_id quando o pagamento é aprovado.
-- Idempotente.
-- ============================================================================
alter table public.bookings
  add column if not exists mp_payment_id text;

comment on column public.bookings.mp_payment_id is
  'ID do pagamento aprovado no Mercado Pago (usado para estorno no cancelamento).';
