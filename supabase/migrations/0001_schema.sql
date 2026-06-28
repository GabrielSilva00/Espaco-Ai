-- EspaçoAI — Schema (Fase 2 / Supabase)
-- Enums modelados como text + CHECK para casar 1:1 com as unions do frontend
-- (valores em UPPERCASE idênticos aos tipos em client/src/types/index.ts).

-- ============================================================================
-- profiles  (1:1 com auth.users)
-- ============================================================================
create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  name        text        not null,
  email       text        not null,
  cpf         text        not null default '',
  phone       text        not null default '',
  avatar      text,
  city        text        not null default '',
  state       text        not null default '',
  role        text        not null default 'CLIENT' check (role in ('CLIENT', 'HOST', 'BOTH')),
  is_verified boolean     not null default false,
  created_at  timestamptz not null default now()
);

-- ============================================================================
-- host_profiles
-- ============================================================================
create table public.host_profiles (
  id                   uuid primary key default gen_random_uuid(),
  user_id              uuid not null unique references public.profiles (id) on delete cascade,
  cpf_cnpj             text not null default '',
  bank_info            jsonb not null default '{}'::jsonb,
  mp_collector_id      text,                       -- Mercado Pago (split marketplace)
  mp_email             text,
  bio                  text not null default '',
  response_rate        int  not null default 100,
  response_time        text not null default 'em até 1 hora',
  is_super_host        boolean not null default false,
  member_since         text not null default '',
  event_count          int  not null default 0,
  contract_template_id uuid,
  created_at           timestamptz not null default now()
);

-- ============================================================================
-- spaces
-- ============================================================================
create table public.spaces (
  id                uuid primary key default gen_random_uuid(),
  host_id           uuid not null references public.profiles (id) on delete cascade,
  name              text not null,
  description       text not null default '',
  address           text not null default '',
  city              text not null default '',
  state             text not null default '',
  lat               double precision not null default 0,
  lng               double precision not null default 0,
  capacity_standing int  not null default 0,
  capacity_seated   int  not null default 0,
  parking_spots     int  not null default 0,
  cleaning_fee      numeric not null default 0,
  deposit_amount    numeric not null default 0,
  status            text not null default 'DRAFT' check (status in ('ACTIVE', 'PAUSED', 'DRAFT')),
  rating            numeric not null default 0,
  review_count      int  not null default 0,
  infra             text[] not null default '{}',  -- InfraType[]
  event_types       text[] not null default '{}',  -- EventType[]
  created_at        timestamptz not null default now()
);
create index spaces_host_id_idx on public.spaces (host_id);
create index spaces_status_idx on public.spaces (status);

-- Tabelas-filhas (arrays de objetos do domínio)
create table public.space_photos (
  id        uuid primary key default gen_random_uuid(),
  space_id  uuid not null references public.spaces (id) on delete cascade,
  url       text not null,
  "order"   int  not null default 0,
  is_cover  boolean not null default false
);
create index space_photos_space_id_idx on public.space_photos (space_id);

create table public.space_pricing (
  id                 uuid primary key default gen_random_uuid(),
  space_id           uuid not null references public.spaces (id) on delete cascade,
  period             text not null check (period in ('MORNING', 'AFTERNOON', 'EVENING', 'FULL_DAY', 'HOURLY')),
  price              numeric not null default 0,
  weekend_multiplier numeric not null default 1.2,
  unique (space_id, period)
);

create table public.space_rules (
  id          uuid primary key default gen_random_uuid(),
  space_id    uuid not null references public.spaces (id) on delete cascade,
  description text not null,
  is_allowed  boolean not null default true
);

create table public.space_addons (
  id           uuid primary key default gen_random_uuid(),
  space_id     uuid not null references public.spaces (id) on delete cascade,
  name         text not null,
  pricing_type text not null check (pricing_type in ('PER_UNIT', 'PER_GUEST', 'FLAT')),
  price        numeric not null default 0,
  is_mandatory boolean not null default false,
  stock        int
);

-- ============================================================================
-- contract_templates
-- ============================================================================
create table public.contract_templates (
  id                   uuid primary key default gen_random_uuid(),
  host_id              uuid not null references public.profiles (id) on delete cascade,
  cancellation_policy  text not null default 'MODERATE' check (cancellation_policy in ('FLEXIBLE', 'MODERATE', 'STRICT')),
  deposit_amount       numeric not null default 0,
  deposit_release_days int not null default 2,
  check_in_time        text not null default '14:00',
  check_out_time       text not null default '02:00',
  tolerance_minutes    int not null default 30,
  damage_clause        text not null default '',
  additional_clauses   text not null default ''
);

-- ============================================================================
-- bookings
-- ============================================================================
create table public.bookings (
  id           uuid primary key default gen_random_uuid(),
  space_id     uuid not null references public.spaces (id) on delete restrict,
  client_id    uuid not null references public.profiles (id) on delete restrict,
  event_type   text not null,
  date         date not null,
  period       text not null,
  guests_count int  not null default 0,
  status       text not null default 'PENDING' check (status in ('PENDING', 'CONFIRMED', 'COMPLETED', 'CANCELLED')),
  breakdown    jsonb not null default '{}'::jsonb,
  total_price  numeric not null default 0,
  created_at   timestamptz not null default now()
);
create index bookings_space_id_idx on public.bookings (space_id);
create index bookings_client_id_idx on public.bookings (client_id);

create table public.booking_addons (
  id         uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings (id) on delete cascade,
  addon_id   uuid not null,
  name       text not null,
  quantity   int  not null default 1,
  price      numeric not null default 0
);

-- ============================================================================
-- contracts
-- ============================================================================
create table public.contracts (
  id                  uuid primary key default gen_random_uuid(),
  booking_id          uuid not null references public.bookings (id) on delete cascade,
  contract_number     text not null,
  status              text not null default 'PENDING_SIGNATURE' check (status in ('DRAFT', 'PENDING_SIGNATURE', 'SIGNED')),
  cancellation_policy text not null default 'MODERATE',
  signed_by_client_at timestamptz,
  signed_by_host_at   timestamptz,
  signature_hash      text,
  created_at          timestamptz not null default now()
);
create index contracts_booking_id_idx on public.contracts (booking_id);

-- ============================================================================
-- reviews
-- ============================================================================
create table public.reviews (
  id            uuid primary key default gen_random_uuid(),
  booking_id    uuid,
  space_id      uuid not null references public.spaces (id) on delete cascade,
  user_id       uuid not null references public.profiles (id) on delete cascade,
  author_name   text not null,
  author_avatar text,
  rating        int  not null check (rating between 1 and 5),
  comment       text not null default '',
  created_at    timestamptz not null default now()
);
create index reviews_space_id_idx on public.reviews (space_id);

-- ============================================================================
-- conversations / messages
-- ============================================================================
create table public.conversations (
  id                   uuid primary key default gen_random_uuid(),
  participant_ids      uuid[] not null,
  space_id             uuid references public.spaces (id) on delete set null,
  last_message_at      timestamptz not null default now(),
  last_message_preview text not null default ''
);
create index conversations_participants_idx on public.conversations using gin (participant_ids);

create table public.messages (
  id              uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  sender_id       uuid not null references public.profiles (id) on delete cascade,
  content         text not null,
  read_at         timestamptz,
  created_at      timestamptz not null default now()
);
create index messages_conversation_id_idx on public.messages (conversation_id);

-- ============================================================================
-- transactions
-- ============================================================================
create table public.transactions (
  id           uuid primary key default gen_random_uuid(),
  booking_id   uuid references public.bookings (id) on delete set null,
  host_id      uuid not null references public.profiles (id) on delete cascade,
  type         text not null check (type in ('PAYMENT', 'PAYOUT', 'REFUND')),
  description  text not null default '',
  amount       numeric not null default 0,
  platform_fee numeric not null default 0,
  net_amount   numeric not null default 0,
  status       text not null default 'PENDING' check (status in ('PENDING', 'COMPLETED', 'FAILED')),
  created_at   timestamptz not null default now()
);
create index transactions_host_id_idx on public.transactions (host_id);

-- ============================================================================
-- blocked_dates
-- ============================================================================
create table public.blocked_dates (
  id       uuid primary key default gen_random_uuid(),
  space_id uuid not null references public.spaces (id) on delete cascade,
  date     date not null,
  unique (space_id, date)
);
