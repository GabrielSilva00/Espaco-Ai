-- EspaçoAI — Aluguel manual (Fase 7)
-- Reaproveita a tabela `bookings` para registrar aluguéis feitos manualmente pelo
-- anfitrião (fora da plataforma), distinguindo-os das reservas automáticas do site.

-- ============================================================================
-- 1) Campos novos em bookings
-- ============================================================================
alter table public.bookings add column if not exists is_manual   boolean not null default false;
alter table public.bookings add column if not exists client_name text;   -- nome do cliente offline

-- ============================================================================
-- 2) Não recalcular o total em reservas manuais (respeita o valor digitado).
--    Reproduz o corpo atual de compute_booking_total() + guard no topo.
-- ============================================================================
create or replace function public.compute_booking_total()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_price numeric; v_mult numeric; v_cleaning numeric;
  v_weekend numeric := 0; v_subtotal numeric; v_fee numeric; v_dow int;
begin
  if NEW.is_manual then return NEW; end if;      -- reserva manual: mantém total/breakdown digitados
  select price, weekend_multiplier into v_price, v_mult
    from space_pricing where space_id = NEW.space_id and period = NEW.period;
  if v_price is null then
    raise exception 'Período inválido para este espaço';
  end if;
  select cleaning_fee into v_cleaning from spaces where id = NEW.space_id;
  v_dow := extract(dow from NEW.date);          -- 0=domingo, 6=sábado
  if v_dow = 0 or v_dow = 6 then
    v_weekend := round(v_price * (coalesce(v_mult, 1.2) - 1));
  end if;
  v_subtotal := v_price + v_weekend + coalesce(v_cleaning, 0);
  v_fee := round(v_subtotal * 0.05);            -- comissão da plataforma
  NEW.total_price := v_subtotal + v_fee;
  NEW.breakdown := jsonb_build_object(
    'base', v_price, 'weekendAdjustment', v_weekend,
    'cleaningFee', coalesce(v_cleaning, 0), 'addonsTotal', 0,
    'serviceFee', v_fee, 'total', NEW.total_price
  );
  return NEW;
end; $$;

-- ============================================================================
-- 3) RLS: permitir que o DONO do espaço insira uma reserva manual.
--    (a policy bookings_insert atual só permite o próprio cliente)
-- ============================================================================
drop policy if exists "bookings_insert_manual" on public.bookings;
create policy "bookings_insert_manual" on public.bookings for insert
  with check (is_manual and public.owns_space(space_id));
