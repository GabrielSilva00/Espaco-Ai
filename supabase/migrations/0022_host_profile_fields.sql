-- EspaçoAI — Verificação de contato do anfitrião persistida (Fase 22)
-- email_verified/phone_verified existiam só no tipo do frontend; a página de
-- Configurações "salvava" e o valor se perdia. Idempotente.

alter table public.host_profiles add column if not exists email_verified boolean not null default false;
alter table public.host_profiles add column if not exists phone_verified boolean not null default false;
