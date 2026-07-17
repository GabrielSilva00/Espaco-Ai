-- EspaçoAI — Configuração de precificação por período (Fase 20)
--   * Persiste rental_mode / max_rental_days (antes só existiam no frontend).
--   * Infraestrutura personalizada ("Outro") em custom_infra.
--   * Horários de check-in/check-out POR PERÍODO em space_pricing.
-- Idempotente.

alter table public.spaces
  add column if not exists rental_mode text not null default 'BOTH'
    check (rental_mode in ('PERIOD', 'FULL_DAY', 'BOTH'));
alter table public.spaces add column if not exists max_rental_days int;
alter table public.spaces add column if not exists custom_infra text[] not null default '{}';

alter table public.space_pricing add column if not exists check_in  text;
alter table public.space_pricing add column if not exists check_out text;

-- Defaults coerentes com os horários exibidos hoje (PERIOD_HOURS do frontend)
update public.space_pricing set check_in = '08:00', check_out = '12:00' where period = 'MORNING'   and check_in is null;
update public.space_pricing set check_in = '12:00', check_out = '18:00' where period = 'AFTERNOON' and check_in is null;
update public.space_pricing set check_in = '18:00', check_out = '02:00' where period = 'EVENING'   and check_in is null;
update public.space_pricing set check_in = '08:00', check_out = '02:00' where period = 'FULL_DAY'  and check_in is null;
