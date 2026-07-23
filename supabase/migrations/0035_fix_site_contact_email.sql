-- Define o e-mail de contato PÚBLICO do site (rodapé, Termos, Política de Privacidade).
--
-- A 0034_rebrand_gfespaco.sql (antiga 0030, renumerada por colisão de versão) define
-- contact_email = sac@gfespaco.com.br. Porém o contato público escolhido é contato@ —
-- o sac@ é apenas o remetente transacional. Esta migration roda depois e fixa o valor
-- definitivo, de forma incondicional.

update public.site_settings
   set contact_email = 'contato@gfespaco.com.br'
 where id = 1;

alter table public.site_settings
  alter column contact_email set default 'contato@gfespaco.com.br';
