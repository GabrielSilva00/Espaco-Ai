-- EspaçoAI — Detalhes do cliente e pagamento em aluguéis manuais (Fase 8)
-- Amplia a tabela `bookings` para guardar os dados completos do cliente offline
-- (CPF, telefone, e-mail) e a forma/status de pagamento combinados fora da plataforma.

-- ============================================================================
-- Campos novos em bookings (só usados quando is_manual = true)
-- ============================================================================
alter table public.bookings add column if not exists client_cpf      text;
alter table public.bookings add column if not exists client_phone    text;
alter table public.bookings add column if not exists client_email    text;
alter table public.bookings add column if not exists payment_method  text
  check (payment_method is null or payment_method in ('PIX', 'CASH', 'CARD', 'TRANSFER', 'OTHER'));
alter table public.bookings add column if not exists is_paid         boolean not null default false;
