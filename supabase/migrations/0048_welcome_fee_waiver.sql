-- GFespaço — Boas-vindas ao anfitrião: as primeiras reservas sem taxa de serviço.
--
-- Regra (configurável em site_settings, padrão: 5 reservas em até 12 meses):
--   • Vale para TODO anfitrião. O prazo conta a partir do primeiro anúncio dele.
--   • Conta só reserva que gera cobrança pela plataforma:
--       - online: paga (CONFIRMED/COMPLETED) ou aguardando pagamento há < 48 h;
--       - aluguel manual: com link de pagamento ativo ou já pago pelo link.
--     Reserva cancelada/reembolsada, link cancelado ou checkout abandonado
--     devolvem a vaga.
--   • A decisão é tomada quando a cobrança nasce (INSERT da reserva online ou
--     geração do link) e fica gravada em bookings.fee_waived. A partir daí
--     breakdown.serviceFee = 0 e o split do Mercado Pago não retém comissão.
--
-- Idempotente.

alter table public.site_settings
  add column if not exists welcome_free_bookings int not null default 5,
  add column if not exists welcome_months int not null default 12;

do $$ begin
  alter table public.site_settings
    add constraint site_settings_welcome_chk
    check (welcome_free_bookings >= 0 and welcome_months >= 1);
exception when duplicate_object then null; end $$;

alter table public.bookings
  add column if not exists fee_waived boolean not null default false;

comment on column public.bookings.fee_waived is
  'Reserva de boas-vindas: sem taxa de serviço (ver host_welcome_status).';

-- ============================================================================
-- Situação da oferta de um anfitrião (uso interno, sem checagem de permissão)
-- ============================================================================
create or replace function public._host_welcome_status(p_host uuid)
returns table (quota int, used int, remaining int, valid_until timestamptz)
language plpgsql stable security definer set search_path = public as $$
declare
  v_quota int; v_months int; v_start timestamptz; v_until timestamptz; v_used int;
begin
  select s.welcome_free_bookings, s.welcome_months into v_quota, v_months
    from site_settings s where s.id = 1;
  v_quota := coalesce(v_quota, 0);
  v_months := coalesce(v_months, 12);

  -- O prazo começa no primeiro anúncio (sem anúncio ainda: a partir de agora)
  select min(sp.created_at) into v_start from spaces sp where sp.host_id = p_host;
  v_until := coalesce(v_start, now()) + make_interval(months => v_months);

  select count(*) into v_used
    from bookings b join spaces sp on sp.id = b.space_id
   where sp.host_id = p_host
     and b.fee_waived
     and b.status <> 'CANCELLED'
     and case
           when coalesce(b.is_manual, false)
             then coalesce(b.is_paid, false) or b.payment_link_token is not null
           else b.status in ('CONFIRMED', 'COMPLETED')
                or b.created_at > now() - interval '48 hours'
         end;

  return query select
    v_quota,
    v_used::int,
    case when now() > v_until then 0 else greatest(v_quota - v_used::int, 0) end,
    v_until;
end; $$;

revoke all on function public._host_welcome_status(uuid) from public, anon, authenticated;

-- Versão pública: o próprio anfitrião (ou admin) consulta a sua situação.
create or replace function public.host_welcome_status(p_host uuid)
returns table (quota int, used int, remaining int, valid_until timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if p_host is distinct from auth.uid() and not public.is_admin() and not public.is_service_role() then
    raise exception 'Sem permissão';
  end if;
  return query select * from public._host_welcome_status(p_host);
end; $$;

revoke all on function public.host_welcome_status(uuid) from public;
grant execute on function public.host_welcome_status(uuid) to authenticated, service_role;

-- ============================================================================
-- fee_waived só é alterado pelo banco (decisão) ou pela service role
-- ============================================================================
create or replace function public.guard_fee_waived()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.is_service_role() or current_setting('app.trusted_fee_write', true) = 'on' then
    return NEW;
  end if;
  NEW.fee_waived := OLD.fee_waived;
  return NEW;
end; $$;

drop trigger if exists trg_guard_fee_waived on public.bookings;
create trigger trg_guard_fee_waived before update on public.bookings
  for each row execute function public.guard_fee_waived();

-- ============================================================================
-- Preço da reserva online: decide a isenção no INSERT (corpo da 0043 + bloco final)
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
  v_host uuid; v_remaining int;
begin
  -- Ninguém escolhe a própria isenção no INSERT: quem decide é este trigger
  -- (online) ou generate_payment_link (aluguel manual).
  NEW.fee_waived := false;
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

  select cleaning_fee, host_id into v_cleaning, v_host from spaces where id = NEW.space_id;
  v_rate := public.platform_fee_rate();
  v_subtotal := v_base + v_weekend + v_prev_evening + coalesce(v_cleaning, 0) + v_addons;
  v_fee := round(v_subtotal * v_rate);

  -- Boas-vindas: trava por anfitrião para duas reservas simultâneas não usarem
  -- a mesma última vaga.
  if v_fee > 0 then
    perform pg_advisory_xact_lock(hashtext('welcome:' || v_host::text));
    select ws.remaining into v_remaining from public._host_welcome_status(v_host) ws;
    if coalesce(v_remaining, 0) > 0 then
      NEW.fee_waived := true;
      v_fee := 0;
    end if;
  end if;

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
-- Link de pagamento: decide a isenção quando a cobrança nasce (corpo da 0043)
-- ============================================================================
create or replace function public.generate_payment_link(p_booking_id uuid)
returns table (token text, contract_id uuid)
language plpgsql security definer set search_path = public as $$
declare
  v_booking public.bookings%rowtype;
  v_space public.spaces%rowtype;
  v_token text; v_contract_id uuid;
  v_host_name text; v_host_doc text;
  v_rate numeric; v_fee numeric; v_seq text; v_base numeric;
  v_remaining int; v_waive boolean;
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
    v_rate := public.platform_fee_rate();
    v_base := public.booking_fee_base(p_booking_id);
    v_fee := round(v_base * v_rate);

    -- Boas-vindas: reavalia a cada cobrança nova (um link cancelado devolveu a vaga).
    perform pg_advisory_xact_lock(hashtext('welcome:' || v_space.host_id::text));
    perform set_config('app.trusted_fee_write', 'on', true);
    update public.bookings set fee_waived = false where id = p_booking_id;
    select ws.remaining into v_remaining from public._host_welcome_status(v_space.host_id) ws;
    v_waive := v_fee > 0 and coalesce(v_remaining, 0) > 0;
    update public.bookings set fee_waived = v_waive where id = p_booking_id;
    perform set_config('app.trusted_fee_write', 'off', true);
    if v_waive then v_fee := 0; end if;

    insert into public.transactions
        (booking_id, host_id, type, description, amount, platform_fee, net_amount, status)
      values
        (p_booking_id, v_space.host_id, 'PAYMENT',
         'Link de pagamento — ' || v_space.name ||
           coalesce(' (' || v_booking.client_name || ')', '') ||
           case when v_waive then ' · sem taxa (boas-vindas)' else '' end,
         v_booking.total_price, v_fee, v_booking.total_price - v_fee, 'PENDING');
  end if;

  return query select v_token, v_contract_id;
end; $$;
revoke all on function public.generate_payment_link(uuid) from public;
grant execute on function public.generate_payment_link(uuid) to authenticated;
