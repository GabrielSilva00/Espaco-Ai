-- EspaçoAI — Seed de dados de teste (ROBUSTO)
-- ----------------------------------------------------------------------------
-- PRÉ-REQUISITO: crie os 2 usuários ANTES, pelo painel:
--   Supabase → Authentication → Users → "Add user" (marque "Auto Confirm User")
--     • roberto.lima@email.com   senha: senha123   (anfitrião)
--     • maria.silva@email.com    senha: senha123   (cliente)
-- Depois rode este arquivo no SQL Editor. Ele é RE-EXECUTÁVEL (limpa e recria).
-- ----------------------------------------------------------------------------

do $$
declare
  v_host   uuid := (select id from auth.users where email = 'roberto.lima@email.com');
  v_client uuid := (select id from auth.users where email = 'maria.silva@email.com');
begin
  if v_host is null or v_client is null then
    raise exception 'Crie os usuários roberto.lima@email.com e maria.silva@email.com no painel (Authentication → Users) antes de rodar o seed.';
  end if;
end $$;

-- IDs fixos do seed (para limpeza/recriação)
-- spaces: aaaa0001..aaaa0006 | host_profile ffff0001 | template cccccccc | conv eeee0001

-- ===== Limpeza (ordem segura de FK) ========================================
delete from public.transactions where host_id = (select id from auth.users where email='roberto.lima@email.com');
delete from public.contracts where booking_id in (select id from public.bookings where space_id::text like 'aaaa00%');
delete from public.bookings where space_id::text like 'aaaa00%';
delete from public.messages where conversation_id = 'eeee0001-0000-0000-0000-000000000001';
delete from public.conversations where id = 'eeee0001-0000-0000-0000-000000000001';
delete from public.reviews where space_id::text like 'aaaa00%';
delete from public.blocked_dates where space_id::text like 'aaaa00%';
delete from public.space_photos where space_id::text like 'aaaa00%';
delete from public.space_pricing where space_id::text like 'aaaa00%';
delete from public.space_rules where space_id::text like 'aaaa00%';
delete from public.space_addons where space_id::text like 'aaaa00%';
delete from public.spaces where id::text like 'aaaa00%';

-- ===== Perfis (id = id do auth.users) ======================================
insert into public.profiles (id, name, email, cpf, phone, city, state, role, is_verified, terms_accepted_at, terms_version)
values
  ((select id from auth.users where email='roberto.lima@email.com'), 'Roberto Lima', 'roberto.lima@email.com', '456.789.123-00', '(11) 97777-2222', 'Barueri', 'SP', 'BOTH', true, now(), '1.0'),
  ((select id from auth.users where email='maria.silva@email.com'),  'Maria Silva',  'maria.silva@email.com',  '123.456.789-00', '(11) 99999-0000', 'São Paulo', 'SP', 'CLIENT', true, now(), '1.0')
on conflict (id) do update set name = excluded.name, role = excluded.role;

-- ===== Anfitrião + modelo de contrato ======================================
insert into public.contract_templates (id, host_id, cancellation_policy, deposit_amount, deposit_release_days, check_in_time, check_out_time, tolerance_minutes, damage_clause, additional_clauses)
values ('cccccccc-0000-0000-0000-000000000001', (select id from auth.users where email='roberto.lima@email.com'), 'MODERATE', 500, 2, '14:00', '02:00', 30,
  'O LOCATÁRIO responde por quaisquer danos causados ao imóvel e equipamentos durante a locação.',
  'É proibida a realização de atividades que excedam a capacidade máxima do espaço.')
on conflict (id) do nothing;

insert into public.host_profiles (id, user_id, cpf_cnpj, bank_info, bio, response_rate, response_time, is_super_host, member_since, event_count, contract_template_id)
values ('ffff0001-0000-0000-0000-000000000001', (select id from auth.users where email='roberto.lima@email.com'), '12.345.678/0001-90',
  '{"bank":"Banco do Brasil","agency":"1234-5","account":"67890-1","personType":"PJ"}'::jsonb,
  'Especialista em espaços para eventos há mais de 8 anos.', 98, 'em até 1 hora', true, 'Janeiro de 2022', 89,
  'cccccccc-0000-0000-0000-000000000001')
on conflict (id) do nothing;

-- ===== Espaços (todos do Roberto) ==========================================
insert into public.spaces (id, host_id, name, description, address, city, state, lat, lng, capacity_standing, capacity_seated, parking_spots, cleaning_fee, deposit_amount, status, rating, review_count, infra, event_types)
select s.id::uuid, (select id from auth.users where email='roberto.lima@email.com'), s.name, s.description, s.address, s.city, s.state, s.lat, s.lng, s.cap, s.seated, s.parking, s.cleaning, s.deposit, 'ACTIVE', s.rating, s.reviews, s.infra::text[], s.events::text[]
from (values
  ('aaaa0001-0000-0000-0000-000000000001','Villa Jardim Imperial','Salão sofisticado em meio a jardins arborizados em Alphaville.','Alameda das Flores, 1200','Barueri','SP',-23.4951,-46.8492,300,220,80,350,500,4.9,64,'{POOL,BBQ,KITCHEN,STAGE,PARKING,WIFI,ACCESSIBILITY,AIR_CONDITIONING}','{WEDDING,CORPORATE,GRADUATION,BIRTHDAY,SHOW}'),
  ('aaaa0002-0000-0000-0000-000000000002','Chácara Recanto Verde','Chácara aconchegante cercada por natureza em Cotia.','Estrada do Capuava, 4500','Cotia','SP',-23.6039,-46.9189,150,100,40,250,400,4.8,41,'{POOL,BBQ,KITCHEN,PARKING,WIFI}','{BIRTHDAY,PARTY,WEDDING}'),
  ('aaaa0003-0000-0000-0000-000000000003','Fazenda Santa Helena','Fazenda histórica em Itu com capela e lago.','Rodovia Itu-Salto, km 12','Itu','SP',-23.2641,-47.2992,400,300,120,500,800,5.0,28,'{KITCHEN,STAGE,PARKING,WIFI,ACCESSIBILITY,GENERATOR}','{WEDDING,CORPORATE,GRADUATION}'),
  ('aaaa0004-0000-0000-0000-000000000004','Loft Industrial Vila Madalena','Loft de estética industrial no coração da Vila Madalena.','Rua Harmonia, 567','São Paulo','SP',-23.5546,-46.6916,80,50,10,200,300,4.7,53,'{KITCHEN,WIFI,ACOUSTIC,AIR_CONDITIONING}','{ANY}'),
  ('aaaa0005-0000-0000-0000-000000000005','Casa Beira-Mar Camburi','Casa de frente para o mar em São Sebastião.','Rua da Praia, 88','São Sebastião','SP',-23.7806,-45.6489,120,80,25,400,600,4.9,37,'{POOL,BBQ,KITCHEN,WIFI,PARKING}','{WEDDING,BIRTHDAY,PARTY}'),
  ('aaaa0006-0000-0000-0000-000000000006','Rooftop Sky Garden','Rooftop com vista panorâmica do skyline paulistano.','Av. Faria Lima, 3900','São Paulo','SP',-23.5862,-46.6819,180,110,60,300,500,4.8,45,'{KITCHEN,WIFI,PARKING,AIR_CONDITIONING,ACOUSTIC,STAGE}','{CORPORATE,BIRTHDAY,PARTY,GRADUATION,SHOW}')
) as s(id,name,description,address,city,state,lat,lng,cap,seated,parking,cleaning,deposit,rating,reviews,infra,events);

-- Fotos (capa + 1)
insert into public.space_photos (space_id, url, "order", is_cover) values
  ('aaaa0001-0000-0000-0000-000000000001','https://images.unsplash.com/photo-1519225421980-715cb0215aed?auto=format&fit=crop&w=1200&q=80',0,true),
  ('aaaa0001-0000-0000-0000-000000000001','https://images.unsplash.com/photo-1464366400600-7168b8af9bc3?auto=format&fit=crop&w=1200&q=80',1,false),
  ('aaaa0002-0000-0000-0000-000000000002','https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1200&q=80',0,true),
  ('aaaa0002-0000-0000-0000-000000000002','https://images.unsplash.com/photo-1540541338287-41700207dee6?auto=format&fit=crop&w=1200&q=80',1,false),
  ('aaaa0003-0000-0000-0000-000000000003','https://images.unsplash.com/photo-1464983953574-0892a716854b?auto=format&fit=crop&w=1200&q=80',0,true),
  ('aaaa0003-0000-0000-0000-000000000003','https://images.unsplash.com/photo-1519167758481-83f550bb49b3?auto=format&fit=crop&w=1200&q=80',1,false),
  ('aaaa0004-0000-0000-0000-000000000004','https://images.unsplash.com/photo-1517457373958-b7bdd4587205?auto=format&fit=crop&w=1200&q=80',0,true),
  ('aaaa0004-0000-0000-0000-000000000004','https://images.unsplash.com/photo-1464047736614-af63643285bf?auto=format&fit=crop&w=1200&q=80',1,false),
  ('aaaa0005-0000-0000-0000-000000000005','https://images.unsplash.com/photo-1499793983690-e29da59ef1c2?auto=format&fit=crop&w=1200&q=80',0,true),
  ('aaaa0005-0000-0000-0000-000000000005','https://images.unsplash.com/photo-1505881502353-a1986add3762?auto=format&fit=crop&w=1200&q=80',1,false),
  ('aaaa0006-0000-0000-0000-000000000006','https://images.unsplash.com/photo-1519671482749-fd09be7ccebf?auto=format&fit=crop&w=1200&q=80',0,true),
  ('aaaa0006-0000-0000-0000-000000000006','https://images.unsplash.com/photo-1470229722913-7c0e2dbbafd3?auto=format&fit=crop&w=1200&q=80',1,false);

-- Precificação (4 períodos por espaço, com horários de check-in/check-out)
insert into public.space_pricing (space_id, period, price, weekend_multiplier, check_in, check_out)
select p.id::uuid, p.period, p.price, 1.2,
       case p.period when 'MORNING' then '08:00' when 'AFTERNOON' then '12:00' when 'EVENING' then '18:00' else '08:00' end,
       case p.period when 'MORNING' then '12:00' when 'AFTERNOON' then '18:00' when 'EVENING' then '02:00' else '02:00' end
from (values
  ('aaaa0001-0000-0000-0000-000000000001','MORNING',3200),('aaaa0001-0000-0000-0000-000000000001','AFTERNOON',4500),('aaaa0001-0000-0000-0000-000000000001','EVENING',6800),('aaaa0001-0000-0000-0000-000000000001','FULL_DAY',12000),
  ('aaaa0002-0000-0000-0000-000000000002','MORNING',1800),('aaaa0002-0000-0000-0000-000000000002','AFTERNOON',2400),('aaaa0002-0000-0000-0000-000000000002','EVENING',3200),('aaaa0002-0000-0000-0000-000000000002','FULL_DAY',5500),
  ('aaaa0003-0000-0000-0000-000000000003','MORNING',4000),('aaaa0003-0000-0000-0000-000000000003','AFTERNOON',5500),('aaaa0003-0000-0000-0000-000000000003','EVENING',8500),('aaaa0003-0000-0000-0000-000000000003','FULL_DAY',15000),
  ('aaaa0004-0000-0000-0000-000000000004','MORNING',900),('aaaa0004-0000-0000-0000-000000000004','AFTERNOON',1300),('aaaa0004-0000-0000-0000-000000000004','EVENING',1800),('aaaa0004-0000-0000-0000-000000000004','FULL_DAY',3200),
  ('aaaa0005-0000-0000-0000-000000000005','MORNING',2500),('aaaa0005-0000-0000-0000-000000000005','AFTERNOON',3500),('aaaa0005-0000-0000-0000-000000000005','EVENING',5000),('aaaa0005-0000-0000-0000-000000000005','FULL_DAY',9000),
  ('aaaa0006-0000-0000-0000-000000000006','MORNING',2800),('aaaa0006-0000-0000-0000-000000000006','AFTERNOON',3800),('aaaa0006-0000-0000-0000-000000000006','EVENING',5800),('aaaa0006-0000-0000-0000-000000000006','FULL_DAY',9800)
) as p(id,period,price);

-- Regras e add-ons (amostra por espaço)
insert into public.space_rules (space_id, description, is_allowed)
select id, 'Som permitido até 02h', true from public.spaces where id::text like 'aaaa00%';
insert into public.space_rules (space_id, description, is_allowed)
select id, 'Animais de estimação', false from public.spaces where id::text like 'aaaa00%';
insert into public.space_addons (space_id, name, pricing_type, price, is_mandatory, stock)
select id, 'Equipe de limpeza extra', 'FLAT', 600, false, null from public.spaces where id::text like 'aaaa00%';

-- ===== Avaliações ==========================================================
insert into public.reviews (space_id, user_id, author_name, rating, comment) values
  ('aaaa0001-0000-0000-0000-000000000001', (select id from auth.users where email='maria.silva@email.com'), 'Camila Rocha', 5, 'Espaço impecável! Casamento mágico.'),
  ('aaaa0002-0000-0000-0000-000000000002', (select id from auth.users where email='maria.silva@email.com'), 'Lucas Martins', 5, 'A chácara é um paraíso.'),
  ('aaaa0004-0000-0000-0000-000000000004', (select id from auth.users where email='maria.silva@email.com'), 'Renata Alves', 4, 'Ótimo para workshop.'),
  ('aaaa0006-0000-0000-0000-000000000006', (select id from auth.users where email='maria.silva@email.com'), 'Tech Solutions', 5, 'Vista incrível para o coquetel corporativo.');

-- ===== Reservas (espaços alugados — estados variados) ======================
-- total_price/breakdown são recalculados pelo trigger; contratos preenchem as partes via trigger.
insert into public.bookings (id, space_id, client_id, event_type, date, period, guests_count, status) values
  ('bbbb0001-0000-0000-0000-000000000001','aaaa0001-0000-0000-0000-000000000001',(select id from auth.users where email='maria.silva@email.com'),'WEDDING','2026-07-18','EVENING',180,'CONFIRMED'),
  ('bbbb0002-0000-0000-0000-000000000002','aaaa0002-0000-0000-0000-000000000002',(select id from auth.users where email='maria.silva@email.com'),'BIRTHDAY','2026-08-15','AFTERNOON',90,'PENDING'),
  ('bbbb0003-0000-0000-0000-000000000003','aaaa0003-0000-0000-0000-000000000003',(select id from auth.users where email='maria.silva@email.com'),'WEDDING','2026-09-20','FULL_DAY',250,'CONFIRMED'),
  ('bbbb0004-0000-0000-0000-000000000004','aaaa0004-0000-0000-0000-000000000004',(select id from auth.users where email='maria.silva@email.com'),'WORKSHOP','2026-03-12','MORNING',40,'COMPLETED'),
  ('bbbb0005-0000-0000-0000-000000000005','aaaa0006-0000-0000-0000-000000000006',(select id from auth.users where email='maria.silva@email.com'),'CORPORATE','2026-05-10','EVENING',120,'CANCELLED');

insert into public.contracts (id, booking_id, contract_number, status, cancellation_policy, signed_by_host_at, signed_by_client_at) values
  ('dddd0001-0000-0000-0000-000000000001','bbbb0001-0000-0000-0000-000000000001','ESP-2026-0847','SIGNED','MODERATE', now(), now()),
  ('dddd0002-0000-0000-0000-000000000002','bbbb0003-0000-0000-0000-000000000003','ESP-2026-0912','PENDING_SIGNATURE','MODERATE', now(), null),
  ('dddd0003-0000-0000-0000-000000000003','bbbb0004-0000-0000-0000-000000000004','ESP-2026-0631','SIGNED','MODERATE', now(), now());

-- ===== Transações (financeiro do anfitrião) ================================
insert into public.transactions (booking_id, host_id, type, description, amount, platform_fee, net_amount, status) values
  ('bbbb0001-0000-0000-0000-000000000001',(select id from auth.users where email='roberto.lima@email.com'),'PAYMENT','Casamento — Villa Jardim Imperial', 8936, 426, 8510, 'COMPLETED'),
  ('bbbb0004-0000-0000-0000-000000000004',(select id from auth.users where email='roberto.lima@email.com'),'PAYMENT','Workshop — Loft Vila Madalena', 1417, 71, 1346, 'COMPLETED'),
  ('bbbb0003-0000-0000-0000-000000000003',(select id from auth.users where email='roberto.lima@email.com'),'PAYMENT','Casamento — Fazenda Santa Helena', 15750, 788, 14962, 'PENDING'),
  (null,(select id from auth.users where email='roberto.lima@email.com'),'PAYOUT','Saque para conta bancária', 8000, 0, 8000, 'COMPLETED');

-- ===== Conversa + mensagens ================================================
insert into public.conversations (id, participant_ids, space_id, last_message_at, last_message_preview)
values ('eeee0001-0000-0000-0000-000000000001',
  array[(select id from auth.users where email='maria.silva@email.com'), (select id from auth.users where email='roberto.lima@email.com')],
  'aaaa0001-0000-0000-0000-000000000001', now(), 'Perfeito, podemos confirmar a visita então!');

insert into public.messages (conversation_id, sender_id, content) values
  ('eeee0001-0000-0000-0000-000000000001',(select id from auth.users where email='roberto.lima@email.com'),'Olá, Maria! Bem-vinda ao Villa Jardim Imperial.'),
  ('eeee0001-0000-0000-0000-000000000001',(select id from auth.users where email='maria.silva@email.com'),'Oi Roberto! O espaço está livre dia 18 de julho à noite?'),
  ('eeee0001-0000-0000-0000-000000000001',(select id from auth.users where email='roberto.lima@email.com'),'Perfeito, podemos confirmar a visita então!');

-- ===== Datas bloqueadas ====================================================
insert into public.blocked_dates (space_id, date) values
  ('aaaa0001-0000-0000-0000-000000000001','2026-07-18'),
  ('aaaa0003-0000-0000-0000-000000000003','2026-09-20');
