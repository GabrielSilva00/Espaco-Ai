-- Feature flags do desenvolvedor (itens 2 e 13): liga/desliga login social e
-- define o texto "Desenvolvido por" do rodapé. Guardadas no singleton site_settings.
-- Leitura pública (Login/Cadastro/Footer leem os flags); escrita só admin (RLS já existente).

alter table public.site_settings
  add column if not exists google_login_enabled boolean not null default true;

alter table public.site_settings
  add column if not exists apple_login_enabled boolean not null default false;

alter table public.site_settings
  add column if not exists developed_by text not null default '';
