-- ============================================================================
-- 0043 — Base única da comissão + fim do fallback silencioso de 5%
--
-- Dois problemas apurados na auditoria de 2026-07-27:
--
-- 1) Base divergente: o trigger de preço calcula a comissão sobre o SUBTOTAL,
--    mas o link de pagamento (generate_payment_link, mp-pay-link, mp-webhook)
--    calculava sobre total_price. Hoje os dois coincidem (desde a 0026,
--    total = subtotal), então isto NÃO muda nenhum valor cobrado — remove a
--    fragilidade de os dois caminhos se separarem numa mudança futura.
--
-- 2) Fallback silencioso: todo ponto usava `coalesce(service_fee_rate, 0.05)`.
--    Se a linha `site_settings id = 1` sumisse, a comissão cairia de 12% para
--    5% sem nenhum aviso — a plataforma perderia dinheiro em silêncio. Agora a
--    taxa vem de uma função única, que FALHA em vez de arbitrar um valor.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- Fonte única da taxa. Sem linha de configuração, aborta a operação.
-- ----------------------------------------------------------------------------
create or replace function public.platform_fee_rate()
returns numeric language plpgsql stable security definer set search_path = public as $$
declare v_rate numeric;
begin
  select service_fee_rate into v_rate from site_settings where id = 1;
  if v_rate is null then
    raise exception
      'Taxa de serviço não configurada (site_settings id=1). Configure em /admin/taxa antes de gerar cobranças.';
  end if;
  if v_rate < 0 or v_rate >= 1 then
    raise exception 'Taxa de serviço inválida: % (esperado entre 0 e 1)', v_rate;
  end if;
  return v_rate;
end; $$;
comment on function public.platform_fee_rate() is
  'Taxa de comissão da plataforma (fração). Falha se não estiver configurada — nunca arbitra um valor.';
grant execute on function public.platform_fee_rate() to authenticated, service_role;

-- ----------------------------------------------------------------------------
-- Base de cálculo da comissão: o SUBTOTAL da reserva.
-- Desde a 0026 o subtotal é `breakdown->>'total'`; reservas antigas ou manuais
-- sem breakdown caem em total_price.
-- ----------------------------------------------------------------------------
create or replace function public.booking_fee_base(p_booking_id uuid)
returns numeric language sql stable security definer set search_path = public as $$
  select coalesce(
           nullif(b.breakdown->>'total', '')::numeric,
           b.total_price,
           0)
    from bookings b
   where b.id = p_booking_id;
$$;
comment on function public.booking_fee_base(uuid) is
  'Subtotal da reserva usado como base da comissão — mesma base do trigger compute_booking_total.';
grant execute on function public.booking_fee_base(uuid) to authenticated, service_role;

-- ----------------------------------------------------------------------------
-- Trigger de preço: passa a usar platform_fee_rate() (sem coalesce 0.05).
-- Idêntico ao da 0027 no resto — só a origem da taxa muda.
-- ----------------------------------------------------------------------------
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
  v_rate := public.platform_fee_rate();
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

-- ----------------------------------------------------------------------------
-- Link de pagamento: mesma base (subtotal) e mesma origem de taxa.
-- Corpo idêntico ao da 0023, exceto o bloco da transação PENDING.
-- ----------------------------------------------------------------------------
create or replace function public.generate_payment_link(p_booking_id uuid)
returns table (token text, contract_id uuid)
language plpgsql security definer set search_path = public as $$
declare
  v_booking public.bookings%rowtype;
  v_space public.spaces%rowtype;
  v_token text; v_contract_id uuid;
  v_host_name text; v_host_doc text;
  v_rate numeric; v_fee numeric; v_seq text; v_base numeric;
begin
  select * into v_booking from public.bookings where id = p_booking_id;
  if v_booking.id is null then raise exception 'Reserva não encontrada'; end if;
  select * into v_space from public.spaces where id = v_booking.space_id;
  if v_space.host_id is distinct from auth.uid() then raise exception 'Sem permissão'; end if;
  if not coalesce(v_booking.is_manual, false) then
    raise exception 'Só aluguéis manuais geram link de pagamento';
  end if;
  if coalesce(v_booking.is_paid, false) then raise exception 'Este aluguel já foi pago'; end if;

  v_token := coalesce(v_booking.payment_link_token, gen_random_uuid()::text);
  update public.bookings set payment_link_token = v_token where id = p_booking_id;

  -- Contrato digital (se ainda não houver um ativo para esta reserva)
  select c.id into v_contract_id from public.contracts c
    where c.booking_id = p_booking_id and c.status <> 'CANCELLED'
    limit 1;
  if v_contract_id is null then
    select p.name, coalesce(nullif(h.cpf_cnpj, ''), p.cpf)
      into v_host_name, v_host_doc
      from public.profiles p
      left join public.host_profiles h on h.user_id = p.id
      where p.id = v_space.host_id;
    v_seq := lpad(((select count(*) from public.contracts) + 1)::text, 4, '0');
    insert into public.contracts
        (booking_id, contract_number, status, cancellation_policy,
         signed_by_host_at, host_name, host_doc, client_name, client_doc)
      values
        (p_booking_id,
         'ESP-' || extract(year from now())::int || '-' || v_seq,
         'PENDING_SIGNATURE',
         coalesce((select ct.cancellation_policy from public.contract_templates ct
                     where ct.host_id = v_space.host_id
                     order by ct.created_at limit 1), 'MODERATE'),
         now(), v_host_name, v_host_doc, v_booking.client_name, v_booking.client_cpf)
      returning id into v_contract_id;
  end if;

  -- Transação PENDING ("a receber") com a taxa de serviço da plataforma
  if not exists (select 1 from public.transactions t
                   where t.booking_id = p_booking_id
                     and t.type = 'PAYMENT' and t.status <> 'CANCELLED') then
    -- ÚNICA mudança em relação à 0023: base = subtotal (booking_fee_base) e taxa
    -- vinda de platform_fee_rate(), que falha em vez de cair para 5%.
    v_rate := public.platform_fee_rate();
    v_base := public.booking_fee_base(p_booking_id);
    v_fee := round(v_base * v_rate);
    insert into public.transactions
        (booking_id, host_id, type, description, amount, platform_fee, net_amount, status)
      values
        (p_booking_id, v_space.host_id, 'PAYMENT',
         'Link de pagamento — ' || v_space.name ||
           coalesce(' (' || v_booking.client_name || ')', ''),
         v_booking.total_price, v_fee, v_booking.total_price - v_fee, 'PENDING');
  end if;

  return query select v_token, v_contract_id;
end; $$;
revoke all on function public.generate_payment_link(uuid) from public;
grant execute on function public.generate_payment_link(uuid) to authenticated;

-- ----------------------------------------------------------------------------
-- Rede de segurança: garante que a linha de configuração exista com 12%.
-- ----------------------------------------------------------------------------
insert into public.site_settings (id, service_fee_rate)
     values (1, 0.120)
on conflict (id) do update
        set service_fee_rate = coalesce(public.site_settings.service_fee_rate, 0.120);
