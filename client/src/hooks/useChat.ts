import { useCallback, useEffect, useState } from 'react'
import type { Message } from '@/types'
import { api } from '@/services'

/**
 * Mensagens de uma conversa com envio e atualização em tempo real.
 * O realtime é fornecido pela camada de serviço (`api.messages.subscribe`):
 * no mock é simulado com auto-resposta; no Supabase usa Realtime.
 */
export function useChat(conversationId: string | null, currentUserId: string) {
  const [messages, setMessages] = useState<Message[]>([])
  const [loading, setLoading] = useState(false)

  const append = useCallback((msg: Message) => {
    setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]))
  }, [])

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
    const unsubscribe = api.messages.subscribe(conversationId, (msg) => {
      if (active) append(msg)
    })
    return () => {
      active = false
      unsubscribe()
    }
  }, [conversationId, append])

  const send = useCallback(
    async (content: string) => {
      if (!conversationId || !content.trim()) return
      const sent = await api.messages.send(conversationId, currentUserId, content.trim())
      append(sent)
    },
    [conversationId, currentUserId, append],
  )

  return { messages, loading, send }
}
