-- CPF/CNPJ único por conta (item 26b): impede dois cadastros com o mesmo documento.
-- Normaliza (só dígitos) e ignora perfis sem documento (login social antes de completar).
--
-- Exceção: CPFs que JÁ estão duplicados na base (decisão do dono — manter as contas
-- existentes) são "grandfathered", ou seja, ficam de fora do índice único. A unicidade
-- vale para todos os demais documentos. Novos cadastros ainda são barrados no app pela
-- RPC document_taken (que checa existência, inclusive dos CPFs grandfathered).

do $$
declare
  dups text;
  base_pred text := 'regexp_replace(cpf, ''[^0-9]'', '''', ''g'') <> ''''';
  pred text;
begin
  -- Documentos hoje duplicados (normalizados), como lista de literais SQL.
  select string_agg(quote_literal(d), ', ') into dups
  from (
    select regexp_replace(cpf, '[^0-9]', '', 'g') as d
    from public.profiles
    where regexp_replace(cpf, '[^0-9]', '', 'g') <> ''
    group by 1
    having count(*) > 1
  ) t;

  if dups is null then
    pred := base_pred;
  else
    pred := base_pred || ' and regexp_replace(cpf, ''[^0-9]'', '''', ''g'') not in (' || dups || ')';
  end if;

  execute format(
    'create unique index if not exists profiles_document_unique
       on public.profiles ((regexp_replace(cpf, ''[^0-9]'', '''', ''g'')))
       where %s',
    pred
  );
end $$;

-- Checagem amigável usada pelo cliente ANTES do cadastro (RLS não deixa ler cpf alheio).
-- Retorna true se o documento já pertence a outra conta (inclui os grandfathered).
create or replace function public.document_taken(p_doc text)
returns boolean
language sql security definer set search_path = public as $$
  select exists (
    select 1 from public.profiles
    where regexp_replace(cpf, '[^0-9]', '', 'g') = regexp_replace(coalesce(p_doc, ''), '[^0-9]', '', 'g')
      and regexp_replace(cpf, '[^0-9]', '', 'g') <> ''
      and id <> coalesce(auth.uid(), '00000000-0000-0000-0000-000000000000'::uuid)
  );
$$;

grant execute on function public.document_taken(text) to anon, authenticated;
