-- EspaçoAI — Endurecimento de segurança (Fase 27)
-- Correções da revisão de segurança:
--   1) get_payment_link_contract não deve expor o documento (CPF/CNPJ) completo
--      do anfitrião na página pública do link — mascara host_doc como já fazia
--      com client_doc.
--   2) compute_booking_total limita a quantidade de adicionais "por unidade" ao
--      estoque disponível (evita quantidade arbitrária).
--   3) profiles: a policy de INSERT passa a proibir role='ADMIN' e is_verified=true
--      (defesa em profundidade contra auto-promoção; o cadastro real usa o
--      trigger handle_new_user, que é SECURITY DEFINER e não passa por RLS).
-- Idempotente.

-- ============================================================================
-- 1) Mascara host_doc (além de client_doc) na RPC pública do link
-- ============================================================================
create or replace function public.get_payment_link_contract(p_token text)
returns table (contract jsonb, template jsonb)
language sql stable security definer set search_path = public as $$
  select
    to_jsonb(c)
      || jsonb_build_object('client_doc',
           case when c.client_doc is null or c.client_doc = '' then null
                else '•••••' || right(c.client_doc, 2) end)
      || jsonb_build_object('host_doc',
           case when c.host_doc is null or c.host_doc = '' then null
                else '•••••' || right(c.host_doc, 2) end),
    (select to_jsonb(t) from public.contract_templates t
       where t.host_id = s.host_id
       order by t.created_at limit 1)
  from public.bookings b
  join public.contracts c on c.booking_id = b.id and c.status <> 'CANCELLED'
  join public.spaces s on s.id = b.space_id
  where b.payment_link_token = p_token
  limit 1;
$$;
revoke all on function public.get_payment_link_contract(text) from public;
grant execute on function public.get_payment_link_contract(text) to anon, authenticated;

-- ============================================================================
-- 2) compute_booking_total: limita a quantidade de adicional PER_UNIT ao estoque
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
  r jsonb; a_price numeric; a_type text; a_name text; a_qty int; a_stock int;
begin
  if NEW.is_manual then return NEW; end if;
  select price, weekend_multiplier into v_price, v_mult
    from space_pricing where space_id = NEW.space_id and period = NEW.period;
  if v_price is null or v_price <= 0 then
    raise exception 'Período inválido para este espaço';
  end if;

  for v_day in
    select generate_series(NEW.date, coalesce(NEW.end_date, NEW.date), interval '1 day')::date
  loop
    v_base := v_base + v_price;
    v_dow := extract(dow from v_day);
    if v_dow = 0 or v_dow = 6 then
      v_weekend := v_weekend + round(v_price * (coalesce(v_mult, 1.2) - 1));
    end if;
  end loop;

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

  if NEW.addons is not null and jsonb_typeof(NEW.addons) = 'array' then
    for r in select value from jsonb_array_elements(NEW.addons) loop
      select price, pricing_type, name, stock into a_price, a_type, a_name, a_stock
        from space_addons where id = (r->>'addonId')::uuid and space_id = NEW.space_id;
      if a_price is not null then
        a_qty := case
          when a_type = 'PER_GUEST' then coalesce(NEW.guests_count, 1)
          when a_type = 'FLAT' then 1
          else greatest(coalesce((r->>'quantity')::int, 1), 1) end;
        -- Limita "por unidade" ao estoque, quando houver.
        if a_type = 'PER_UNIT' and a_stock is not null then
          a_qty := least(a_qty, a_stock);
        end if;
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
  v_fee := round(v_subtotal * v_rate);
  NEW.total_price := v_subtotal;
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
-- 3) profiles: INSERT não pode nascer ADMIN nem verificado (defesa em profundidade)
-- ============================================================================
drop policy if exists "profiles_insert_self" on public.profiles;
create policy "profiles_insert_self" on public.profiles for insert
  with check (id = auth.uid() and role <> 'ADMIN' and is_verified = false);
