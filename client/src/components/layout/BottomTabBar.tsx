import { NavLink } from 'react-router-dom'
import { CalendarDays, Home, LayoutDashboard, LogIn, MessageCircle, Search, User } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useAuth } from '@/hooks/useAuth'
import { useUnreadMessages } from '@/hooks/useUnreadMessages'
import { cn } from '@/utils/cn'

interface Tab {
  to: string
  label: string
  icon: LucideIcon
  end?: boolean
  badge?: number
}

/**
 * Tab bar — navegação principal no mobile. Ordem previsível (Início primeiro) e
 * itens que fazem sentido para o estado do usuário (visitante não vê "Reservas").
 */
export function BottomTabBar() {
  const { isAuthenticated, isHost } = useAuth()
  const unread = useUnreadMessages()

  const tabs: Tab[] = isAuthenticated
    ? [
        { to: '/', label: 'Início', icon: Home, end: true },
        { to: '/buscar', label: 'Buscar', icon: Search },
        { to: '/minhas-reservas', label: 'Reservas', icon: CalendarDays },
        { to: '/mensagens', label: 'Mensagens', icon: MessageCircle, badge: unread },
        isHost
          ? { to: '/anfitriao/painel', label: 'Painel', icon: LayoutDashboard }
          : { to: '/perfil', label: 'Perfil', icon: User },
      ]
    : [
        { to: '/', label: 'Início', icon: Home, end: true },
        { to: '/buscar', label: 'Buscar', icon: Search },
        { to: '/entrar', label: 'Entrar', icon: LogIn },
      ]

  return (
    <nav
      aria-label="Navegação principal"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <ul className="flex">
        {tabs.map(({ to, label, icon: Icon, end, badge }) => (
          <li key={to} className="flex-1">
            <NavLink
              to={to}
              end={end}
              className={({ isActive }) =>
                cn(
                  'flex min-h-[56px] flex-col items-center justify-center gap-1 text-xs transition-colors duration-fast',
                  // Ativo distinto por cor + peso + pílula no ícone (não só por cor)
                  isActive ? 'font-semibold text-accent' : 'font-medium text-content-muted',
                )
              }
            >
              {({ isActive }) => (
                <>
                  <span
                    className={cn(
                      'relative flex h-7 w-12 items-center justify-center rounded-full transition-colors duration-fast',
                      isActive && 'bg-accent-soft',
                    )}
                  >
                    <Icon className="h-5 w-5" aria-hidden />
                    {!!badge && badge > 0 && (
                      <span className="absolute -top-1 right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-error px-1 text-xs font-semibold leading-none text-white">
                        {badge > 9 ? '9+' : badge}
                      </span>
                    )}
                  </span>
                  {label}
                </>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}
