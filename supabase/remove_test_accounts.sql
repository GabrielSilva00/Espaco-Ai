-- EspaçoAI — Remoção das contas de DEMONSTRAÇÃO (roberto.lima / maria.silva)
--
-- Uso: cole no SQL Editor do Supabase e rode UMA vez, ao ir para produção.
-- Remove os dois usuários de teste do seed e TODO o conteúdo demo atrelado a
-- eles (espaços, reservas, contratos, avaliações, transações, conversas).
--
-- Segurança: qualquer perfil com role = 'ADMIN' é PRESERVADO, mesmo que use um
-- desses e-mails. Reversível apenas por restore — confira antes de rodar.

do $$
declare
  uids uuid[];
  sids uuid[];
  bids uuid[];
begin
  -- Usuários de teste (excluindo explicitamente ADMIN)
  select array_agg(u.id) into uids
  from auth.users u
  join public.profiles p on p.id = u.id
  where u.email in ('roberto.lima@email.com', 'maria.silva@email.com')
    and p.role <> 'ADMIN';

  if uids is null then
    raise notice 'Nenhuma conta de teste encontrada (ou é ADMIN preservada).';
    return;
  end if;

  -- Espaços dos anfitriões de teste
  select array_agg(id) into sids from public.spaces where host_id = any(uids);

  -- Reservas: feitas pelos clientes de teste OU nos espaços de teste
  select array_agg(id) into bids from public.bookings
  where client_id = any(uids)
     or (sids is not null and space_id = any(sids));

  -- 1) Filhas de bookings (FK restrict impede apagar espaço/perfil antes disso)
  if bids is not null then
    delete from public.contracts       where booking_id = any(bids);
    delete from public.booking_addons  where booking_id = any(bids);
    update public.transactions set booking_id = null where booking_id = any(bids);
    delete from public.bookings        where id = any(bids);
  end if;

  -- 2) Transações e avaliações ligadas aos usuários/espaços de teste
  delete from public.transactions where host_id = any(uids);
  delete from public.reviews
    where user_id = any(uids)
       or (sids is not null and space_id = any(sids));

  -- 3) Conversas/mensagens que envolvem esses usuários
  delete from public.messages      where sender_id = any(uids);
  delete from public.conversations where participant_ids && uids;

  -- 4) Espaços (cascata: fotos/preços/regras/add-ons/datas bloqueadas)
  if sids is not null then
    delete from public.spaces where id = any(sids);
  end if;

  -- 5) Modelos de contrato e perfil de anfitrião
  delete from public.contract_templates where host_id = any(uids);
  delete from public.host_profiles       where user_id = any(uids);

  -- 6) Por fim, os usuários de auth (cascata → public.profiles)
  delete from auth.users where id = any(uids);

  raise notice 'Contas de teste removidas: % (espaços: %, reservas: %)',
    coalesce(array_length(uids, 1), 0),
    coalesce(array_length(sids, 1), 0),
    coalesce(array_length(bids, 1), 0);
end $$;
