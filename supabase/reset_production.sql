-- ============================================================================
-- GFespaço — RESET DOS CADASTROS DE PRODUÇÃO
--
-- Apaga TODOS os cadastros e conteúdo (usuários, anfitriões, espaços, fotos,
-- reservas, contratos, transações, avaliações, conversas, favoritos) e preserva
-- APENAS a conta developer indicada em `v_keep_email`.
--
-- PRESERVA a configuração do site, que não é cadastro:
--   site_settings (taxa de serviço, contato, redes sociais, feature flags) e
--   email_settings (SMTP).
--
-- IRREVERSÍVEL. Não há backup automático — confira o passo 1 antes de rodar o 2.
--
-- Uso: SQL Editor do Supabase. Rode o PASSO 1 (só SELECTs) e leia o resultado.
-- Só então rode o PASSO 2.
-- ============================================================================

-- ============================================================================
-- PASSO 1 — Inventário e checagem de segurança (nenhuma escrita).
-- Espere: exatamente 1 linha em `developer`, com role = 'ADMIN'.
-- Se vier 0 linhas, PARE: a conta não existe e o passo 2 apagaria tudo.
-- ============================================================================
select 'developer' as check, u.id, u.email, p.role, u.email_confirmed_at
  from auth.users u
  left join public.profiles p on p.id = u.id
  where u.email = 'acesso@developer.com';

select 'auth.users'   as tabela, count(*) from auth.users
union all select 'profiles',            count(*) from public.profiles
union all select 'host_profiles',       count(*) from public.host_profiles
union all select 'spaces',              count(*) from public.spaces
union all select 'bookings',            count(*) from public.bookings
union all select 'contracts',           count(*) from public.contracts
union all select 'contract_templates',  count(*) from public.contract_templates
union all select 'transactions',        count(*) from public.transactions
union all select 'reviews',             count(*) from public.reviews
union all select 'conversations',       count(*) from public.conversations
union all select 'messages',            count(*) from public.messages
union all select 'favorites',           count(*) from public.favorites
union all select 'mp_credentials',      count(*) from public.mp_credentials
order by 1;

-- ============================================================================
-- PASSO 2 — O reset. Rode SÓ depois de conferir o passo 1.
-- ============================================================================
do $$
declare
  v_keep_email text := 'acesso@developer.com';
  v_keep uuid;
  v_users int; v_spaces int; v_bookings int;
begin
  select id into v_keep from auth.users where email = v_keep_email;
  if v_keep is null then
    raise exception 'Conta a preservar (%) não existe — abortado para não zerar o banco inteiro.', v_keep_email;
  end if;

  select count(*) into v_users    from auth.users where id <> v_keep;
  select count(*) into v_spaces   from public.spaces;
  select count(*) into v_bookings from public.bookings;

  -- Ordem ditada pelas FKs `on delete restrict` (bookings → spaces → profiles).
  -- Mesma sequência já validada em `remove_test_accounts.sql`.

  -- 1) Filhas de bookings
  delete from public.contracts;
  delete from public.booking_addons;
  -- transactions.booking_id impede apagar a reserva; a transação some no passo 2.
  update public.transactions set booking_id = null;
  delete from public.bookings;

  -- 2) Conteúdo solto por usuário/espaço
  delete from public.transactions;
  delete from public.reviews;
  delete from public.messages;
  delete from public.conversations;
  delete from public.favorites;

  -- 3) Espaços (cascata: space_photos, space_pricing, space_rules,
  --    space_addons, blocked_dates)
  delete from public.spaces;

  -- 4) Perfis de anfitrião e credenciais de recebimento
  delete from public.contract_templates;
  delete from public.host_profiles;
  delete from public.mp_credentials;

  -- 5) Efêmeros (códigos de confirmação de e-mail, contadores de rate limit)
  delete from public.email_verification_codes;
  delete from public.rate_limits;

  -- 6) Usuários — cascata para public.profiles
  delete from auth.users where id <> v_keep;

  raise notice 'Reset concluído. Removidos: % usuários, % espaços, % reservas. Preservado: %',
    v_users, v_spaces, v_bookings, v_keep_email;
end $$;

-- ============================================================================
-- PASSO 3 — Verificação. Espere: 1 usuário, 0 em tudo o mais,
-- site_settings/email_settings intactos.
-- ============================================================================
select 'auth.users'   as tabela, count(*) from auth.users
union all select 'profiles',            count(*) from public.profiles
union all select 'host_profiles',       count(*) from public.host_profiles
union all select 'spaces',              count(*) from public.spaces
union all select 'bookings',            count(*) from public.bookings
union all select 'contracts',           count(*) from public.contracts
union all select 'transactions',        count(*) from public.transactions
union all select 'site_settings',       count(*) from public.site_settings
union all select 'email_settings',      count(*) from public.email_settings
order by 1;

select u.email, p.role, p.name, s.service_fee_rate
  from auth.users u
  left join public.profiles p on p.id = u.id
  cross join public.site_settings s
  where s.id = 1;
