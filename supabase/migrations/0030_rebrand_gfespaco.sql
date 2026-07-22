-- GFespaço — Rebrand: atualiza valores de marca persistidos no banco.
-- Cobre o e-mail de contato do site (rodapé/DPO) e o nome de remetente do SMTP.
-- Segue o padrão da 0014: só altera a linha se ainda estiver no valor ANTIGO,
-- para não sobrescrever algo já customizado no painel /admin.

-- ── site_settings.contact_email (rodapé, Termos e Política de Privacidade) ──
alter table public.site_settings
  alter column contact_email set default 'sac@gfespaco.com.br';

update public.site_settings
   set contact_email = 'sac@gfespaco.com.br'
 where id = 1
   and contact_email in ('contato@espacoai.com.br', 'oficialespacoai@gmail.com', '');

-- ── email_settings.from_name (nome de remetente dos e-mails via SMTP) ──
alter table public.email_settings
  alter column from_name set default 'GFespaço';

update public.email_settings
   set from_name = 'GFespaço'
 where id = 1
   and from_name = 'EspaçoAI';

-- ── RPC de escrita do admin: atualiza o fallback de from_name (quando salvo vazio) ──
-- Mesma assinatura/corpo da 0017, só troca o padrão 'EspaçoAI' -> 'GFespaço'.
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
    from_name  = coalesce(nullif(p_from_name, ''), 'GFespaço'),
    from_email = coalesce(p_from_email, ''),
    smtp_pass  = case when coalesce(p_pass, '') <> '' then p_pass else smtp_pass end,
    updated_at = now()
  where id = 1;
end; $$;
