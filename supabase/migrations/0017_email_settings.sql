-- EspaçoAI — Configuração de SMTP (ex.: Gmail) para os e-mails transacionais,
-- editável pelo painel do desenvolvedor/admin.
--
-- SEGURANÇA: a senha de app do SMTP é um SEGREDO. Ao contrário de site_settings
-- (leitura pública), esta tabela NÃO tem leitura pública — só a service_role
-- (Edge Functions) e as RPCs security definer abaixo a acessam. O admin lê via
-- get_email_settings (que NUNCA devolve a senha — só has_password) e escreve via
-- save_email_settings (que preserva a senha atual quando o campo vem vazio).

-- ============================================================================
-- 1) Tabela singleton protegida
-- ============================================================================
create table if not exists public.email_settings (
  id          int primary key default 1 check (id = 1),
  enabled     boolean     not null default false,
  smtp_host   text        not null default 'smtp.gmail.com',
  smtp_port   int         not null default 587,
  smtp_user   text        not null default '',
  smtp_pass   text        not null default '',
  from_name   text        not null default 'EspaçoAI',
  from_email  text        not null default '',
  updated_at  timestamptz not null default now()
);

insert into public.email_settings (id) values (1) on conflict (id) do nothing;

alter table public.email_settings enable row level security;
-- Sem policies de propósito: apenas a service_role (Edge Functions) e as RPCs
-- security definer abaixo têm acesso. O anon/authenticated NÃO lê esta tabela.

-- ============================================================================
-- 2) Leitura pelo admin — SEM a senha (write-only): devolve has_password
-- ============================================================================
create or replace function public.get_email_settings()
returns table (
  enabled boolean, smtp_host text, smtp_port int, smtp_user text,
  from_name text, from_email text, has_password boolean
) language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then
    raise exception 'Apenas administradores podem ler as configurações de e-mail';
  end if;
  return query
    select e.enabled, e.smtp_host, e.smtp_port, e.smtp_user,
           e.from_name, e.from_email, (e.smtp_pass <> '') as has_password
    from public.email_settings e
    where e.id = 1;
end; $$;

-- ============================================================================
-- 3) Escrita pelo admin — mantém a senha atual quando p_pass vem vazio/nulo
-- ============================================================================
create or replace function public.save_email_settings(
  p_enabled    boolean,
  p_smtp_host  text,
  p_smtp_port  int,
  p_smtp_user  text,
  p_from_name  text,
  p_from_email text,
  p_pass       text default null
) returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then
    raise exception 'Apenas administradores podem alterar as configurações de e-mail';
  end if;
  update public.email_settings set
    enabled    = coalesce(p_enabled, false),
    smtp_host  = coalesce(nullif(p_smtp_host, ''), 'smtp.gmail.com'),
    smtp_port  = coalesce(p_smtp_port, 587),
    smtp_user  = coalesce(p_smtp_user, ''),
    from_name  = coalesce(nullif(p_from_name, ''), 'EspaçoAI'),
    from_email = coalesce(p_from_email, ''),
    smtp_pass  = case when coalesce(p_pass, '') <> '' then p_pass else smtp_pass end,
    updated_at = now()
  where id = 1;
end; $$;
