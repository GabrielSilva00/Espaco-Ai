import { useEffect, useState } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import {
  CalendarDays,
  Heart,
  LayoutDashboard,
  LogOut,
  Smartphone,
  MessageCircle,
  ShieldCheck,
  User as UserIcon,
} from 'lucide-react'
import { Logo } from './Logo'
import { Avatar, LinkButton, Menu, MenuItem, MenuLabel, MenuSeparator } from '@/components/ui'
import { useAuth } from '@/hooks/useAuth'
import { useUnreadMessages } from '@/hooks/useUnreadMessages'
import { useInstallStore } from '@/stores/installStore'
import { cn } from '@/utils/cn'

/**
 * Barra superior única (mobile e desktop). Sólida, fixa e discreta:
 * no mobile mostra só logo + entrar/avatar (a navegação principal fica na tab bar).
 */
export function Navbar() {
  const { isAuthenticated, isHost, isAdmin, user, logout } = useAuth()
  const navigate = useNavigate()
  const unread = useUnreadMessages()
  const { pathname } = useLocation()
  const { installed, install } = useInstallStore()

  // Na Home a barra fica transparente sobre o vídeo e ganha fundo ao rolar
  const [scrolled, setScrolled] = useState(false)
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])
  const overHero = pathname === '/' && !scrolled

  const links = [
    { to: '/buscar', label: 'Buscar espaços' },
    isHost
      ? { to: '/anfitriao/painel', label: 'Painel do anfitrião' }
      : { to: '/seja-anfitriao', label: 'Anunciar meu espaço' },
  ]

  return (
    <header className="fixed inset-x-0 top-0 z-40">
      {/* Fundo em camada própria: aparece/some com fade suave (opacidade, sem "pulo") */}
      <div
        aria-hidden
        className={cn(
          'absolute inset-0 border-b border-line bg-surface/90 backdrop-blur-md transition-opacity duration-500 ease-soft',
          overHero ? 'opacity-0' : 'opacity-100',
        )}
      />
      <div className="container-page relative flex h-16 items-center justify-between gap-4">
        <div className="flex items-center">
          {/* Sobre o vídeo da Home a marca já aparece grande no centro: a logo do menu some */}
          <div
            className={cn('transition-opacity duration-500 ease-soft', overHero && 'pointer-events-none opacity-0')}
            aria-hidden={overHero || undefined}
          >
            <Logo />
          </div>
        </div>

        {/* Links principais centralizados na barra (desktop) */}
        <nav aria-label="Principal" className="hidden items-center gap-1 md:flex lg:absolute lg:left-1/2 lg:top-1/2 lg:-translate-x-1/2 lg:-translate-y-1/2">
          {links.map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              className={({ isActive }) =>
                cn(
                  'whitespace-nowrap rounded-full px-3 py-2 lg:px-4 text-sm font-semibold transition-colors duration-fast',
                  overHero
                    ? 'text-white/90 hover:bg-white/10 hover:text-white'
                    : isActive
                      ? 'bg-surface-alt text-content'
                      : 'text-content-muted hover:bg-surface-alt hover:text-content',
                )
              }
            >
              {l.label}
            </NavLink>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          {isAuthenticated ? (
            <>
              <Link
                to="/mensagens"
                aria-label={unread > 0 ? `Mensagens (${unread} não lidas)` : 'Mensagens'}
                className={cn(
                  'relative hidden h-10 w-10 items-center justify-center rounded-full transition-colors duration-fast md:flex',
                  overHero ? 'text-white hover:bg-white/10' : 'text-content-muted hover:bg-surface-alt hover:text-content',
                )}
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
                    className={cn(
                      'flex items-center gap-2 rounded-full border p-1 transition-colors duration-fast md:pl-3',
                      overHero
                        ? 'border-white/40 bg-white/10 text-white hover:bg-white/20'
                        : 'border-line bg-white hover:border-content-muted',
                    )}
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
                {!installed && (
                  <MenuItem icon={Smartphone} onSelect={() => void install()}>
                    Baixar o app
                  </MenuItem>
                )}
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
              <LinkButton to="/entrar" variant="ghost" size="sm" className={overHero ? 'text-white hover:bg-white/10' : undefined}>
                Entrar
              </LinkButton>
              <LinkButton
                to="/cadastrar"
                size="sm"
                variant={overHero ? 'soft' : 'primary'}
                className={cn('hidden sm:inline-flex', overHero && 'bg-white text-content hover:bg-surface-alt')}
              >
                Criar conta
              </LinkButton>
            </>
          )}
        </div>
      </div>
    </header>
  )
}
