import { NavLink } from 'react-router-dom'
import { Home, Search, MessageCircle, User } from 'lucide-react'
import { cn } from '@/utils/cn'

const tabs = [
  { to: '/', label: 'Início', icon: Home, end: true },
  { to: '/buscar', label: 'Buscar', icon: Search, end: false },
  { to: '/mensagens', label: 'Mensagens', icon: MessageCircle, end: false },
  { to: '/perfil', label: 'Perfil', icon: User, end: false },
]

/** Bottom tab bar — navegação principal no mobile (substitui a navbar). */
export function BottomTabBar() {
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
                  'flex flex-col items-center gap-1 py-2.5 text-xs transition-colors',
                  isActive ? 'text-primary' : 'text-content-muted',
                )
              }
            >
              <Icon className="h-5 w-5" />
              {label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}
