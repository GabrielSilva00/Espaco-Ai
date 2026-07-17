-- EspaçoAI — Comissão do anfitrião, adicionais do cliente e cancelamento (Fase 26)
--   * A taxa de serviço deixa de ser somada ao total do cliente: passa a ser a
--     COMISSÃO da plataforma, descontada do repasse ao anfitrião (só aparece
--     para o anfitrião, no Financeiro).
--   * bookings.addons (jsonb): serviços adicionais escolhidos pelo cliente. O
--     trigger valida os preços contra space_addons (anti-adulteração) e soma ao
--     total.
--   * cancel_booking: cancelamento pelo cliente com política de reembolso.
-- Idempotente.

alter table public.bookings add column if not exists addons jsonb not null default '[]'::jsonb;

-- ============================================================================
-- Preço autoritativo no INSERT: multi-day + noite anterior + adicionais, SEM
-- somar a comissão ao cliente (a comissão é registrada em serviceFee).
-- ============================================================================
create or replace function public.compute_booking_total()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_price numeric; v_mult numeric; v_cleaning numeric;
  v_base numeric := 0; v_weekend numeric := 0; v_prev_evening numeric := 0;
  v_ev_price numeric; v_ev_mult numeric;
  v_subtotal numeric; v_fee numeric; v_dow int; v_rate numeric;
  v_day date;
  v_addons numeric := 0; v_resolved jsonb := '[]'::jsonb;
  r jsonb; a_price numeric; a_type text; a_name text; a_qty int;
begin
  if NEW.is_manual then return NEW; end if;  -- reserva manual: mantém total/breakdown digitados
  select price, weekend_multiplier into v_price, v_mult
    from space_pricing where space_id = NEW.space_id and period = NEW.period;
  if v_price is null or v_price <= 0 then
    raise exception 'Período inválido para este espaço';
  end if;

  -- Soma cada dia do intervalo (com ajuste de FDS por dia)
  for v_day in
    select generate_series(NEW.date, coalesce(NEW.end_date, NEW.date), interval '1 day')::date
  loop
    v_base := v_base + v_price;
    v_dow := extract(dow from v_day);
    if v_dow = 0 or v_dow = 6 then
      v_weekend := v_weekend + round(v_price * (coalesce(v_mult, 1.2) - 1));
    end if;
  end loop;

  -- Noite anterior (só em dia inteiro com período Noite ofertado)
  if coalesce(NEW.starts_previous_evening, false) then
    if NEW.period <> 'FULL_DAY' then
      raise exception 'Iniciar na noite anterior só vale para reservas de dia inteiro';
    end if;
    select price, weekend_multiplier into v_ev_price, v_ev_mult
      from space_pricing where space_id = NEW.space_id and period = 'EVENING';
    if v_ev_price is null or v_ev_price <= 0 then
      raise exception 'Este espaço não oferece o período Noite';
    end if;
    v_prev_evening := v_ev_price;
    v_dow := extract(dow from NEW.date - 1);
    if v_dow = 0 or v_dow = 6 then
      v_prev_evening := v_prev_evening + round(v_ev_price * (coalesce(v_ev_mult, 1.2) - 1));
    end if;
  end if;

  -- Adicionais escolhidos pelo cliente: preço autoritativo de space_addons
  if NEW.addons is not null and jsonb_typeof(NEW.addons) = 'array' then
    for r in select value from jsonb_array_elements(NEW.addons) loop
      select price, pricing_type, name into a_price, a_type, a_name
        from space_addons where id = (r->>'addonId')::uuid and space_id = NEW.space_id;
      if a_price is not null then
        a_qty := case
          when a_type = 'PER_GUEST' then coalesce(NEW.guests_count, 1)
          when a_type = 'FLAT' then 1
          else coalesce((r->>'quantity')::int, 1) end;
        v_addons := v_addons + a_price * a_qty;
        v_resolved := v_resolved || jsonb_build_object(
          'addonId', (r->>'addonId'), 'name', a_name, 'quantity', a_qty, 'price', a_price);
      end if;
    end loop;
  end if;
  NEW.addons := v_resolved;

  select cleaning_fee into v_cleaning from spaces where id = NEW.space_id;
  select coalesce(service_fee_rate, 0.05) into v_rate from site_settings where id = 1;
  v_rate := coalesce(v_rate, 0.05);
  v_subtotal := v_base + v_weekend + v_prev_evening + coalesce(v_cleaning, 0) + v_addons;
  v_fee := round(v_subtotal * v_rate);          -- comissão (descontada do anfitrião)
  NEW.total_price := v_subtotal;                 -- o cliente paga só o aluguel
  NEW.breakdown := jsonb_build_object(
    'base', v_base, 'weekendAdjustment', v_weekend,
    'cleaningFee', coalesce(v_cleaning, 0), 'addonsTotal', v_addons,
    'serviceFee', v_fee, 'total', v_subtotal
  ) || case when v_prev_evening > 0
         then jsonb_build_object('previousEveningBase', v_prev_evening)
         else '{}'::jsonb end;
  return NEW;
end; $$;

-- ============================================================================
-- Cancelamento pelo cliente, com política de reembolso
--   Reembolso: integral se cancelar com a antecedência da política
--   (Flexível 7 / Moderada 15 / Rígida 30 dias); 50% até 1 dia antes; 0% na
--   véspera/no dia. Reembolso só é lançado se já houve pagamento concluído.
-- ============================================================================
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
  update public.contracts set status = 'CANCELLED'
    where booking_id = p_booking_id and status <> 'SIGNED';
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
