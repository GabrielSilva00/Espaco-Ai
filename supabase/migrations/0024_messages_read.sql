-- EspaçoAI — Leitura de mensagens (Fase 24)
-- RPC para o participante marcar como lidas as mensagens RECEBIDAS de uma
-- conversa (não há policy de UPDATE em messages — preferimos a RPC restrita a
-- uma única coluna/condição). Alimenta o badge de não lidas. Idempotente.

create or replace function public.mark_conversation_read(p_conversation_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.in_conversation(p_conversation_id) then
    raise exception 'Sem permissão';
  end if;
  update public.messages
    set read_at = now()
    where conversation_id = p_conversation_id
      and sender_id <> auth.uid()
      and read_at is null;
end; $$;
revoke all on function public.mark_conversation_read(uuid) from public;
grant execute on function public.mark_conversation_read(uuid) to authenticated;
