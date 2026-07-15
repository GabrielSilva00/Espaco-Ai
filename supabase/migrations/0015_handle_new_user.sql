-- EspaçoAI — Criação automática de perfil no cadastro (trigger em auth.users)
--
-- Motivação: até aqui o perfil de negócio (public.profiles) era inserido pelo
-- FRONTEND logo após o signUp. Isso quebra com "Confirm email" LIGADO, pois o
-- signUp não devolve sessão → o INSERT cai na RLS (auth.uid() nulo) e falha.
--
-- Solução: um trigger SECURITY DEFINER cria o perfil a partir de auth.users no
-- momento em que o usuário nasce (cadastro por e-mail/senha OU login Google).
-- Os dados vêm de raw_user_meta_data:
--   • e-mail/senha: o front envia name/cpf/phone/city/state/role/terms_version
--     em options.data (vira raw_user_meta_data).
--   • Google OAuth: só chegam name/full_name/avatar_url/picture do Google; os
--     demais campos ficam vazios e o usuário completa em /completar-cadastro.
--
-- Sinal de "cadastro completo" usado pelo app: cpf preenchido (o Google não o
-- fornece). Perfis "stub" (cpf vazio) → o front leva para completar o cadastro.

-- ============================================================================
-- 1) Função + trigger que cria o perfil
-- ============================================================================
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  meta  jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  vrole text := coalesce(nullif(meta->>'role', ''), 'CLIENT');
begin
  -- Nunca aceitar ADMIN vindo de metadata do cadastro (evita auto-promoção).
  if vrole not in ('CLIENT', 'HOST', 'BOTH') then
    vrole := 'CLIENT';
  end if;

  insert into public.profiles (
    id, name, email, cpf, phone, avatar, city, state, role,
    is_verified, terms_accepted_at, terms_version
  )
  values (
    new.id,
    coalesce(nullif(meta->>'name', ''), nullif(meta->>'full_name', ''),
             nullif(split_part(coalesce(new.email, ''), '@', 1), ''), 'Usuário'),
    coalesce(new.email, ''),
    coalesce(meta->>'cpf', ''),
    coalesce(meta->>'phone', ''),
    coalesce(nullif(meta->>'avatar_url', ''), nullif(meta->>'picture', '')),
    coalesce(meta->>'city', ''),
    coalesce(meta->>'state', ''),
    vrole,
    false,
    case when coalesce(meta->>'terms_version', '') <> '' then now() else null end,
    nullif(meta->>'terms_version', '')
  )
  on conflict (id) do nothing;

  return new;
end; $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ============================================================================
-- 2) Ajuste do guard de UPDATE de profiles (revisa o comportamento de 0013)
--
--    Antes: qualquer UPDATE de usuário comum CONGELAVA role (NEW.role:=OLD.role).
--    Isso agora atrapalha dois fluxos legítimos:
--      a) /completar-cadastro (Google) precisa gravar o role escolhido sobre o
--         stub criado pelo trigger (que nasce como CLIENT);
--      b) um cliente virar anfitrião por conta própria (CLIENT → HOST/BOTH).
--
--    Nova regra (mantém a invariância de segurança essencial): o usuário comum
--    pode alternar livremente entre CLIENT/HOST/BOTH, mas NUNCA se auto-promove
--    a ADMIN. is_verified continua congelado para não-admin.
-- ============================================================================
create or replace function public.guard_profile_update()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.is_service_role() or public.is_admin() then
    return NEW;
  end if;
  if NEW.role = 'ADMIN' then
    NEW.role := OLD.role;         -- ninguém se auto-promove a ADMIN
  end if;
  NEW.is_verified := OLD.is_verified;  -- nem forja o selo de verificado
  return NEW;
end; $$;
