-- ============================================================================
-- 0032 — Garante a comissão da plataforma em 12%
--
--   A coluna site_settings.service_fee_rate já nasce com default 0.120 (12%),
--   mas fixamos explicitamente o valor da linha singleton (id=1) para o caso de
--   ter sido alterado no painel. O trigger de preço lê essa taxa para calcular
--   breakdown.serviceFee = application_fee do split no Mercado Pago.
-- Idempotente.
-- ============================================================================
update public.site_settings set service_fee_rate = 0.120 where id = 1;
