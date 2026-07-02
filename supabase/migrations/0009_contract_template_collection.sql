-- EspaçoAI — Modelos de contrato como coleção (Fase 9)
-- Agora o anfitrião pode ter vários modelos, dar nome a cada um e importar um
-- modelo com corpo livre (para editar depois).

alter table public.contract_templates add column if not exists name          text not null default 'Modelo padrão';
alter table public.contract_templates add column if not exists body_markdown text;
alter table public.contract_templates add column if not exists created_at    timestamptz not null default now();
