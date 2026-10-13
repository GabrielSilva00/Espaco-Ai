-- GFespaço — Boas-vindas sem prazo.
--
-- As primeiras reservas sem taxa (0048) deixam de vencer: welcome_months = 0
-- significa "sem prazo" (padrão). Um valor >= 1 volta a limitar a oferta aos
-- N meses a partir do primeiro anúncio. valid_until passa a ser nulo sem prazo.
--
-- Idempotente.

alter table public.site_settings drop constraint if exists site_settings_welcome_chk;
alter table public.site_settings
  add constraint site_settings_welcome_chk
  check (welcome_free_bookings >= 0 and welcome_months >= 0);
alter table public.site_settings alter column welcome_months set default 0;
update public.site_settings set welcome_months = 0 where id = 1;

create or replace function public._host_welcome_status(p_host uuid)
returns table (quota int, used int, remaining int, valid_until timestamptz)
language plpgsql stable security definer set search_path = public as $$
declare
  v_quota int; v_months int; v_start timestamptz; v_until timestamptz; v_used int;
begin
  select s.welcome_free_bookings, s.welcome_months into v_quota, v_months
    from site_settings s where s.id = 1;
  v_quota := coalesce(v_quota, 0);
  v_months := coalesce(v_months, 0);

  -- Com prazo, ele começa no primeiro anúncio (sem anúncio ainda: a partir de agora)
  if v_months > 0 then
    select min(sp.created_at) into v_start from spaces sp where sp.host_id = p_host;
    v_until := coalesce(v_start, now()) + make_interval(months => v_months);
  end if;

  select count(*) into v_used
    from bookings b join spaces sp on sp.id = b.space_id
   where sp.host_id = p_host
     and b.fee_waived
     and b.status <> 'CANCELLED'
     and case
           when coalesce(b.is_manual, false)
             then coalesce(b.is_paid, false) or b.payment_link_token is not null
           else b.status in ('CONFIRMED', 'COMPLETED')
                or b.created_at > now() - interval '48 hours'
         end;

  return query select
    v_quota,
    v_used::int,
    case when v_until is not null and now() > v_until then 0
         else greatest(v_quota - v_used::int, 0) end,
    v_until;
end; $$;

revoke all on function public._host_welcome_status(uuid) from public, anon, authenticated;
