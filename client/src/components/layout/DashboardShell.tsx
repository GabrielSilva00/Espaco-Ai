import { useEffect, useState } from 'react'
import { NavLink, Outlet, Link, useLocation, useNavigate } from 'react-router-dom'
import * as Dialog from '@radix-ui/react-dialog'
import { motion, AnimatePresence } from 'framer-motion'
import { ArrowLeft, LogOut, Menu as MenuIcon, X } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { Logo } from './Logo'
import { Avatar } from '@/components/ui'
import { useAuth } from '@/hooks/useAuth'
import { cn } from '@/utils/cn'

export interface DashboardNavItem {
  to: string
  label: string
  icon: LucideIcon
}

interface DashboardShellProps {
  /** Nome do painel (ex.: "Anfitrião") — aparece sob o nome do usuário e no drawer. */
  roleLabel: string
  items: DashboardNavItem[]
}

const DRAWER = [0.32, 0.72, 0, 1] as const

/**
 * Casca compartilhada dos painéis (anfitrião e admin): sidebar fixa no desktop,
 * drawer acessível (Radix Dialog) no mobile e área de conteúdo com largura confortável.
 */
export function DashboardShell({ roleLabel, items }: DashboardShellProps) {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [drawerOpen, setDrawerOpen] = useState(false)

  // Fecha o drawer ao navegar e volta ao topo
  useEffect(() => {
    setDrawerOpen(false)
    window.scrollTo(0, 0)
  }, [pathname])

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="px-5 pb-4 pt-5">
        <Logo />
      </div>
      <div className="mx-3 flex items-center gap-3 rounded-card bg-surface-alt p-3">
        <Avatar name={user?.name ?? ''} src={user?.avatar} />
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{user?.name}</p>
          <p className="text-xs font-medium text-content-muted">{roleLabel}</p>
        </div>
      </div>
      <nav aria-label={`Menu do painel ${roleLabel.toLowerCase()}`} className="mt-4 flex-1 space-y-0.5 overflow-y-auto px-3">
        {items.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              cn(
                'flex min-h-[44px] items-center gap-3 rounded-full px-4 text-sm font-semibold transition-colors duration-fast',
                isActive ? 'bg-accent-soft text-accent-strong' : 'text-content-muted hover:bg-surface-alt hover:text-content',
              )
            }
          >
            <Icon className="h-[18px] w-[18px]" aria-hidden />
            {label}
          </NavLink>
        ))}
      </nav>
      <div className="space-y-0.5 border-t border-line p-3">
        <Link
          to="/"
          className="flex min-h-[44px] items-center gap-3 rounded-full px-4 text-sm font-semibold text-content-muted transition-colors duration-fast hover:bg-surface-alt hover:text-content"
        >
          <ArrowLeft className="h-[18px] w-[18px]" aria-hidden /> Voltar ao site
        </Link>
        <button
          type="button"
          onClick={async () => {
            await logout()
            navigate('/')
          }}
          className="flex min-h-[44px] w-full items-center gap-3 rounded-full px-4 text-sm font-semibold text-content-muted transition-colors duration-fast hover:bg-surface-alt hover:text-content"
        >
          <LogOut className="h-[18px] w-[18px]" aria-hidden /> Sair
        </button>
      </div>
    </div>
  )

  return (
    <div className="flex min-h-screen bg-surface">
      <a
        href="#painel-conteudo"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-full focus:bg-primary focus:px-4 focus:py-2 focus:text-white"
      >
        Pular para o conteúdo
      </a>

      {/* Sidebar desktop */}
      <aside className="hidden w-64 flex-shrink-0 border-r border-line bg-white lg:block">
        <div className="sticky top-0 h-screen">{sidebar}</div>
      </aside>

      {/* Drawer mobile */}
      <Dialog.Root open={drawerOpen} onOpenChange={setDrawerOpen}>
        <AnimatePresence>
          {drawerOpen && (
            <Dialog.Portal forceMount>
              <Dialog.Overlay asChild forceMount>
                <motion.div
                  className="fixed inset-0 z-50 bg-primary/40 lg:hidden"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.2 }}
                />
              </Dialog.Overlay>
              <Dialog.Content asChild forceMount aria-describedby={undefined}>
                <motion.div
                  initial={{ transform: 'translateX(-100%)' }}
                  animate={{ transform: 'translateX(0%)' }}
                  exit={{ transform: 'translateX(-100%)', transition: { duration: 0.2, ease: DRAWER } }}
                  transition={{ duration: 0.3, ease: DRAWER }}
                  className="fixed inset-y-0 left-0 z-50 w-[min(18rem,85vw)] bg-white shadow-modal lg:hidden"
                >
                  <Dialog.Title className="sr-only">Menu do painel</Dialog.Title>
                  <Dialog.Close
                    aria-label="Fechar menu"
                    className="absolute right-3 top-4 flex h-10 w-10 items-center justify-center rounded-full text-content-muted hover:bg-surface-alt"
                  >
                    <X className="h-5 w-5" aria-hidden />
                  </Dialog.Close>
                  {sidebar}
                </motion.div>
              </Dialog.Content>
            </Dialog.Portal>
          )}
        </AnimatePresence>
      </Dialog.Root>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Topbar mobile */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-line bg-white/95 px-3 backdrop-blur lg:hidden">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="Abrir menu"
            aria-expanded={drawerOpen}
            className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-surface-alt"
          >
            <MenuIcon className="h-6 w-6" aria-hidden />
          </button>
          <Logo />
          <Avatar name={user?.name ?? ''} src={user?.avatar} size="sm" className="mr-2" />
        </header>

        <main id="painel-conteudo" tabIndex={-1} className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 outline-none sm:px-6 lg:px-10 lg:py-10">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
