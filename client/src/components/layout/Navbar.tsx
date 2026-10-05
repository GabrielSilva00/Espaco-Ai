import { Link, NavLink, useNavigate } from 'react-router-dom'
import {
  CalendarDays,
  Heart,
  LayoutDashboard,
  LogOut,
  MessageCircle,
  ShieldCheck,
  User as UserIcon,
} from 'lucide-react'
import { Logo } from './Logo'
import { Avatar, LinkButton, Menu, MenuItem, MenuLabel, MenuSeparator } from '@/components/ui'
import { useAuth } from '@/hooks/useAuth'
import { useUnreadMessages } from '@/hooks/useUnreadMessages'
import { cn } from '@/utils/cn'

/**
 * Barra superior única (mobile e desktop). Sólida, fixa e discreta:
 * no mobile mostra só logo + entrar/avatar (a navegação principal fica na tab bar).
 */
export function Navbar() {
  const { isAuthenticated, isHost, isAdmin, user, logout } = useAuth()
  const navigate = useNavigate()
  const unread = useUnreadMessages()

  const links = [
    { to: '/buscar', label: 'Buscar espaços' },
    isHost
      ? { to: '/anfitriao/painel', label: 'Painel do anfitrião' }
      : { to: '/seja-anfitriao', label: 'Anunciar meu espaço' },
  ]

  return (
    <header className="fixed inset-x-0 top-0 z-40 border-b border-line bg-surface/95 backdrop-blur supports-[backdrop-filter]:bg-surface/85">
      <div className="container-page flex h-16 items-center justify-between gap-4">
        <div className="flex items-center gap-8">
          <Logo />
          <nav aria-label="Principal" className="hidden items-center gap-1 md:flex">
            {links.map((l) => (
              <NavLink
                key={l.to}
                to={l.to}
                className={({ isActive }) =>
                  cn(
                    'rounded-full px-4 py-2 text-sm font-semibold transition-colors duration-fast',
                    isActive ? 'bg-surface-alt text-content' : 'text-content-muted hover:bg-surface-alt hover:text-content',
                  )
                }
              >
                {l.label}
              </NavLink>
            ))}
          </nav>
        </div>

        <div className="flex items-center gap-2">
          {isAuthenticated ? (
            <>
              <Link
                to="/mensagens"
                aria-label={unread > 0 ? `Mensagens (${unread} não lidas)` : 'Mensagens'}
                className="relative hidden h-10 w-10 items-center justify-center rounded-full text-content-muted transition-colors duration-fast hover:bg-surface-alt hover:text-content md:flex"
              >
                <MessageCircle className="h-5 w-5" aria-hidden />
                {unread > 0 && (
                  <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-error px-1 text-xs font-semibold leading-none text-white">
                    {unread > 9 ? '9+' : unread}
                  </span>
                )}
              </Link>
              <Menu
                trigger={
                  <button
                    type="button"
                    aria-label="Menu da conta"
                    className="flex items-center gap-2 rounded-full border border-line bg-white p-1 transition-colors duration-fast hover:border-content-muted md:pl-3"
                  >
                    <span className="hidden text-sm font-semibold md:inline">{user?.name.split(' ')[0]}</span>
                    <Avatar name={user?.name ?? ''} src={user?.avatar} size="sm" />
                  </button>
                }
              >
                <MenuLabel>{user?.email}</MenuLabel>
                <MenuItem to="/perfil" icon={UserIcon}>
                  Meu perfil
                </MenuItem>
                <MenuItem to="/minhas-reservas" icon={CalendarDays}>
                  Minhas reservas
                </MenuItem>
                <MenuItem to="/perfil?tab=favoritos" icon={Heart}>
                  Favoritos
                </MenuItem>
                <MenuItem to="/mensagens" icon={MessageCircle}>
                  Mensagens
                </MenuItem>
                {(isHost || isAdmin) && <MenuSeparator />}
                {isHost && (
                  <MenuItem to="/anfitriao/painel" icon={LayoutDashboard}>
                    Painel do anfitrião
                  </MenuItem>
                )}
                {isAdmin && (
                  <MenuItem to="/admin" icon={ShieldCheck}>
                    Painel do desenvolvedor
                  </MenuItem>
                )}
                <MenuSeparator />
                <MenuItem
                  icon={LogOut}
                  onSelect={async () => {
                    await logout()
                    navigate('/')
                  }}
                >
                  Sair
                </MenuItem>
              </Menu>
            </>
          ) : (
            <>
              <LinkButton to="/entrar" variant="ghost" size="sm">
                Entrar
              </LinkButton>
              <LinkButton to="/cadastrar" size="sm" className="hidden sm:inline-flex">
                Criar conta
              </LinkButton>
            </>
          )}
        </div>
      </div>
    </header>
  )
}
