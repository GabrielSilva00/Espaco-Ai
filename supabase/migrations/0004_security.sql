-- EspaçoAI — Endurecimento de segurança / LGPD (Fase 6)
-- Corrige vazamento de dados pessoais e adulteração de preço.

-- ============================================================================
-- 1) profiles: NÃO expor dados pessoais (CPF/telefone/e-mail) publicamente.
--    Cada usuário lê apenas o próprio registro completo; nomes/avatares para
--    exibição pública vão por uma VIEW com colunas seguras.
-- ============================================================================
drop policy if exists "profiles_select" on public.profiles;
create policy "profiles_select_own" on public.profiles for select using (id = auth.uid());

create or replace view public.public_profiles
  with (security_invoker = false) as
  select id, name, avatar, city, state from public.profiles;
grant select on public.public_profiles to anon, authenticated;

-- ============================================================================
-- 2) host_profiles: esconder cpf_cnpj, bank_info e mp_email. Dono lê o seu;
--    exibição pública (bio/estatísticas) via VIEW segura.
-- ============================================================================
drop policy if exists "host_select" on public.host_profiles;
create policy "host_select_own" on public.host_profiles for select using (user_id = auth.uid());

create or replace view public.public_host_profiles
  with (security_invoker = false) as
  select user_id, bio, response_rate, response_time, is_super_host,
         member_since, event_count, mp_collector_id
  from public.host_profiles;
grant select on public.public_host_profiles to anon, authenticated;

-- ============================================================================
-- 3) Integridade de preço: recalcula total_price/breakdown no servidor,
--    ignorando qualquer valor enviado pelo cliente (anti-adulteração).
-- ============================================================================
create or replace function public.compute_booking_total()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_price numeric; v_mult numeric; v_cleaning numeric;
  v_weekend numeric := 0; v_subtotal numeric; v_fee numeric; v_dow int;
begin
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

drop trigger if exists trg_booking_total on public.bookings;
create trigger trg_booking_total before insert on public.bookings
  for each row execute function public.compute_booking_total();

-- ============================================================================
-- 4) Contratos: snapshot das partes (nome/documento) preenchido por trigger
--    com privilégio elevado, para o documento não depender de leitura pública
--    de host_profiles/profiles.
-- ============================================================================
alter table public.contracts add column if not exists host_name   text;
alter table public.contracts add column if not exists host_doc    text;
alter table public.contracts add column if not exists client_name text;
alter table public.contracts add column if not exists client_doc  text;

create or replace function public.fill_contract_parties()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_space_id uuid; v_client_id uuid; v_host_id uuid;
begin
  select space_id, client_id into v_space_id, v_client_id from bookings where id = NEW.booking_id;
  select host_id into v_host_id from spaces where id = v_space_id;
  select name, cpf into NEW.client_name, NEW.client_doc from profiles where id = v_client_id;
  select p.name, hp.cpf_cnpj into NEW.host_name, NEW.host_doc
    from profiles p left join host_profiles hp on hp.user_id = p.id
    where p.id = v_host_id;
  return NEW;
end; $$;

drop trigger if exists trg_contract_parties on public.contracts;
create trigger trg_contract_parties before insert on public.contracts
  for each row execute function public.fill_contract_parties();

-- Backfill dos contratos já existentes (o trigger só age em novos inserts)
update public.contracts c set
  client_name = p.name, client_doc = p.cpf
  from public.bookings b join public.profiles p on p.id = b.client_id
  where c.booking_id = b.id and c.client_name is null;
update public.contracts c set
  host_name = p.name, host_doc = hp.cpf_cnpj
  from public.bookings b
    join public.spaces s on s.id = b.space_id
    join public.profiles p on p.id = s.host_id
    left join public.host_profiles hp on hp.user_id = s.host_id
  where c.booking_id = b.id and c.host_name is null;

-- ============================================================================
-- 6) Storage: cada usuário só grava/edita/apaga na PRÓPRIA pasta (prefixo = uid).
--    Leitura segue pública (fotos exibidas no site).
-- ============================================================================
drop policy if exists "space_photos_auth_insert" on storage.objects;
drop policy if exists "space_photos_auth_update" on storage.objects;
drop policy if exists "space_photos_auth_delete" on storage.objects;

create policy "space_photos_insert_own" on storage.objects for insert to authenticated
  with check (bucket_id = 'space-photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "space_photos_update_own" on storage.objects for update to authenticated
  using (bucket_id = 'space-photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "space_photos_delete_own" on storage.objects for delete to authenticated
  using (bucket_id = 'space-photos' and (storage.foldername(name))[1] = auth.uid()::text);

-- ============================================================================
-- 5) Reviews: só quem teve reserva confirmada/concluída no espaço pode avaliar.
-- ============================================================================
drop policy if exists "reviews_insert_self" on public.reviews;
create policy "reviews_insert_valid" on public.reviews for insert with check (
  user_id = auth.uid()
  and exists (
    select 1 from public.bookings b
    where b.client_id = auth.uid()
      and b.space_id = reviews.space_id
      and b.status in ('CONFIRMED', 'COMPLETED')
  )
);
