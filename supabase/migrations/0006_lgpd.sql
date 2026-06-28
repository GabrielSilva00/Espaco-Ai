-- EspaçoAI — LGPD: registro de consentimento

alter table public.profiles add column if not exists terms_accepted_at timestamptz;
alter table public.profiles add column if not exists terms_version text;
