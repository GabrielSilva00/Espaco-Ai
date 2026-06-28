-- EspaçoAI — Seed inicial (Fase 2 / Supabase)
-- Cria usuários de autenticação (senha: "senha123"), perfis, anfitrião e
-- espaços iniciais. Rode com `supabase db reset` (local) ou no SQL Editor
-- (que usa a service role). pgcrypto vive no schema `extensions` no Supabase.

-- ----------------------------------------------------------------------------
-- Usuários de autenticação
-- ----------------------------------------------------------------------------
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at, raw_app_meta_data, raw_user_meta_data)
values
  ('00000000-0000-0000-0000-000000000000', '11111111-1111-1111-1111-111111111111', 'authenticated', 'authenticated', 'maria.silva@email.com',  extensions.crypt('senha123', extensions.gen_salt('bf')), now(), now(), now(), '{"provider":"email","providers":["email"]}', '{}'),
  ('00000000-0000-0000-0000-000000000000', '33333333-3333-3333-3333-333333333333', 'authenticated', 'authenticated', 'roberto.lima@email.com', extensions.crypt('senha123', extensions.gen_salt('bf')), now(), now(), now(), '{"provider":"email","providers":["email"]}', '{}')
on conflict (id) do nothing;

insert into auth.identities (id, user_id, identity_data, provider, provider_id, last_sign_in_at, created_at, updated_at)
values
  (gen_random_uuid(), '11111111-1111-1111-1111-111111111111', '{"sub":"11111111-1111-1111-1111-111111111111","email":"maria.silva@email.com"}', 'email', '11111111-1111-1111-1111-111111111111', now(), now(), now()),
  (gen_random_uuid(), '33333333-3333-3333-3333-333333333333', '{"sub":"33333333-3333-3333-3333-333333333333","email":"roberto.lima@email.com"}', 'email', '33333333-3333-3333-3333-333333333333', now(), now(), now())
on conflict do nothing;

-- ----------------------------------------------------------------------------
-- Perfis
-- ----------------------------------------------------------------------------
insert into public.profiles (id, name, email, cpf, phone, city, state, role, is_verified)
values
  ('11111111-1111-1111-1111-111111111111', 'Maria Silva', 'maria.silva@email.com', '123.456.789-00', '(11) 99999-0000', 'São Paulo', 'SP', 'CLIENT', true),
  ('33333333-3333-3333-3333-333333333333', 'Roberto Lima', 'roberto.lima@email.com', '456.789.123-00', '(11) 97777-2222', 'Barueri', 'SP', 'BOTH', true)
on conflict (id) do nothing;

-- ----------------------------------------------------------------------------
-- Anfitrião + modelo de contrato
-- ----------------------------------------------------------------------------
insert into public.contract_templates (id, host_id, cancellation_policy, deposit_amount, deposit_release_days, check_in_time, check_out_time, tolerance_minutes, damage_clause, additional_clauses)
values ('cccccccc-0000-0000-0000-000000000001', '33333333-3333-3333-3333-333333333333', 'MODERATE', 500, 2, '14:00', '02:00', 30,
  'O LOCATÁRIO responde integralmente por quaisquer danos causados ao imóvel, mobiliário e equipamentos durante o período de locação.',
  'É proibida a realização de atividades que excedam a capacidade máxima do espaço.')
on conflict (id) do nothing;

insert into public.host_profiles (id, user_id, cpf_cnpj, bank_info, mp_collector_id, mp_email, bio, response_rate, response_time, is_super_host, member_since, event_count, contract_template_id)
values ('hhhhhhhh-0000-0000-0000-000000000001', '33333333-3333-3333-3333-333333333333', '12.345.678/0001-90',
  '{"bank":"Banco do Brasil","agency":"1234-5","account":"67890-1","personType":"PJ"}'::jsonb, null, null,
  'Especialista em espaços para eventos há mais de 8 anos.', 98, 'em até 1 hora', true, 'Janeiro de 2022', 89,
  'cccccccc-0000-0000-0000-000000000001')
on conflict (id) do nothing;

-- ----------------------------------------------------------------------------
-- Espaços (3 iniciais — adicione mais pelo editor do anfitrião)
-- ----------------------------------------------------------------------------
insert into public.spaces (id, host_id, name, description, address, city, state, lat, lng, capacity_standing, capacity_seated, parking_spots, cleaning_fee, deposit_amount, status, rating, review_count, infra, event_types)
values
  ('aaaa0001-0000-0000-0000-000000000001', '33333333-3333-3333-3333-333333333333', 'Villa Jardim Imperial', 'Salão sofisticado em meio a jardins arborizados em Alphaville.', 'Alameda das Flores, 1200', 'Barueri', 'SP', -23.4951, -46.8492, 300, 220, 80, 350, 500, 'ACTIVE', 4.9, 64, '{"POOL","BBQ","KITCHEN","STAGE","PARKING","WIFI","ACCESSIBILITY","AIR_CONDITIONING"}', '{"WEDDING","CORPORATE","GRADUATION","BIRTHDAY","QUINCEANERA","SHOW"}'),
  ('aaaa0002-0000-0000-0000-000000000002', '33333333-3333-3333-3333-333333333333', 'Chácara Recanto Verde', 'Chácara aconchegante cercada por natureza em Cotia.', 'Estrada do Capuava, 4500', 'Cotia', 'SP', -23.6039, -46.9189, 150, 100, 40, 250, 400, 'ACTIVE', 4.8, 41, '{"POOL","BBQ","KITCHEN","PARKING","WIFI"}', '{"BIRTHDAY","PARTY","BABY_SHOWER","WEDDING"}'),
  ('aaaa0004-0000-0000-0000-000000000004', '33333333-3333-3333-3333-333333333333', 'Loft Industrial Vila Madalena', 'Loft de estética industrial no coração da Vila Madalena.', 'Rua Harmonia, 567', 'São Paulo', 'SP', -23.5546, -46.6916, 80, 50, 10, 200, 300, 'ACTIVE', 4.7, 53, '{"KITCHEN","WIFI","ACOUSTIC","AIR_CONDITIONING"}', '{"PHOTOSHOOT","WORKSHOP","CORPORATE","BIRTHDAY","SHOW"}')
on conflict (id) do nothing;

-- Fotos (capa + extras) usando Unsplash
insert into public.space_photos (space_id, url, "order", is_cover) values
  ('aaaa0001-0000-0000-0000-000000000001', 'https://images.unsplash.com/photo-1519225421980-715cb0215aed?auto=format&fit=crop&w=1200&q=80', 0, true),
  ('aaaa0001-0000-0000-0000-000000000001', 'https://images.unsplash.com/photo-1464366400600-7168b8af9bc3?auto=format&fit=crop&w=1200&q=80', 1, false),
  ('aaaa0001-0000-0000-0000-000000000001', 'https://images.unsplash.com/photo-1511795409834-ef04bbd61622?auto=format&fit=crop&w=1200&q=80', 2, false),
  ('aaaa0002-0000-0000-0000-000000000002', 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1200&q=80', 0, true),
  ('aaaa0002-0000-0000-0000-000000000002', 'https://images.unsplash.com/photo-1540541338287-41700207dee6?auto=format&fit=crop&w=1200&q=80', 1, false),
  ('aaaa0004-0000-0000-0000-000000000004', 'https://images.unsplash.com/photo-1517457373958-b7bdd4587205?auto=format&fit=crop&w=1200&q=80', 0, true),
  ('aaaa0004-0000-0000-0000-000000000004', 'https://images.unsplash.com/photo-1464047736614-af63643285bf?auto=format&fit=crop&w=1200&q=80', 1, false);

-- Precificação por período
insert into public.space_pricing (space_id, period, price, weekend_multiplier) values
  ('aaaa0001-0000-0000-0000-000000000001', 'MORNING', 3200, 1.2),
  ('aaaa0001-0000-0000-0000-000000000001', 'AFTERNOON', 4500, 1.2),
  ('aaaa0001-0000-0000-0000-000000000001', 'EVENING', 6800, 1.2),
  ('aaaa0001-0000-0000-0000-000000000001', 'FULL_DAY', 12000, 1.2),
  ('aaaa0002-0000-0000-0000-000000000002', 'MORNING', 1800, 1.2),
  ('aaaa0002-0000-0000-0000-000000000002', 'AFTERNOON', 2400, 1.2),
  ('aaaa0002-0000-0000-0000-000000000002', 'EVENING', 3200, 1.2),
  ('aaaa0002-0000-0000-0000-000000000002', 'FULL_DAY', 5500, 1.2),
  ('aaaa0004-0000-0000-0000-000000000004', 'MORNING', 900, 1.2),
  ('aaaa0004-0000-0000-0000-000000000004', 'AFTERNOON', 1300, 1.2),
  ('aaaa0004-0000-0000-0000-000000000004', 'EVENING', 1800, 1.2),
  ('aaaa0004-0000-0000-0000-000000000004', 'FULL_DAY', 3200, 1.2);

-- Regras
insert into public.space_rules (space_id, description, is_allowed) values
  ('aaaa0001-0000-0000-0000-000000000001', 'Som permitido até 02h', true),
  ('aaaa0001-0000-0000-0000-000000000001', 'Animais de estimação', false),
  ('aaaa0002-0000-0000-0000-000000000002', 'Permitido buffet externo', true),
  ('aaaa0004-0000-0000-0000-000000000004', 'Capacidade máxima rigorosa', true);

-- Add-ons
insert into public.space_addons (space_id, name, pricing_type, price, is_mandatory, stock) values
  ('aaaa0001-0000-0000-0000-000000000001', 'DJ e som profissional', 'FLAT', 1800, false, null),
  ('aaaa0002-0000-0000-0000-000000000002', 'Churrasqueiro', 'FLAT', 450, false, null),
  ('aaaa0004-0000-0000-0000-000000000004', 'Coffee break (por pessoa)', 'PER_GUEST', 35, false, null);

-- ----------------------------------------------------------------------------
-- Avaliações
-- ----------------------------------------------------------------------------
insert into public.reviews (space_id, user_id, author_name, rating, comment) values
  ('aaaa0001-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'Camila Rocha', 5, 'Espaço impecável! A iluminação ao entardecer deixou o casamento mágico.'),
  ('aaaa0002-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111', 'Lucas Martins', 5, 'A chácara é um paraíso. Churrasqueira excelente.'),
  ('aaaa0004-0000-0000-0000-000000000004', '11111111-1111-1111-1111-111111111111', 'Renata Alves', 4, 'Ótimo para workshop. Só o estacionamento é limitado.');

-- ----------------------------------------------------------------------------
-- Datas bloqueadas
-- ----------------------------------------------------------------------------
insert into public.blocked_dates (space_id, date) values
  ('aaaa0001-0000-0000-0000-000000000001', '2026-07-04'),
  ('aaaa0001-0000-0000-0000-000000000001', '2026-07-12');

-- ----------------------------------------------------------------------------
-- Reserva + contrato + transações de exemplo
-- ----------------------------------------------------------------------------
insert into public.bookings (id, space_id, client_id, event_type, date, period, guests_count, status, breakdown, total_price)
values ('bbbb0001-0000-0000-0000-000000000001', 'aaaa0001-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'WEDDING', '2026-07-04', 'EVENING', 180, 'CONFIRMED',
  '{"base":6800,"weekendAdjustment":1360,"cleaningFee":350,"addonsTotal":0,"serviceFee":426,"total":8936}'::jsonb, 8936)
on conflict (id) do nothing;

insert into public.contracts (id, booking_id, contract_number, status, cancellation_policy, signed_by_host_at)
values ('dddd0001-0000-0000-0000-000000000001', 'bbbb0001-0000-0000-0000-000000000001', 'ESP-2026-0847', 'PENDING_SIGNATURE', 'MODERATE', now())
on conflict (id) do nothing;

insert into public.transactions (booking_id, host_id, type, description, amount, platform_fee, net_amount, status) values
  ('bbbb0001-0000-0000-0000-000000000001', '33333333-3333-3333-3333-333333333333', 'PAYMENT', 'Casamento — Maria Silva', 8936, 447, 8489, 'COMPLETED'),
  (null, '33333333-3333-3333-3333-333333333333', 'PAYOUT', 'Saque para conta bancária', 8000, 0, 8000, 'COMPLETED');

-- ----------------------------------------------------------------------------
-- Conversa + mensagens
-- ----------------------------------------------------------------------------
insert into public.conversations (id, participant_ids, space_id, last_message_at, last_message_preview)
values ('eeee0001-0000-0000-0000-000000000001', array['11111111-1111-1111-1111-111111111111'::uuid, '33333333-3333-3333-3333-333333333333'::uuid], 'aaaa0001-0000-0000-0000-000000000001', now(), 'Perfeito, podemos confirmar a visita então!')
on conflict (id) do nothing;

insert into public.messages (conversation_id, sender_id, content) values
  ('eeee0001-0000-0000-0000-000000000001', '33333333-3333-3333-3333-333333333333', 'Olá, Maria! Bem-vinda ao Villa Jardim Imperial. Como posso ajudar?'),
  ('eeee0001-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'Oi Roberto! O espaço está livre no dia 04 de julho à noite?'),
  ('eeee0001-0000-0000-0000-000000000001', '33333333-3333-3333-3333-333333333333', 'Perfeito, podemos confirmar a visita então!');
