import { useCallback, useEffect, useState } from 'react'
import type { Message } from '@/types'
import { api } from '@/services'

const AUTO_REPLIES = [
  'Claro! Posso te ajudar com isso.',
  'Ótimo, vou verificar a disponibilidade e te retorno.',
  'Perfeito! Qualquer dúvida estou à disposição.',
  'Posso agendar uma visita para você conhecer o espaço.',
]

/**
 * Mensagens de uma conversa com envio otimista e auto-resposta simulada.
 * Na Fase 8, o polling/auto-reply é substituído por Supabase Realtime.
 */
export function useChat(conversationId: string | null, currentUserId: string, hostId: string) {
  const [messages, setMessages] = useState<Message[]>([])
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!conversationId) {
      setMessages([])
      return
    }
    setLoading(true)
    let active = true
    api.messages.messages(conversationId).then((data) => {
      if (active) {
        setMessages(data)
        setLoading(false)
      }
    })
    return () => {
      active = false
    }
  }, [conversationId])

  const send = useCallback(
    async (content: string) => {
      if (!conversationId || !content.trim()) return
      const sent = await api.messages.send(conversationId, currentUserId, content.trim())
      setMessages((prev) => [...prev, sent])

      // Auto-resposta do anfitrião (simulação de realtime)
      window.setTimeout(async () => {
        const reply = AUTO_REPLIES[Math.floor(Math.random() * AUTO_REPLIES.length)]
        const replyMsg = await api.messages.send(conversationId, hostId, reply)
        setMessages((prev) => [...prev, replyMsg])
      }, 1500)
    },
    [conversationId, currentUserId, hostId],
  )

  return { messages, loading, send }
}
