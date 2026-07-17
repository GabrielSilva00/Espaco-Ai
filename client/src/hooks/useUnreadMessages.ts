import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { api } from '@/services'
import { useAuth } from '@/hooks/useAuth'

/**
 * Total de mensagens não lidas do usuário logado (badge dos menus).
 * Atualiza a cada 30s, ao trocar de rota e quando a janela recupera o foco.
 */
export function useUnreadMessages(): number {
  const { user } = useAuth()
  const location = useLocation()
  const [count, setCount] = useState(0)

  useEffect(() => {
    if (!user) {
      setCount(0)
      return
    }
    let cancelled = false
    const refresh = async () => {
      try {
        const total = await api.messages.unreadTotal(user.id)
        if (!cancelled) setCount(total)
      } catch {
        /* silencioso: o badge não deve quebrar a navegação */
      }
    }
    void refresh()
    const id = window.setInterval(refresh, 30_000)
    window.addEventListener('focus', refresh)
    return () => {
      cancelled = true
      window.clearInterval(id)
      window.removeEventListener('focus', refresh)
    }
  }, [user, location.pathname])

  return count
}
