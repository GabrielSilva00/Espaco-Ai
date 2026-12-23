import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { useReducedMotion } from 'framer-motion'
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

function moveHeroLogo(
  anchor: HTMLElement,
  artwork: HTMLElement,
  destination: HTMLElement,
  sectionBottom: number,
  dockAt: number,
) {
  const from = anchor.getBoundingClientRect()
  const to = destination.getBoundingClientRect()
  if (!from.width || !from.height) return

  const fromX = from.left + from.width / 2
  const fromY = from.top + from.height / 2
  const toX = to.left + to.width / 2
  const toY = to.top + to.height / 2
  const startY = Math.min(toY + 150, fromY + window.scrollY)
  const distance = Math.max(1, sectionBottom - fromY + startY - dockAt)
  const progress = Math.max(0, Math.min(1, (startY - fromY) / distance))
  const eased = progress * progress * (3 - 2 * progress)
  const x = (toX - fromX) * eased
  const y = progress === 0 ? 0 : startY + (toY - startY) * eased - fromY
  const finalScale = Math.min(to.width / from.width, to.height / from.height)
  const scale = 1 + (finalScale - 1) * eased

  artwork.style.transform = `translate3d(${x}px, ${y}px, 0) scale(${scale})`
  artwork.style.opacity = String(Math.min(1, (1 - progress) / 0.2))
}

/**
 * Barra superior fixa com contraste adaptado à seção que passa por trás:
 * no mobile mostra só logo + entrar/avatar (a navegação principal fica na tab bar).
 */
export function Navbar() {
  const { isAuthenticated, isHost, isAdmin, user, logout } = useAuth()
  const navigate = useNavigate()
  const unread = useUnreadMessages()
  const { pathname } = useLocation()
  const { installed, install } = useInstallStore()

  const headerRef = useRef<HTMLElement>(null)
  const logoRef = useRef<HTMLDivElement>(null)
  const reduceMotion = useReducedMotion()
  const [overDark, setOverDark] = useState(pathname === '/')
  const [homeHeroVisible, setHomeHeroVisible] = useState(pathname === '/')
  const overHero = pathname === '/' && homeHeroVisible

  useEffect(() => {
    const header = headerRef.current
    if (!header) return
    const sections = Array.from(document.querySelectorAll('[data-navbar-dark]'))
    const hero = pathname === '/' ? document.querySelector<HTMLElement>('[data-navbar-hero]') : null
    const anchor = hero?.querySelector<HTMLElement>('[data-hero-logo]')
    const artwork = anchor?.querySelector<HTMLElement>(':scope > div')
    const destination = logoRef.current
    let frame: number | undefined

    const updateTone = () => {
      frame = undefined
      const middle = header.clientHeight / 2
      const heroBottom = hero?.getBoundingClientRect().bottom ?? 0
      setHomeHeroVisible(heroBottom > middle)
      setOverDark(sections.some((section) => {
        const { top, bottom } = section.getBoundingClientRect()
        return top <= middle && bottom > middle
      }))
      if (!reduceMotion && anchor && artwork && destination) {
        moveHeroLogo(anchor, artwork, destination, heroBottom, middle)
      }
    }
    const scheduleUpdate = () => {
      if (frame === undefined) frame = requestAnimationFrame(updateTone)
    }

    const layout = new ResizeObserver(scheduleUpdate)
    layout.observe(document.body)
    updateTone()
    window.addEventListener('scroll', scheduleUpdate, { passive: true })
    window.addEventListener('resize', scheduleUpdate)
    return () => {
      if (frame !== undefined) cancelAnimationFrame(frame)
      layout.disconnect()
      window.removeEventListener('scroll', scheduleUpdate)
      window.removeEventListener('resize', scheduleUpdate)
      if (artwork) {
        artwork.style.removeProperty('transform')
        artwork.style.removeProperty('opacity')
      }
    }
  }, [pathname, reduceMotion])

  const links = [
    { to: '/buscar', label: 'Buscar espaços' },
    isHost
      ? { to: '/anfitriao/painel', label: 'Painel do anfitrião' }
      : { to: '/seja-anfitriao', label: 'Anunciar meu espaço' },
  ]

  return (
    <header ref={headerRef} className="fixed inset-x-0 top-0 z-40">
      {!overHero && (
        <div
          aria-hidden
          className={cn(
            'pointer-events-none absolute inset-0 backdrop-blur-xl transition-[background-color,backdrop-filter] duration-base ease-soft motion-safe:animate-fade-in',
            overDark ? 'bg-primary/50 backdrop-brightness-75' : 'bg-surface/65',
          )}
        />
      )}
      <div className={cn(
        'container-page relative flex h-16 items-center justify-between gap-3 lg:grid lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] lg:gap-4',
        overHero && '[text-shadow:0_1px_4px_#08172A]',
      )}>
        <div ref={logoRef} className="flex shrink-0 items-center lg:col-start-2 lg:row-start-1">
          <Logo light={overDark} className={overHero ? 'invisible' : 'motion-safe:animate-fade-in'} />
        </div>

        <nav aria-label="Principal" className="hidden items-center gap-1 md:flex lg:col-start-1 lg:row-start-1">
          {links.map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              className={({ isActive }) =>
                cn(
                  'whitespace-nowrap rounded-full px-3 py-2 lg:px-4 text-sm font-semibold transition-colors duration-fast',
                  overDark
                    ? 'text-white hover:bg-white/10'
                    : isActive
                      ? 'bg-surface-alt text-content'
                      : 'text-content hover:bg-surface-alt',
                )
              }
            >
              {l.label}
            </NavLink>
          ))}
        </nav>

        <div className="flex shrink-0 items-center gap-2 lg:col-start-3 lg:row-start-1 lg:justify-self-end">
          {isAuthenticated ? (
            <>
              <Link
                to="/mensagens"
                aria-label={unread > 0 ? `Mensagens (${unread} não lidas)` : 'Mensagens'}
                className={cn(
                  'relative hidden h-10 w-10 items-center justify-center rounded-full transition-colors duration-fast md:flex',
                  overDark ? 'text-white hover:bg-white/10' : 'text-content hover:bg-surface-alt',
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
                      overDark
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
              <LinkButton to="/entrar" variant="ghost" size="sm" className={overDark ? 'text-white hover:bg-white/10' : undefined}>
                Entrar
              </LinkButton>
              <LinkButton
                to="/cadastrar"
                size="sm"
                variant={overDark ? 'soft' : 'primary'}
                className={cn('hidden sm:inline-flex', overDark && 'bg-white text-content hover:bg-surface-alt', overHero && '[text-shadow:none]')}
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
