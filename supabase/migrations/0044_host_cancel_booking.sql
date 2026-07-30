-- ============================================================================
-- 0044 — Cancelamento de reserva PELO ANFITRIÃO, com motivo obrigatório.
--
-- Até aqui só o cliente podia cancelar: `cancel_booking` (0030) recusa qualquer
-- um que não seja `client_id`, e aplica a política por antecedência (100/50/0%).
-- O anfitrião não tinha caminho nenhum — precisava pedir para o cliente cancelar.
--
-- Regra de negócio nova: quando o cancelamento parte do ANFITRIÃO, o cliente não
-- teve culpa, então o reembolso é SEMPRE INTEGRAL, independente da antecedência.
-- O motivo é obrigatório e fica registrado na reserva (vai no e-mail ao cliente).
--
-- Idempotente.
-- ============================================================================

-- 1) Rastro do cancelamento ---------------------------------------------------
alter table public.bookings add column if not exists cancellation_reason text;
alter table public.bookings add column if not exists cancelled_by uuid references public.profiles (id);
alter table public.bookings add column if not exists cancelled_at timestamptz;

-- 2) Cancelamento pelo anfitrião ---------------------------------------------
-- Espelha cancel_booking (0030) em tudo — contrato vira CANCELLED mesmo se
-- assinado, transações PENDING são canceladas — mudando só duas coisas: quem
-- pode chamar (dono do espaço, padrão de cancel_payment_link) e o percentual.
create or replace function public.host_cancel_booking(p_booking_id uuid, p_reason text)
returns table (refund numeric)
language plpgsql security definer set search_path = public as $$
declare
  v_b public.bookings%rowtype;
  v_refund numeric := 0; v_paid boolean; v_space_name text; v_host uuid;
  v_reason text := btrim(coalesce(p_reason, ''));
begin
  if length(v_reason) < 10 then
    raise exception 'Descreva o motivo do cancelamento (mínimo 10 caracteres).';
  end if;

  select * into v_b from public.bookings where id = p_booking_id;
  if v_b.id is null then raise exception 'Reserva não encontrada'; end if;

  select name, host_id into v_space_name, v_host from public.spaces where id = v_b.space_id;
  if v_host is distinct from auth.uid() then raise exception 'Sem permissão'; end if;

  if v_b.status = 'CANCELLED' then return query select 0::numeric; return; end if;

  select exists(
    select 1 from public.transactions
    where booking_id = p_booking_id and type = 'PAYMENT' and status = 'COMPLETED'
  ) into v_paid;

  update public.bookings
    set status = 'CANCELLED',
        cancellation_reason = v_reason,
        cancelled_by = auth.uid(),
        cancelled_at = now()
    where id = p_booking_id;
  update public.contracts set status = 'CANCELLED'
    where booking_id = p_booking_id and status <> 'CANCELLED';
  update public.transactions set status = 'CANCELLED'
    where booking_id = p_booking_id and status = 'PENDING';

  -- Cancelamento do anfitrião: devolve tudo, sem desconto por antecedência.
  if v_paid then
    v_refund := v_b.total_price;
    insert into public.transactions
        (booking_id, host_id, type, description, amount, platform_fee, net_amount, status)
      values
        (p_booking_id, v_host, 'REFUND',
         'Reembolso integral — cancelado pelo anfitrião (' || coalesce(v_space_name, 'Espaço') || ')',
         v_refund, 0, -v_refund, 'COMPLETED');
  end if;

  return query select v_refund;
end; $$;

revoke all on function public.host_cancel_booking(uuid, text) from public;
grant execute on function public.host_cancel_booking(uuid, text) to authenticated;

-- 3) Registrar o motivo também no cancelamento pelo cliente -------------------
-- Mesma função da 0030, só acrescentando o rastro (motivo opcional aqui: o
-- cliente cancela pelo app sem formulário de justificativa).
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

  update public.bookings
    set status = 'CANCELLED', cancelled_by = auth.uid(), cancelled_at = now()
    where id = p_booking_id;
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
