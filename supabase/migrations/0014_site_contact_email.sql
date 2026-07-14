-- EspaçoAI — Atualiza o e-mail de contato/DPO oficial do site.
-- O e-mail de site_settings alimenta o rodapé, a Política de Privacidade e os
-- Termos de Serviço (contato do Encarregado/DPO). Editável no painel /admin/contato.

-- Novo padrão da coluna (novas instalações já nascem com o e-mail oficial).
alter table public.site_settings alter column contact_email set default 'oficialespacoai@gmail.com';

-- Atualiza a linha existente APENAS se ainda estiver no padrão antigo,
-- para não sobrescrever um e-mail já customizado pelo admin.
update public.site_settings
   set contact_email = 'oficialespacoai@gmail.com'
 where id = 1
   and contact_email in ('contato@espacoai.com.br', '');
