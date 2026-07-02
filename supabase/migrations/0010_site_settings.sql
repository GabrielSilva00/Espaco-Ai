-- EspaçoAI — Papel ADMIN e configurações de contato do site (Fase 10)
-- Cria o papel de desenvolvedor/administrador e uma tabela singleton com o
-- contato do site (telefone/e-mail), lida pelo rodapé e editada pelo admin.

-- ============================================================================
-- 1) Permitir o papel 'ADMIN' em profiles
-- ============================================================================
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles
  add constraint profiles_role_check check (role in ('CLIENT', 'HOST', 'BOTH', 'ADMIN'));

-- ============================================================================
-- 2) Helper: usuário atual é admin?
-- ============================================================================
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'ADMIN');
$$;

-- ============================================================================
-- 3) Tabela singleton de configurações do site
-- ============================================================================
create table if not exists public.site_settings (
  id                int primary key default 1 check (id = 1),
  contact_email     text not null default 'contato@espacoai.com.br',
  contact_phone     text not null default '',
  contact_whatsapp  text not null default ''
);

insert into public.site_settings (id) values (1) on conflict (id) do nothing;

alter table public.site_settings enable row level security;

-- Leitura pública (rodapé); escrita só para admin.
drop policy if exists "site_settings_select" on public.site_settings;
create policy "site_settings_select" on public.site_settings for select using (true);

drop policy if exists "site_settings_write_admin" on public.site_settings;
create policy "site_settings_write_admin" on public.site_settings for all
  using (public.is_admin()) with check (public.is_admin());
