-- EspaçoAI — Favoritos (Fase 25)
-- Espaços favoritados pelo usuário (coração no card/página do espaço).
-- RLS: cada usuário só enxerga e altera os próprios favoritos. Idempotente.

create table if not exists public.favorites (
  user_id    uuid not null references public.profiles (id) on delete cascade,
  space_id   uuid not null references public.spaces (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, space_id)
);

alter table public.favorites enable row level security;

drop policy if exists "fav_select_own" on public.favorites;
create policy "fav_select_own" on public.favorites for select using (user_id = auth.uid());

drop policy if exists "fav_insert_own" on public.favorites;
create policy "fav_insert_own" on public.favorites for insert with check (user_id = auth.uid());

drop policy if exists "fav_delete_own" on public.favorites;
create policy "fav_delete_own" on public.favorites for delete using (user_id = auth.uid());
