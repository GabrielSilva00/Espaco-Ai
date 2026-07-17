-- EspaçoAI — Reservas por período e "noite anterior" (Fase 21)
--   * bookings.starts_previous_evening: reserva de dia inteiro que começa na
--     noite da véspera (o cliente paga Noite + Dia inteiro).
--   * compute_booking_total reescrito: soma múltiplos dias (end_date — bug
--     pré-existente: o trigger ignorava o intervalo) e a noite anterior,
--     espelhando utils/pricing.ts do frontend.
--   * Conflito por período no servidor: dois períodos conflitam se forem
--     iguais ou se um deles for FULL_DAY; bloqueios ocupam o dia todo.
--   * RPC pública get_space_occupancy: ocupação dia+período sem PII (a página
--     do espaço mostra a disponibilidade sem ler bookings sob RLS).
-- Idempotente.

alter table public.bookings
  add column if not exists starts_previous_evening boolean not null default false;

-- ============================================================================
-- Preço autoritativo no INSERT (reservas online): multi-day + noite anterior
-- ============================================================================
create or replace function public.compute_booking_total()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_price numeric; v_mult numeric; v_cleaning numeric;
  v_base numeric := 0; v_weekend numeric := 0; v_prev_evening numeric := 0;
  v_ev_price numeric; v_ev_mult numeric;
  v_subtotal numeric; v_fee numeric; v_dow int; v_rate numeric;
  v_day date;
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
    v_dow := extract(dow from v_day);  -- 0=domingo, 6=sábado
    if v_dow = 0 or v_dow = 6 then
      v_weekend := v_weekend + round(v_price * (coalesce(v_mult, 1.2) - 1));
    end if;
  end loop;

  -- Noite anterior (apenas em reservas de dia inteiro com período Noite ofertado)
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

  select cleaning_fee into v_cleaning from spaces where id = NEW.space_id;
  select coalesce(service_fee_rate, 0.05) into v_rate from site_settings where id = 1;
  v_rate := coalesce(v_rate, 0.05);
  v_subtotal := v_base + v_weekend + v_prev_evening + coalesce(v_cleaning, 0);
  v_fee := round(v_subtotal * v_rate);
  NEW.total_price := v_subtotal + v_fee;
  NEW.breakdown := jsonb_build_object(
    'base', v_base, 'weekendAdjustment', v_weekend,
    'cleaningFee', coalesce(v_cleaning, 0), 'addonsTotal', 0,
    'serviceFee', v_fee, 'total', NEW.total_price
  ) || case when v_prev_evening > 0
         then jsonb_build_object('previousEveningBase', v_prev_evening)
         else '{}'::jsonb end;
  return NEW;
end; $$;

-- ============================================================================
-- Conflito de disponibilidade por período (integridade no INSERT)
-- ============================================================================
create or replace function public.check_booking_conflict()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_conflicts int;
begin
  if NEW.status = 'CANCELLED' then return NEW; end if;
  with wanted as (
    select d::date as day, NEW.period as period
      from generate_series(NEW.date, coalesce(NEW.end_date, NEW.date), interval '1 day') d
    union all
    select (NEW.date - 1) as day, 'EVENING' as period
      where coalesce(NEW.starts_previous_evening, false)
  ),
  occupied as (
    select d::date as day, b.period
      from public.bookings b,
           generate_series(b.date, coalesce(b.end_date, b.date), interval '1 day') d
      where b.space_id = NEW.space_id and b.status <> 'CANCELLED' and b.id <> NEW.id
    union all
    select (b.date - 1) as day, 'EVENING'
      from public.bookings b
      where b.space_id = NEW.space_id and b.status <> 'CANCELLED' and b.id <> NEW.id
        and coalesce(b.starts_previous_evening, false)
    union all
    select bd.date as day, 'FULL_DAY'
      from public.blocked_dates bd where bd.space_id = NEW.space_id
  )
  select count(*) into v_conflicts
    from wanted w join occupied o on o.day = w.day
    where o.period = w.period or o.period = 'FULL_DAY' or w.period = 'FULL_DAY';
  if v_conflicts > 0 then
    raise exception 'Data/período indisponível: já existe reserva ou bloqueio em conflito';
  end if;
  return NEW;
end; $$;

drop trigger if exists trg_booking_conflict on public.bookings;
create trigger trg_booking_conflict before insert on public.bookings
  for each row execute function public.check_booking_conflict();

-- ============================================================================
-- Ocupação pública por dia+período (sem PII) — usada pelo calendário do espaço
-- ============================================================================
create or replace function public.get_space_occupancy(p_space_id uuid)
returns table (date date, period text)
language sql stable security definer set search_path = public as $$
  select d::date as date, b.period
    from public.bookings b,
         generate_series(b.date, coalesce(b.end_date, b.date), interval '1 day') d
    where b.space_id = p_space_id and b.status <> 'CANCELLED'
  union all
  select (b.date - 1) as date, 'EVENING' as period
    from public.bookings b
    where b.space_id = p_space_id and b.status <> 'CANCELLED'
      and coalesce(b.starts_previous_evening, false)
  union all
  select bd.date, 'FULL_DAY'
    from public.blocked_dates bd where bd.space_id = p_space_id;
$$;
revoke all on function public.get_space_occupancy(uuid) from public;
grant execute on function public.get_space_occupancy(uuid) to anon, authenticated;
