import { Link, NavLink, useNavigate, useLocation } from 'react-router-dom'
import { CalendarDays, ChevronDown, Heart, LayoutDashboard, LogOut, MapPin, MessageCircle, Search, User as UserIcon } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Logo } from './Logo'
import { Avatar, Button } from '@/components/ui'
import { useAuth } from '@/hooks/useAuth'
import { useUnreadMessages } from '@/hooks/useUnreadMessages'
import { cn } from '@/utils/cn'
import { EVENT_TYPE_LABELS } from '@/utils/constants'

const navLinks = [
  { to: '/seja-anfitriao', label: 'Seja um anfitrião' },
]

const CITIES = ['São Paulo', 'Rio de Janeiro', 'Belo Horizonte', 'Curitiba', 'Porto Alegre', 'Salvador', 'Brasília', 'Fortaleza']

/** Navbar de desktop — fundo transparente no hero, sólido ao scrollar. */
export function Navbar() {
  const { isAuthenticated, isHost, user, logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [menuOpen, setMenuOpen] = useState(false)
  const unread = useUnreadMessages()
  const [scrolled, setScrolled] = useState(false)
  const isHome = location.pathname === '/'

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 60)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const transparent = isHome && !scrolled

  return (
    <header
      className={cn(
        'fixed top-0 inset-x-0 z-40 hidden md:block transition-all duration-300',
        transparent
          ? 'bg-transparent border-b border-transparent'
          : 'bg-white/90 backdrop-blur-lg border-b border-line shadow-sm',
      )}
    >
      <div className="container-page flex h-16 items-center justify-between">
        <div className="flex items-center gap-8">
          <Logo variant={transparent ? 'light' : 'default'} />
          <nav className="flex items-center gap-4">
            {/* Filtro Tipo de Evento */}
            <div className="relative group">
              <button
                className={cn(
                  'flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-medium transition-colors',
                  transparent
                    ? 'text-white/90 hover:bg-white/10'
                    : 'text-content-muted hover:bg-surface-alt',
                )}
              >
                Tipo de evento
                <ChevronDown className="h-3.5 w-3.5" />
              </button>
              <div className="invisible group-hover:visible opacity-0 group-hover:opacity-100 transition-all duration-200 absolute left-0 top-full pt-2 z-50">
                <div className="w-56 rounded-modal border border-line bg-white py-1 shadow-modal">
                  {Object.entries(EVENT_TYPE_LABELS).map(([key, label]) => (
                    <Link
                      key={key}
                      to={`/buscar?tipo=${key}`}
                      className="block px-4 py-2.5 text-sm text-content hover:bg-surface-alt transition-colors"
                    >
                      {label}
                    </Link>
                  ))}
                </div>
              </div>
            </div>

            {/* Filtro Cidade */}
            <div className="relative group">
              <button
                className={cn(
                  'flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-medium transition-colors',
                  transparent
                    ? 'text-white/90 hover:bg-white/10'
                    : 'text-content-muted hover:bg-surface-alt',
                )}
              >
                <MapPin className="h-3.5 w-3.5" />
                Cidade
                <ChevronDown className="h-3.5 w-3.5" />
              </button>
              <div className="invisible group-hover:visible opacity-0 group-hover:opacity-100 transition-all duration-200 absolute left-0 top-full pt-2 z-50">
                <div className="w-52 rounded-modal border border-line bg-white py-1 shadow-modal">
                  {CITIES.map((city) => (
                    <Link
                      key={city}
                      to={`/buscar?cidade=${city}`}
                      className="block px-4 py-2.5 text-sm text-content hover:bg-surface-alt transition-colors"
                    >
                      {city}
                    </Link>
                  ))}
                </div>
              </div>
            </div>

            {/* Nav links */}
            {navLinks
              .filter((l) => !(isHost && l.to === '/seja-anfitriao'))
              .map((l) => (
              <NavLink
                key={l.to}
                to={l.to}
                className={({ isActive }) =>
                  cn(
                    'text-sm font-medium transition-colors',
                    transparent
                      ? 'text-white/80 hover:text-white'
                      : 'text-content-muted hover:text-content',
                    isActive && (transparent ? 'text-white' : 'text-content'),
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
              <Link
                to="/buscar"
                className={cn(
                  'rounded-input p-2 transition-colors',
                  transparent ? 'text-white/80 hover:bg-white/10' : 'text-content-muted hover:bg-surface-alt',
                )}
                aria-label="Buscar"
              >
                <Search className="h-5 w-5" />
              </Link>
              <Link
                to="/mensagens"
                className={cn(
                  'relative rounded-input p-2 transition-colors',
                  transparent ? 'text-white/80 hover:bg-white/10' : 'text-content-muted hover:bg-surface-alt',
                )}
                aria-label="Mensagens"
              >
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
                  className={cn(
                    'flex items-center gap-2 rounded-full border p-1 pl-3 transition-colors',
                    transparent
                      ? 'border-white/20 text-white hover:bg-white/10'
                      : 'border-line hover:bg-surface-alt',
                  )}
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
            <Link to="/entrar">
              <Button variant={transparent ? 'ghost' : 'primary'} size="sm" className={transparent ? 'text-white border-white/30 hover:bg-white/10' : ''}>
                <UserIcon className="h-4 w-4" />
                Acessar conta
              </Button>
            </Link>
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
