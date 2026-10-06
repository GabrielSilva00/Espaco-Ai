-- GFespaço — Correções de cadastro/login (auditoria pré-lançamento).
--
-- 1) SEGURANÇA: o usuário conseguia marcar o próprio `email_verified = true`
--    com um UPDATE em profiles (a guarda só congelava `is_verified`), pulando a
--    confirmação de e-mail que trava reservas (0041). Agora só service role
--    (Edge Function verify-email-code) e admin alteram esse campo.
--
-- 2) Login com Google comprova o e-mail (o Google só entrega e-mail verificado):
--    a) conta nova pelo Google nasce com email_verified = true;
--    b) conta de e-mail/senha que depois entra pelo Google com o MESMO e-mail
--       (o Supabase vincula a identidade Google ao mesmo usuário) também passa a
--       ter o e-mail confirmado — sem pedir o código de novo.
--
-- Idempotente.

-- ============================================================================
-- 1) Guarda de UPDATE em profiles: congela também email_verified
-- ============================================================================
create or replace function public.guard_profile_update()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  -- `app.trusted_profile_write` é ligado (só na transação) por funções do próprio
  -- banco, como handle_google_identity; o cliente via API não consegue ligá-lo.
  if public.is_service_role() or public.is_admin()
     or current_setting('app.trusted_profile_write', true) = 'on' then
    return NEW;
  end if;
  if NEW.role = 'ADMIN' then
    NEW.role := OLD.role;                    -- ninguém se auto-promove a ADMIN
  end if;
  NEW.is_verified    := OLD.is_verified;     -- nem forja o selo de verificado
  NEW.email_verified := OLD.email_verified;  -- nem pula a confirmação de e-mail
  return NEW;
end; $$;

-- ============================================================================
-- 2) Identidade Google (cadastro novo ou vínculo a conta existente) confirma o e-mail
-- ============================================================================
create or replace function public.handle_google_identity()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.provider = 'google' then
    -- No callback do OAuth não há JWT de service role: libera a guarda só aqui.
    perform set_config('app.trusted_profile_write', 'on', true);
    update public.profiles set email_verified = true
     where id = new.user_id and email_verified = false;
    perform set_config('app.trusted_profile_write', 'off', true);
  end if;
  return new;
end; $$;

drop trigger if exists on_auth_identity_created on auth.identities;
create trigger on_auth_identity_created
  after insert on auth.identities
  for each row execute function public.handle_google_identity();

-- Contas Google já existentes (criadas antes desta migration)
do $$
begin
  perform set_config('app.trusted_profile_write', 'on', true);
  update public.profiles p set email_verified = true
    from auth.identities i
   where i.user_id = p.id and i.provider = 'google' and p.email_verified = false;
  perform set_config('app.trusted_profile_write', 'off', true);
end $$;
