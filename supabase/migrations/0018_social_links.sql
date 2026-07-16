-- EspaçoAI — Redes sociais do rodapé (editáveis pelo desenvolvedor/admin)
-- Adiciona uma coluna jsonb à tabela singleton site_settings guardando, por rede,
-- se ela aparece no rodapé (enabled) e o link (url). A leitura é pública (rodapé)
-- e a escrita segue a policy de admin já existente em site_settings.

alter table public.site_settings
  add column if not exists social_links jsonb not null default jsonb_build_object(
    'instagram', jsonb_build_object('enabled', true,  'url', ''),
    'facebook',  jsonb_build_object('enabled', true,  'url', ''),
    'linkedin',  jsonb_build_object('enabled', true,  'url', ''),
    'youtube',   jsonb_build_object('enabled', false, 'url', ''),
    'twitter',   jsonb_build_object('enabled', false, 'url', ''),
    'tiktok',    jsonb_build_object('enabled', false, 'url', ''),
    'whatsapp',  jsonb_build_object('enabled', false, 'url', '')
  );
