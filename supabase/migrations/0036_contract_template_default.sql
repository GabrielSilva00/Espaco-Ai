-- Modelo de contrato PADRÃO por anfitrião (item 24).
-- Permite escolher qual modelo é usado na geração automática de contratos.

alter table public.contract_templates
  add column if not exists is_default boolean not null default false;

-- Backfill: marca o modelo mais antigo de cada anfitrião como padrão, se nenhum
-- estiver marcado ainda.
with ranked as (
  select id,
         row_number() over (partition by host_id order by created_at asc, id asc) as rn
    from public.contract_templates
),
hosts_without_default as (
  select host_id
    from public.contract_templates
   group by host_id
  having bool_or(is_default) = false
)
update public.contract_templates ct
   set is_default = true
  from ranked r
 where ct.id = r.id
   and r.rn = 1
   and ct.host_id in (select host_id from hosts_without_default);

-- Garante no máximo um padrão por anfitrião.
create unique index if not exists contract_templates_one_default_per_host
  on public.contract_templates (host_id)
  where is_default;
