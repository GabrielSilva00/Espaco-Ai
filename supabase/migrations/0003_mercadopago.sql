-- EspaçoAI — Mercado Pago (split marketplace) / Fase 4

-- Credenciais OAuth do vendedor (anfitrião). NUNCA exposto ao cliente:
-- RLS habilitado e SEM policies → apenas a service role (Edge Functions) acessa.
create table public.mp_credentials (
  host_id       uuid primary key references public.profiles (id) on delete cascade,
  mp_user_id    text not null,                 -- collector_id do vendedor
  access_token  text not null,
  refresh_token text,
  public_key    text,
  token_type    text,
  expires_at    timestamptz,
  scope         text,
  updated_at    timestamptz not null default now()
);
alter table public.mp_credentials enable row level security;
-- (intencionalmente sem CREATE POLICY)

-- Campos públicos de status já existem em host_profiles (mp_collector_id, mp_email),
-- definidos na migration 0001. Aqui apenas garantimos que existam em bancos antigos:
alter table public.host_profiles add column if not exists mp_collector_id text;
alter table public.host_profiles add column if not exists mp_email text;
