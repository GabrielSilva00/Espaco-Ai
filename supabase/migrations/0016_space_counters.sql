-- EspaçoAI — Contadores de popularidade dos espaços
--
-- O código (services/supabase: spaces.featured ordena por booking_count; a busca
-- usa booking_count/view_count no score de relevância) e os tipos (rows.ts,
-- mappers.ts) já esperam estas colunas, mas elas nunca foram criadas no schema.
-- Efeito em produção: a query `.order('booking_count')` do featured retornava 400
-- (coluna inexistente) → a seção "Espaços em destaque" ficava presa carregando.

alter table public.spaces add column if not exists booking_count int not null default 0;
alter table public.spaces add column if not exists view_count    int not null default 0;

-- Índice para a ordenação por popularidade (order by booking_count desc + limit).
create index if not exists spaces_booking_count_idx on public.spaces (booking_count desc);

-- Backfill inicial do booking_count: nº de reservas confirmadas/concluídas por espaço
-- (deixa a ordenação de destaque com sentido desde já; view_count começa em 0).
update public.spaces s
set booking_count = sub.c
from (
  select space_id, count(*) as c
  from public.bookings
  where status in ('CONFIRMED', 'COMPLETED')
  group by space_id
) sub
where sub.space_id = s.id;
