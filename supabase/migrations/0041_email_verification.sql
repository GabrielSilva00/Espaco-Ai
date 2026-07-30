-- Confirmação de e-mail por código (item 26b).
-- - profiles.email_verified: e-mail confirmado? (contas existentes são "grandfathered")
-- - email_verification_codes: código de 6 dígitos (hash) com expiração — só as Edge
--   Functions (service role) acessam.
-- - Trava: cliente só cria reserva self-service com e-mail confirmado.

alter table public.profiles
  add column if not exists email_verified boolean not null default false;

-- Contas já existentes seguem funcionando sem novo passo.
update public.profiles set email_verified = true where email_verified = false;

create table if not exists public.email_verification_codes (
  user_id     uuid primary key references auth.users (id) on delete cascade,
  code_hash   text not null,
  expires_at  timestamptz not null,
  attempts    int not null default 0,
  created_at  timestamptz not null default now()
);

alter table public.email_verification_codes enable row level security;
-- Sem policies: apenas o service role (Edge Functions) acessa; clientes não leem códigos.

-- Trava de reserva: cliente só reserva (não manual) com e-mail confirmado.
-- Inserts por service role (webhook de pagamento) têm auth.uid() nulo e passam.
create or replace function public.enforce_email_verified()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and coalesce(new.is_manual, false) = false then
    if not exists (select 1 from public.profiles where id = auth.uid() and email_verified) then
      raise exception 'EMAIL_NOT_VERIFIED'
        using hint = 'Confirme seu e-mail para concluir a reserva.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_enforce_email_verified on public.bookings;
create trigger trg_enforce_email_verified before insert on public.bookings
  for each row execute function public.enforce_email_verified();
