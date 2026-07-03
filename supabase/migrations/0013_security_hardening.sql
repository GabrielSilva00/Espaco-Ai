-- EspaçoAI — Endurecimento de segurança (Fase 13)
-- Fecha falhas de controle de acesso e integridade encontradas na auditoria:
--   V1  Escalonamento de privilégio: usuário se auto-promovia a ADMIN via UPDATE
--       em profiles (policy sem WITH CHECK).
--   V2  Adulteração de reserva: cliente alterava total_price/status/is_paid via
--       UPDATE (policy sem WITH CHECK; trigger de preço só rodava no INSERT).
--   V5  Assinatura de contrato forjável: uma parte assinava pela outra.
--   V8  Anfitrião inseria transações falsas para si.
--   V10 Taxa de serviço divergente: unifica a fonte em site_settings.
--
-- Todos os triggers rodam MESMO para a service_role (as Edge Functions),
-- então detectamos a service_role pelo claim do JWT para NÃO travar o webhook.
-- Idempotente: pode ser reaplicada com segurança.

-- ============================================================================
-- Helper: a requisição atual usa a service_role? (Edge Functions confiáveis)
-- ============================================================================
create or replace function public.is_service_role()
returns boolean language sql stable as $$
  select coalesce(
    nullif(current_setting('request.jwt.claim.role', true), ''),
    (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role'),
    ''
  ) = 'service_role';
$$;

-- ============================================================================
-- V1 — profiles: impedir auto-promoção de papel / auto-verificação.
--   A policy de UPDATE ganha WITH CHECK e um trigger congela role/is_verified
--   para quem não é admin nem service_role. (Um usuário comum segue editando
--   nome, e-mail, telefone, cidade, avatar, etc.)
-- ============================================================================
drop policy if exists "profiles_update_self" on public.profiles;
create policy "profiles_update_self" on public.profiles for update
  using (id = auth.uid()) with check (id = auth.uid());

create or replace function public.guard_profile_update()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.is_service_role() or public.is_admin() then
    return NEW;
  end if;
  NEW.role        := OLD.role;         -- ninguém se auto-promove (ex.: ADMIN)
  NEW.is_verified := OLD.is_verified;  -- nem forja o selo de verificado
  return NEW;
end; $$;

drop trigger if exists trg_guard_profile on public.profiles;
create trigger trg_guard_profile before update on public.profiles
  for each row execute function public.guard_profile_update();

-- ============================================================================
-- V2 — bookings: congelar preço e travar confirmação/pagamento no UPDATE.
--   O total já é calculado no INSERT (compute_booking_total). Em qualquer
--   UPDATE de reserva NÃO manual feito por usuário comum:
--     * total_price/breakdown/client_id/space_id voltam ao valor original;
--     * status só pode ir para CANCELLED (a confirmação é exclusiva do webhook);
--     * is_paid não pode ser marcado pelo cliente.
--   Reservas manuais (do próprio anfitrião) e a service_role passam livres.
-- ============================================================================
-- (a policy antiga "bookings_update" só tinha USING; recriamos com WITH CHECK)
drop policy if exists "bookings_update" on public.bookings;
drop policy if exists "bookings_update_check" on public.bookings;
create policy "bookings_update_check" on public.bookings for update
  using (client_id = auth.uid() or public.owns_space(space_id))
  with check (client_id = auth.uid() or public.owns_space(space_id));

create or replace function public.guard_booking_update()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.is_service_role() or coalesce(OLD.is_manual, false) then
    return NEW;  -- webhook e reservas manuais (dono do espaço) têm liberdade
  end if;
  -- Integridade financeira e de identidade: valores autoritativos do INSERT
  NEW.total_price := OLD.total_price;
  NEW.breakdown   := OLD.breakdown;
  NEW.client_id   := OLD.client_id;
  NEW.space_id    := OLD.space_id;
  NEW.is_paid     := OLD.is_paid;      -- só o webhook/service_role marca pago
  -- Cliente só pode cancelar; confirmar/concluir é exclusivo do pagamento
  if NEW.status is distinct from OLD.status and NEW.status <> 'CANCELLED' then
    NEW.status := OLD.status;
  end if;
  return NEW;
end; $$;

drop trigger if exists trg_guard_booking on public.bookings;
create trigger trg_guard_booking before update on public.bookings
  for each row execute function public.guard_booking_update();

-- ============================================================================
-- V5 — contracts: cada parte só assina o SEU lado.
--   O contrato nasce com signed_by_host_at preenchido (o anfitrião aceita os
--   termos ao publicar). No UPDATE, o cliente só pode preencher a assinatura do
--   cliente e o anfitrião a do anfitrião; status='SIGNED' apenas quando ambos
--   assinaram. Tentativas de forjar o carimbo alheio são revertidas.
-- ============================================================================
create or replace function public.guard_contract_update()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_client_id uuid; v_host_id uuid;
begin
  if public.is_service_role() then
    return NEW;
  end if;
  select b.client_id, s.host_id into v_client_id, v_host_id
    from public.bookings b join public.spaces s on s.id = b.space_id
    where b.id = OLD.booking_id;

  if auth.uid() = v_client_id then
    NEW.signed_by_host_at := OLD.signed_by_host_at;      -- não assina pelo anfitrião
  elsif auth.uid() = v_host_id then
    NEW.signed_by_client_at := OLD.signed_by_client_at;  -- não assina pelo cliente
  else
    -- terceiro: não altera nenhuma assinatura
    NEW.signed_by_client_at := OLD.signed_by_client_at;
    NEW.signed_by_host_at   := OLD.signed_by_host_at;
  end if;

  -- status SIGNED só é válido com as DUAS assinaturas presentes
  if NEW.status = 'SIGNED'
     and (NEW.signed_by_client_at is null or NEW.signed_by_host_at is null) then
    NEW.status := OLD.status;
  end if;
  return NEW;
end; $$;

drop trigger if exists trg_guard_contract on public.contracts;
create trigger trg_guard_contract before update on public.contracts
  for each row execute function public.guard_contract_update();

-- ============================================================================
-- V8 — transactions: apenas a service_role (webhook) registra transações.
--   Remove a possibilidade de o anfitrião inserir lançamentos falsos.
-- ============================================================================
drop policy if exists "tx_insert" on public.transactions;
-- (sem policy de INSERT → só a service_role, que bypassa RLS, escreve)

-- ============================================================================
-- V10 — taxa de serviço a partir de uma fonte única (site_settings).
--   O trigger de preço passa a ler site_settings.service_fee_rate em vez de
--   fixar 5%. Mantém o comportamento de reservas manuais (não recalcula).
-- ============================================================================
create or replace function public.compute_booking_total()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_price numeric; v_mult numeric; v_cleaning numeric;
  v_weekend numeric := 0; v_subtotal numeric; v_fee numeric; v_dow int;
  v_rate numeric;
begin
  if NEW.is_manual then return NEW; end if;      -- reserva manual: mantém total/breakdown digitados
  select price, weekend_multiplier into v_price, v_mult
    from space_pricing where space_id = NEW.space_id and period = NEW.period;
  if v_price is null then
    raise exception 'Período inválido para este espaço';
  end if;
  select cleaning_fee into v_cleaning from spaces where id = NEW.space_id;
  select coalesce(service_fee_rate, 0.05) into v_rate from site_settings where id = 1;
  v_rate := coalesce(v_rate, 0.05);
  v_dow := extract(dow from NEW.date);          -- 0=domingo, 6=sábado
  if v_dow = 0 or v_dow = 6 then
    v_weekend := round(v_price * (coalesce(v_mult, 1.2) - 1));
  end if;
  v_subtotal := v_price + v_weekend + coalesce(v_cleaning, 0);
  v_fee := round(v_subtotal * v_rate);          -- comissão da plataforma (fonte única)
  NEW.total_price := v_subtotal + v_fee;
  NEW.breakdown := jsonb_build_object(
    'base', v_price, 'weekendAdjustment', v_weekend,
    'cleaningFee', coalesce(v_cleaning, 0), 'addonsTotal', 0,
    'serviceFee', v_fee, 'total', NEW.total_price
  );
  return NEW;
end; $$;

-- ============================================================================
-- V7 — leitura pública do link de pagamento por RPC com campos mínimos.
--   A página /pagar/:token é pública, mas a tabela bookings está sob RLS (sem
--   policy pública). Esta função security definer devolve SÓ o necessário para
--   a tela de pagamento — nunca CPF/telefone/e-mail do cliente offline.
-- ============================================================================
-- Devolve o primeiro nome do destinatário (que já o conhece), mas NUNCA
-- cpf/telefone/e-mail — caso o link vaze, não expõe dados de contato.
create or replace function public.get_booking_by_payment_token(p_token text)
returns table (
  id uuid, space_id uuid, event_type text,
  date date, end_date date, period text, guests_count int,
  total_price numeric, breakdown jsonb, is_paid boolean,
  manual_payment_type text, status text, client_name text
)
language sql stable security definer set search_path = public as $$
  select b.id, b.space_id, b.event_type,
         b.date, b.end_date, b.period, b.guests_count,
         b.total_price, b.breakdown, b.is_paid,
         b.manual_payment_type, b.status, b.client_name
  from public.bookings b
  where b.payment_link_token = p_token
  limit 1;
$$;
revoke all on function public.get_booking_by_payment_token(text) from public;
grant execute on function public.get_booking_by_payment_token(text) to anon, authenticated;

-- Marca um link de pagamento como pago (fluxo público /pagar/:token).
-- Só afeta reservas manuais com token; não expõe dados pessoais.
create or replace function public.pay_booking_by_token(p_token text)
returns boolean language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  update public.bookings
    set is_paid = true, manual_payment_type = 'PAYMENT_LINK'
    where payment_link_token = p_token and is_manual = true
    returning id into v_id;
  return v_id is not null;
end; $$;
revoke all on function public.pay_booking_by_token(text) from public;
grant execute on function public.pay_booking_by_token(text) to anon, authenticated;
