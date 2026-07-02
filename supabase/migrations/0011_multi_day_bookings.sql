-- EspaçoAI — Reservas de múltiplos dias (Fase 11)
-- O anfitrião pode permitir aluguéis com intervalo de datas; a reserva guarda a
-- data final do intervalo.

alter table public.spaces   add column if not exists allows_multi_day boolean not null default false;
alter table public.bookings add column if not exists end_date         date;
