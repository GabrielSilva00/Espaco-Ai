-- EspaçoAI — RLS, Storage e Realtime (Fase 2 / Supabase)

-- ============================================================================
-- Funções auxiliares (security definer p/ evitar recursão de RLS)
-- ============================================================================
create or replace function public.owns_space(p_space_id uuid)
returns boolean language sql security definer stable
set search_path = public as $$
  select exists (select 1 from public.spaces s where s.id = p_space_id and s.host_id = auth.uid());
$$;

create or replace function public.in_conversation(p_conv_id uuid)
returns boolean language sql security definer stable
set search_path = public as $$
  select exists (
    select 1 from public.conversations c
    where c.id = p_conv_id and auth.uid() = any (c.participant_ids)
  );
$$;

create or replace function public.owns_booking(p_booking_id uuid)
returns boolean language sql security definer stable
set search_path = public as $$
  select exists (
    select 1 from public.bookings b
    where b.id = p_booking_id
      and (b.client_id = auth.uid() or public.owns_space(b.space_id))
  );
$$;

-- ============================================================================
-- Habilita RLS
-- ============================================================================
alter table public.profiles            enable row level security;
alter table public.host_profiles       enable row level security;
alter table public.spaces              enable row level security;
alter table public.space_photos        enable row level security;
alter table public.space_pricing       enable row level security;
alter table public.space_rules         enable row level security;
alter table public.space_addons        enable row level security;
alter table public.contract_templates  enable row level security;
alter table public.bookings            enable row level security;
alter table public.booking_addons      enable row level security;
alter table public.contracts           enable row level security;
alter table public.reviews             enable row level security;
alter table public.conversations       enable row level security;
alter table public.messages            enable row level security;
alter table public.transactions        enable row level security;
alter table public.blocked_dates       enable row level security;

-- ============================================================================
-- profiles
-- Obs.: para produção, exponha apenas colunas públicas (nome/avatar) via VIEW;
-- aqui a leitura é liberada para simplificar o demo.
-- ============================================================================
create policy "profiles_select" on public.profiles for select using (true);
create policy "profiles_insert_self" on public.profiles for insert with check (id = auth.uid());
create policy "profiles_update_self" on public.profiles for update using (id = auth.uid());

-- host_profiles
create policy "host_select" on public.host_profiles for select using (true);
create policy "host_write_self" on public.host_profiles for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- contract_templates
create policy "ctpl_select" on public.contract_templates for select using (true);
create policy "ctpl_write_self" on public.contract_templates for all
  using (host_id = auth.uid()) with check (host_id = auth.uid());

-- spaces (público vê ATIVOS; dono vê tudo e gerencia)
create policy "spaces_select" on public.spaces for select
  using (status = 'ACTIVE' or host_id = auth.uid());
create policy "spaces_write_owner" on public.spaces for all
  using (host_id = auth.uid()) with check (host_id = auth.uid());

-- tabelas-filhas de space: leitura pública, escrita do dono do space
create policy "sphotos_select" on public.space_photos for select using (true);
create policy "sphotos_write"  on public.space_photos for all
  using (public.owns_space(space_id)) with check (public.owns_space(space_id));

create policy "sprice_select" on public.space_pricing for select using (true);
create policy "sprice_write"  on public.space_pricing for all
  using (public.owns_space(space_id)) with check (public.owns_space(space_id));

create policy "srules_select" on public.space_rules for select using (true);
create policy "srules_write"  on public.space_rules for all
  using (public.owns_space(space_id)) with check (public.owns_space(space_id));

create policy "saddons_select" on public.space_addons for select using (true);
create policy "saddons_write"  on public.space_addons for all
  using (public.owns_space(space_id)) with check (public.owns_space(space_id));

create policy "blocked_select" on public.blocked_dates for select using (true);
create policy "blocked_write"  on public.blocked_dates for all
  using (public.owns_space(space_id)) with check (public.owns_space(space_id));

-- bookings (cliente ou dono do espaço)
create policy "bookings_select" on public.bookings for select
  using (client_id = auth.uid() or public.owns_space(space_id));
create policy "bookings_insert" on public.bookings for insert
  with check (client_id = auth.uid());
create policy "bookings_update" on public.bookings for update
  using (client_id = auth.uid() or public.owns_space(space_id));

create policy "baddons_select" on public.booking_addons for select
  using (public.owns_booking(booking_id));
create policy "baddons_write" on public.booking_addons for all
  using (public.owns_booking(booking_id)) with check (public.owns_booking(booking_id));

-- contracts (partes da reserva)
create policy "contracts_select" on public.contracts for select
  using (public.owns_booking(booking_id));
create policy "contracts_insert" on public.contracts for insert
  with check (public.owns_booking(booking_id));
create policy "contracts_update" on public.contracts for update
  using (public.owns_booking(booking_id));

-- reviews (leitura pública, escrita do autor)
create policy "reviews_select" on public.reviews for select using (true);
create policy "reviews_insert_self" on public.reviews for insert with check (user_id = auth.uid());

-- conversations / messages (apenas participantes)
create policy "conv_select" on public.conversations for select
  using (auth.uid() = any (participant_ids));
create policy "conv_insert" on public.conversations for insert
  with check (auth.uid() = any (participant_ids));
create policy "conv_update" on public.conversations for update
  using (auth.uid() = any (participant_ids));

create policy "msg_select" on public.messages for select
  using (public.in_conversation(conversation_id));
create policy "msg_insert" on public.messages for insert
  with check (sender_id = auth.uid() and public.in_conversation(conversation_id));

-- transactions (apenas o anfitrião dono)
create policy "tx_select" on public.transactions for select using (host_id = auth.uid());
create policy "tx_insert" on public.transactions for insert with check (host_id = auth.uid());

-- ============================================================================
-- Storage: bucket de fotos dos espaços
-- ============================================================================
insert into storage.buckets (id, name, public)
values ('space-photos', 'space-photos', true)
on conflict (id) do nothing;

create policy "space_photos_public_read" on storage.objects for select
  using (bucket_id = 'space-photos');
create policy "space_photos_auth_insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'space-photos');
create policy "space_photos_auth_update" on storage.objects for update to authenticated
  using (bucket_id = 'space-photos');
create policy "space_photos_auth_delete" on storage.objects for delete to authenticated
  using (bucket_id = 'space-photos');

-- ============================================================================
-- Realtime: chat em tempo real
-- ============================================================================
alter publication supabase_realtime add table public.messages;
alter publication supabase_realtime add table public.conversations;
