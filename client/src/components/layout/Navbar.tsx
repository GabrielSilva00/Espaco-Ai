import { Link, NavLink, useNavigate } from 'react-router-dom'
import { CalendarDays, Heart, LayoutDashboard, LogOut, MessageCircle, Search, User as UserIcon } from 'lucide-react'
import { useState } from 'react'
import { Logo } from './Logo'
import { Avatar, Button } from '@/components/ui'
import { useAuth } from '@/hooks/useAuth'
import { useUnreadMessages } from '@/hooks/useUnreadMessages'
import { cn } from '@/utils/cn'

const navLinks = [
  { to: '/buscar', label: 'Buscar espaços' },
  { to: '/seja-anfitriao', label: 'Seja um anfitrião' },
]

/** Navbar de desktop — fundo branco sólido + borda inferior sutil (sem blur). */
export function Navbar() {
  const { isAuthenticated, isHost, user, logout } = useAuth()
  const navigate = useNavigate()
  const [menuOpen, setMenuOpen] = useState(false)
  const unread = useUnreadMessages()

  return (
    <header className="sticky top-0 z-40 hidden border-b border-line bg-white md:block">
      <div className="container-page flex h-16 items-center justify-between">
        <div className="flex items-center gap-8">
          <Logo />
          <nav className="flex items-center gap-6">
            {navLinks
              .filter((l) => !(isHost && l.to === '/seja-anfitriao'))
              .map((l) => (
              <NavLink
                key={l.to}
                to={l.to}
                className={({ isActive }) =>
                  cn(
                    'text-sm font-medium text-content-muted transition-colors hover:text-content',
                    isActive && 'text-content',
                  )
                }
              >
                {l.label}
              </NavLink>
            ))}
          </nav>
        </div>

        <div className="flex items-center gap-3">
          {isAuthenticated ? (
            <>
              <Link to="/buscar" className="rounded-input p-2 text-content-muted hover:bg-surface-alt" aria-label="Buscar">
                <Search className="h-5 w-5" />
              </Link>
              <Link to="/mensagens" className="relative rounded-input p-2 text-content-muted hover:bg-surface-alt" aria-label="Mensagens">
                <MessageCircle className="h-5 w-5" />
                {unread > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-error px-1 text-[10px] font-semibold text-white">
                    {unread > 9 ? '9+' : unread}
                  </span>
                )}
              </Link>
              <div className="relative">
                <button
                  onClick={() => setMenuOpen((o) => !o)}
                  className="flex items-center gap-2 rounded-full border border-line p-1 pl-3 transition-colors hover:bg-surface-alt"
                >
                  <span className="text-sm font-medium">{user?.name.split(' ')[0]}</span>
                  <Avatar name={user?.name ?? ''} src={user?.avatar} size="sm" />
                </button>
                {menuOpen && (
                  <>
                    <div className="fixed inset-0 z-10" onClick={() => setMenuOpen(false)} />
                    <div className="absolute right-0 z-20 mt-2 w-56 overflow-hidden rounded-modal border border-line bg-white py-1 shadow-modal">
                      <MenuLink to="/perfil" icon={<UserIcon className="h-4 w-4" />} onClick={() => setMenuOpen(false)}>
                        Meu perfil
                      </MenuLink>
                      <MenuLink to="/minhas-reservas" icon={<CalendarDays className="h-4 w-4" />} onClick={() => setMenuOpen(false)}>
                        Minhas reservas
                      </MenuLink>
                      <MenuLink to="/perfil?tab=favoritos" icon={<Heart className="h-4 w-4" />} onClick={() => setMenuOpen(false)}>
                        Favoritos
                      </MenuLink>
                      {isHost && (
                        <MenuLink to="/anfitriao/painel" icon={<LayoutDashboard className="h-4 w-4" />} onClick={() => setMenuOpen(false)}>
                          Painel do anfitrião
                        </MenuLink>
                      )}
                      <button
                        onClick={async () => {
                          await logout()
                          setMenuOpen(false)
                          navigate('/')
                        }}
                        className="flex w-full items-center gap-2 px-4 py-2.5 text-left text-sm text-content hover:bg-surface-alt"
                      >
                        <LogOut className="h-4 w-4" /> Sair
                      </button>
                    </div>
                  </>
                )}
              </div>
            </>
          ) : (
            <>
              <Link to="/entrar">
                <Button variant="ghost" size="sm">
                  Entrar
                </Button>
              </Link>
              <Link to="/cadastrar">
                <Button size="sm">Criar conta</Button>
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  )
}

function MenuLink({
  to,
  icon,
  children,
  onClick,
}: {
  to: string
  icon: React.ReactNode
  children: React.ReactNode
  onClick: () => void
}) {
  return (
    <Link
      to={to}
      onClick={onClick}
      className="flex items-center gap-2 px-4 py-2.5 text-sm text-content hover:bg-surface-alt"
    >
      {icon}
      {children}
    </Link>
  )
}
