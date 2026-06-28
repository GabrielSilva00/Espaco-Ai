-- EspaçoAI — Rate limiting para Edge Functions

create table public.rate_limits (
  id     bigserial primary key,
  bucket text not null,
  hit_at timestamptz not null default now()
);
create index rate_limits_bucket_idx on public.rate_limits (bucket, hit_at);
alter table public.rate_limits enable row level security;
-- (sem policies: só a service role acessa)

-- Janela deslizante simples: registra um hit e diz se ainda está dentro do limite.
create or replace function public.rl_hit(p_bucket text, p_max int, p_window_seconds int)
returns boolean language plpgsql security definer set search_path = public as $$
declare v_count int;
begin
  -- limpeza oportunista de registros antigos
  delete from rate_limits where hit_at < now() - make_interval(secs => p_window_seconds * 5);
  select count(*) into v_count from rate_limits
    where bucket = p_bucket and hit_at > now() - make_interval(secs => p_window_seconds);
  if v_count >= p_max then
    return false;
  end if;
  insert into rate_limits (bucket) values (p_bucket);
  return true;
end; $$;

revoke all on function public.rl_hit(text, int, int) from public;
grant execute on function public.rl_hit(text, int, int) to authenticated, service_role;
