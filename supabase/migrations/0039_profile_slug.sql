-- Slug canônico para perfis de anfitrião (item 9): URL /anfitriao/<slug> em vez do UUID.
-- Reaproveita a função public.slugify criada na 0038.

alter table public.profiles add column if not exists slug text;

-- Backfill de slugs únicos a partir do nome.
do $$
declare r record; base text; cand text; n int;
begin
  for r in select id, name from public.profiles where slug is null or slug = '' order by created_at loop
    base := coalesce(nullif(public.slugify(r.name), ''), 'anfitriao');
    cand := base; n := 1;
    while exists (select 1 from public.profiles where slug = cand and id <> r.id) loop
      n := n + 1; cand := base || '-' || n;
    end loop;
    update public.profiles set slug = cand where id = r.id;
  end loop;
end $$;

create unique index if not exists profiles_slug_key on public.profiles (slug);

-- Gera o slug automaticamente em novos cadastros.
create or replace function public.set_profile_slug()
returns trigger language plpgsql as $$
declare base text; cand text; n int := 1;
begin
  if new.slug is null or new.slug = '' then
    base := coalesce(nullif(public.slugify(new.name), ''), 'anfitriao');
    cand := base;
    while exists (select 1 from public.profiles where slug = cand and id <> new.id) loop
      n := n + 1; cand := base || '-' || n;
    end loop;
    new.slug := cand;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_set_profile_slug on public.profiles;
create trigger trg_set_profile_slug before insert on public.profiles
  for each row execute function public.set_profile_slug();

-- Expõe o slug na view pública (para resolver /anfitriao/<slug> sem vazar dados sensíveis).
create or replace view public.public_profiles
  with (security_invoker = false) as
  select id, name, avatar, city, state, slug from public.profiles;
