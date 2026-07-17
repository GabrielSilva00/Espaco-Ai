-- EspaçoAI — Ciclo de vida do link de pagamento (Fase 23)
--   * Gerar link = também gera o Contrato Digital + lança transação PENDING
--     ("a receber" no Financeiro), com a taxa de serviço da plataforma.
--   * Cancelar link = invalida o token, cancela a transação e o contrato.
--   * O clique do cliente NUNCA marca como pago: com Mercado Pago, só o
--     webhook confirma; sem gateway, o pagamento fica "processando" até o
--     anfitrião confirmar o recebimento (confirm_manual_payment).
--   * Remove pay_booking_by_token (permitia marcar como pago sem pagar).
-- transactions só aceitam INSERT via security definer/service_role (decisão da
-- migration 0013 preservada). Idempotente.

-- Status CANCELLED em transações e contratos
alter table public.transactions drop constraint if exists transactions_status_check;
alter table public.transactions add constraint transactions_status_check
  check (status in ('PENDING', 'COMPLETED', 'FAILED', 'CANCELLED'));

alter table public.contracts drop constraint if exists contracts_status_check;
alter table public.contracts add constraint contracts_status_check
  check (status in ('DRAFT', 'PENDING_SIGNATURE', 'SIGNED', 'CANCELLED'));

-- ============================================================================
-- Gera (ou reusa) o link de pagamento: token + contrato + transação PENDING
-- ============================================================================
create or replace function public.generate_payment_link(p_booking_id uuid)
returns table (token text, contract_id uuid)
language plpgsql security definer set search_path = public as $$
declare
  v_booking public.bookings%rowtype;
  v_space public.spaces%rowtype;
  v_token text; v_contract_id uuid;
  v_host_name text; v_host_doc text;
  v_rate numeric; v_fee numeric; v_seq text;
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
    select coalesce(service_fee_rate, 0.05) into v_rate from public.site_settings where id = 1;
    v_rate := coalesce(v_rate, 0.05);
    v_fee := round(v_booking.total_price * v_rate);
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

-- ============================================================================
-- Cancela o link: invalida token, transação PENDING → CANCELLED, contrato idem
-- ============================================================================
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
    where booking_id = p_booking_id and status <> 'SIGNED';
  return true;
end; $$;
revoke all on function public.cancel_payment_link(uuid) from public;
grant execute on function public.cancel_payment_link(uuid) to authenticated;

-- ============================================================================
-- Confirmação do anfitrião de que recebeu (fallback sem gateway)
-- ============================================================================
create or replace function public.confirm_manual_payment(p_booking_id uuid)
returns boolean language plpgsql security definer set search_path = public as $$
declare v_booking public.bookings%rowtype;
begin
  select * into v_booking from public.bookings where id = p_booking_id;
  if v_booking.id is null then return false; end if;
  if not exists (select 1 from public.spaces s
                   where s.id = v_booking.space_id and s.host_id = auth.uid()) then
    raise exception 'Sem permissão';
  end if;
  if not coalesce(v_booking.is_manual, false) then return false; end if;

  update public.bookings
    set is_paid = true,
        manual_payment_type = case when payment_link_token is not null
                                   then 'PAYMENT_LINK' else manual_payment_type end
    where id = p_booking_id;
  update public.transactions set status = 'COMPLETED'
    where booking_id = p_booking_id and status = 'PENDING';
  return true;
end; $$;
revoke all on function public.confirm_manual_payment(uuid) from public;
grant execute on function public.confirm_manual_payment(uuid) to authenticated;

-- ============================================================================
-- Cliente inicia o pagamento (fallback sem gateway): registra o método e o
-- estado "processando" — NÃO marca como pago.
-- ============================================================================
create or replace function public.start_payment_by_token(p_token text, p_method text)
returns boolean language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if p_method not in ('CARD', 'PIX') then
    raise exception 'Método de pagamento inválido';
  end if;
  update public.bookings
    set payment_method = p_method, manual_payment_type = 'PAYMENT_LINK'
    where payment_link_token = p_token
      and is_manual = true
      and coalesce(is_paid, false) = false
    returning id into v_id;
  return v_id is not null;
end; $$;
revoke all on function public.start_payment_by_token(text, text) from public;
grant execute on function public.start_payment_by_token(text, text) to anon, authenticated;

-- ============================================================================
-- Contrato digital + modelo para a página pública do link (CPF mascarado)
-- ============================================================================
create or replace function public.get_payment_link_contract(p_token text)
returns table (contract jsonb, template jsonb)
language sql stable security definer set search_path = public as $$
  select
    to_jsonb(c) || jsonb_build_object('client_doc',
      case when c.client_doc is null or c.client_doc = '' then null
           else '***.***.***-' || right(c.client_doc, 2) end),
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

-- A RPC antiga permitia a QUALQUER portador do token marcar a reserva como
-- paga sem pagamento real — removida (era a causa do "pago sem pagar").
drop function if exists public.pay_booking_by_token(text);
