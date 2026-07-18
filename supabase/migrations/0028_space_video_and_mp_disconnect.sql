-- EspaçoAI — Vídeo do espaço e desconexão do Mercado Pago (Fase 28)
--   * spaces.video_url: vídeo de apresentação (opcional).
--   * disconnect_mercadopago(): o anfitrião desconecta a própria conta pelo site
--     (remove as credenciais e limpa o status público). Não revoga a autorização
--     no lado do Mercado Pago — isso o anfitrião faz no painel do MP se quiser.
-- Idempotente.

alter table public.spaces add column if not exists video_url text;

create or replace function public.disconnect_mercadopago()
returns void language plpgsql security definer set search_path = public as $$
begin
  delete from public.mp_credentials where host_id = auth.uid();
  update public.host_profiles
    set mp_collector_id = null, mp_email = null
    where user_id = auth.uid();
end; $$;
revoke all on function public.disconnect_mercadopago() from public;
grant execute on function public.disconnect_mercadopago() to authenticated;
