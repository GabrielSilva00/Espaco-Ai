-- ============================================================================
-- 0030 — Cancelamento reflete no contrato assinado + public key do checkout
--
--   1) cancel_booking / cancel_payment_link: ao cancelar, o contrato passa a
--      CANCELLED MESMO se já estava SIGNED (antes preservava "Assinado", o que
--      confundia a página de contratos).
--   2) checkout_public_key(booking): retorna a public key do Mercado Pago do
--      anfitrião do espaço, para o Checkout Transparente (Bricks) tokenizar o
--      cartão NO NAVEGADOR. Public key não é secreta.
-- Idempotente.
-- ============================================================================

-- 1) Cancelamento de reserva ------------------------------------------------
create or replace function public.cancel_booking(p_booking_id uuid)
returns table (refund numeric)
language plpgsql security definer set search_path = public as $$
declare
  v_b public.bookings%rowtype;
  v_policy text; v_days int; v_days_until int; v_pct numeric;
  v_refund numeric := 0; v_paid boolean; v_space_name text; v_host uuid;
begin
  select * into v_b from public.bookings where id = p_booking_id;
  if v_b.id is null then raise exception 'Reserva não encontrada'; end if;
  if v_b.client_id <> auth.uid() then raise exception 'Sem permissão'; end if;
  if v_b.status = 'CANCELLED' then return query select 0::numeric; return; end if;

  select cancellation_policy into v_policy from public.contracts
    where booking_id = p_booking_id and status <> 'CANCELLED' limit 1;
  v_policy := coalesce(v_policy, 'MODERATE');
  v_days := case v_policy when 'FLEXIBLE' then 7 when 'STRICT' then 30 else 15 end;
  v_days_until := v_b.date - current_date;
  v_pct := case when v_days_until >= v_days then 1 when v_days_until >= 1 then 0.5 else 0 end;

  select exists(
    select 1 from public.transactions
    where booking_id = p_booking_id and type = 'PAYMENT' and status = 'COMPLETED'
  ) into v_paid;

  update public.bookings set status = 'CANCELLED' where id = p_booking_id;
  -- Cancela o contrato mesmo se estava assinado (reflete o cancelamento).
  update public.contracts set status = 'CANCELLED'
    where booking_id = p_booking_id and status <> 'CANCELLED';
  update public.transactions set status = 'CANCELLED'
    where booking_id = p_booking_id and status = 'PENDING';

  if v_paid and v_pct > 0 then
    v_refund := round(v_b.total_price * v_pct);
    select name, host_id into v_space_name, v_host from public.spaces where id = v_b.space_id;
    insert into public.transactions
        (booking_id, host_id, type, description, amount, platform_fee, net_amount, status)
      values
        (p_booking_id, v_host, 'REFUND',
         'Reembolso — cancelamento (' || coalesce(v_space_name, 'Espaço') || ')',
         v_refund, 0, -v_refund, 'COMPLETED');
  end if;
  return query select v_refund;
end; $$;
revoke all on function public.cancel_booking(uuid) from public;
grant execute on function public.cancel_booking(uuid) to authenticated;

-- 2) Cancelamento de link de pagamento --------------------------------------
create or replace function public.cancel_payment_link(p_booking_id uuid)
returns boolean language plpgsql security definer set search_path = public as $$
declare v_booking public.bookings%rowtype;
begin
  select * into v_booking from public.bookings where id = p_booking_id;
  if v_booking.id is null then return false; end if;
  if not exists (select 1 from public.spaces s
                   where s.id = v_booking.space_id and s.host_id = auth.uid()) then
    raise exception 'Sem permissão';
  end if;
  if coalesce(v_booking.is_paid, false) then return false; end if;

  update public.bookings
    set payment_link_token = null, manual_payment_type = 'MANUAL'
    where id = p_booking_id;
  update public.transactions set status = 'CANCELLED'
    where booking_id = p_booking_id and status = 'PENDING';
  update public.contracts set status = 'CANCELLED'
    where booking_id = p_booking_id and status <> 'CANCELLED';
  return true;
end; $$;
revoke all on function public.cancel_payment_link(uuid) from public;
grant execute on function public.cancel_payment_link(uuid) to authenticated;

-- 3) Public key do anfitrião para o Checkout Transparente --------------------
create or replace function public.checkout_public_key(p_booking_id uuid)
returns text
language plpgsql security definer set search_path = public as $$
declare v_b public.bookings%rowtype; v_host uuid; v_pk text;
begin
  select * into v_b from public.bookings where id = p_booking_id;
  if v_b.id is null then raise exception 'Reserva não encontrada'; end if;
  -- Só o cliente da reserva online e pendente pode iniciar o pagamento.
  if v_b.client_id <> auth.uid() then raise exception 'Sem permissão'; end if;
  if coalesce(v_b.is_manual, false) then return null; end if;

  select s.host_id into v_host from public.spaces s where s.id = v_b.space_id;
  select public_key into v_pk from public.mp_credentials where host_id = v_host;
  return v_pk; -- public key não é secreta
end; $$;
revoke all on function public.checkout_public_key(uuid) from public;
grant execute on function public.checkout_public_key(uuid) to authenticated;
