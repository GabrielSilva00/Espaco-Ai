-- Slug canônico para espaços (item 9): URL /espaco/<slug> em vez de /espaco/<uuid>.
-- Gera um slug legível a partir do nome; garante unicidade (sufixo -N em colisão).

create extension if not exists unaccent;

-- Slugify: minúsculas, sem acentos, só [a-z0-9-].
create or replace function public.slugify(v text)
returns text language sql immutable as $$
  select trim(both '-' from regexp_replace(
    lower(public.unaccent(coalesce(v, ''))),
    '[^a-z0-9]+', '-', 'g'
  ));
$$;

alter table public.spaces add column if not exists slug text;

-- Backfill dos espaços existentes com slugs únicos.
do $$
declare r record; base text; cand text; n int;
begin
  for r in select id, name from public.spaces where slug is null or slug = '' order by id loop
    base := coalesce(nullif(public.slugify(r.name), ''), 'espaco');
    cand := base; n := 1;
    while exists (select 1 from public.spaces where slug = cand and id <> r.id) loop
      n := n + 1; cand := base || '-' || n;
    end loop;
    update public.spaces set slug = cand where id = r.id;
  end loop;
end $$;

create unique index if not exists spaces_slug_key on public.spaces (slug);

-- Gera o slug automaticamente na criação de novos espaços (a partir do nome).
create or replace function public.set_space_slug()
returns trigger language plpgsql as $$
declare base text; cand text; n int := 1;
begin
  if new.slug is null or new.slug = '' then
    base := coalesce(nullif(public.slugify(new.name), ''), 'espaco');
    cand := base;
    while exists (select 1 from public.spaces where slug = cand and id <> new.id) loop
      n := n + 1; cand := base || '-' || n;
    end loop;
    new.slug := cand;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_set_space_slug on public.spaces;
create trigger trg_set_space_slug before insert on public.spaces
  for each row execute function public.set_space_slug();
