-- EspaçoAI — Listagem de anfitriões para o painel do desenvolvedor (Fase 29)
-- RPC security definer, restrita a ADMIN, que lista os anfitriões e o status da
-- conexão com o Mercado Pago (mp_credentials é protegida — só definer/serviço lê).
-- Idempotente.

create or replace function public.admin_list_hosts()
returns table (
  user_id uuid,
  name text,
  email text,
  mp_collector_id text,
  mp_connected_at timestamptz,
  space_count int,
  member_since text
)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then
    raise exception 'Apenas administradores';
  end if;
  return query
    select
      p.id,
      p.name,
      p.email,
      hp.mp_collector_id,
      mc.updated_at,
      (select count(*)::int from public.spaces s where s.host_id = p.id),
      hp.member_since
    from public.profiles p
    left join public.host_profiles hp on hp.user_id = p.id
    left join public.mp_credentials mc on mc.host_id = p.id
    where p.role in ('HOST', 'BOTH')
    order by p.name;
end; $$;
revoke all on function public.admin_list_hosts() from public;
grant execute on function public.admin_list_hosts() to authenticated;
