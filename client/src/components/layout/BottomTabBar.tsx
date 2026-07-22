import { NavLink } from 'react-router-dom'
import { CalendarDays, Home, Search, MessageCircle, User } from 'lucide-react'
import { useUnreadMessages } from '@/hooks/useUnreadMessages'
import { cn } from '@/utils/cn'

const tabs = [
  { to: '/minhas-reservas', label: 'Reservas', icon: CalendarDays, end: false },
  { to: '/buscar', label: 'Buscar', icon: Search, end: false },
  { to: '/', label: 'Início', icon: Home, end: true },
  { to: '/perfil', label: 'Perfil', icon: User, end: false },
  { to: '/mensagens', label: 'Mensagens', icon: MessageCircle, end: false },
]

/** Bottom tab bar — navegação principal no mobile (substitui a navbar). */
export function BottomTabBar() {
  const unread = useUnreadMessages()
  return (
    <nav className="fixed bottom-0 left-0 right-0 z-40 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] md:hidden">
      <ul className="flex">
        {tabs.map(({ to, label, icon: Icon, end }) => (
          <li key={to} className="flex-1">
            <NavLink
              to={to}
              end={end}
              className={({ isActive }) =>
                cn(
                  'relative flex flex-col items-center gap-1 py-2 text-[10px] transition-colors',
                  // Ativo distinto por peso + barra superior, não só por cor (Nielsen #6).
                  isActive
                    ? 'font-semibold text-primary after:absolute after:inset-x-4 after:top-0 after:h-0.5 after:rounded-full after:bg-primary'
                    : 'text-content-muted',
                )
              }
            >
              <span className="relative">
                <Icon className="h-5 w-5" aria-hidden />
                {to === '/mensagens' && unread > 0 && (
                  <span className="absolute -right-2 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-error px-1 text-[10px] font-semibold text-white">
                    {unread > 9 ? '9+' : unread}
                  </span>
                )}
              </span>
              {label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}
