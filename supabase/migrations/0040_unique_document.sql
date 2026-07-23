-- CPF/CNPJ único por conta (item 26b): impede dois cadastros com o mesmo documento.
-- Normaliza (só dígitos) e ignora perfis sem documento (login social antes de completar).

-- Índice único sobre o documento normalizado (só dígitos), apenas para docs preenchidos.
create unique index if not exists profiles_document_unique
  on public.profiles ((regexp_replace(cpf, '[^0-9]', '', 'g')))
  where regexp_replace(cpf, '[^0-9]', '', 'g') <> '';

-- Checagem amigável usada pelo cliente ANTES do cadastro (RLS não deixa ler cpf alheio).
-- Retorna true se o documento já pertence a outra conta.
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
