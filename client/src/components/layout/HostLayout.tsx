import { useState } from 'react'
import { NavLink, Outlet, Link, useNavigate } from 'react-router-dom'
import {
  CalendarDays,
  CreditCard,
  FileText,
  LayoutDashboard,
  LogOut,
  Wallet,
  Settings as SettingsIcon,
  Building2,
  ArrowLeft,
  Menu,
  X,
} from 'lucide-react'
import { Logo } from './Logo'
import { Avatar, Badge } from '@/components/ui'
import { useAuth } from '@/hooks/useAuth'
import { cn } from '@/utils/cn'

const menu = [
  { to: '/anfitriao/painel', label: 'Painel', icon: LayoutDashboard },
  { to: '/anfitriao/calendario', label: 'Calendário', icon: CalendarDays },
  { to: '/anfitriao/financeiro', label: 'Financeiro', icon: Wallet },
  { to: '/anfitriao/espacos', label: 'Meus espaços', icon: Building2 },
  { to: '/anfitriao/contratos', label: 'Contratos', icon: FileText },
  { to: '/anfitriao/link-pagamento', label: 'Link de pagamento', icon: CreditCard },
  { to: '/anfitriao/configuracoes', label: 'Configurações', icon: SettingsIcon },
]

export function HostLayout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [drawerOpen, setDrawerOpen] = useState(false)

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="p-5">
        <Logo />
      </div>
      <div className="mx-5 flex items-center gap-3 rounded-card border border-line p-3">
        <Avatar name={user?.name ?? ''} src={user?.avatar} />
        <div className="min-w-0">
          <p className="truncate text-sm font-medium">{user?.name}</p>
          <Badge tone="dark">Anfitrião</Badge>
        </div>
      </div>
      <nav className="mt-4 flex-1 space-y-1 px-3">
        {menu.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            onClick={() => setDrawerOpen(false)}
            className={({ isActive }) =>
              cn(
                'flex items-center gap-3 rounded-input px-3 py-2.5 text-sm font-medium transition-colors',
                isActive ? 'bg-primary text-white' : 'text-content hover:bg-surface-alt',
              )
            }
          >
            <Icon className="h-4 w-4" />
            {label}
          </NavLink>
        ))}
      </nav>
      <div className="m-3 space-y-1">
        <Link
          to="/"
          className="flex items-center gap-2 rounded-input px-3 py-2.5 text-sm text-content-muted hover:bg-surface-alt"
        >
          <ArrowLeft className="h-4 w-4" /> Voltar ao site
        </Link>
        <button
          onClick={async () => {
            await logout()
            navigate('/')
          }}
          className="flex w-full items-center gap-2 rounded-input px-3 py-2.5 text-sm text-content-muted hover:bg-surface-alt"
        >
          <LogOut className="h-4 w-4" /> Sair
        </button>
      </div>
    </div>
  )

  return (
    <div className="flex min-h-screen bg-surface">
      {/* Sidebar desktop */}
      <aside className="hidden w-64 flex-shrink-0 border-r border-line bg-white lg:block">
        <div className="sticky top-0 h-screen">{sidebar}</div>
      </aside>

      {/* Drawer mobile */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden"
          onKeyDown={(e) => e.key === 'Escape' && setDrawerOpen(false)}
        >
          <div className="absolute inset-0 bg-primary/50" onClick={() => setDrawerOpen(false)} />
          <div
            id="host-drawer"
            role="dialog"
            aria-modal="true"
            aria-label="Menu do anfitrião"
            className="absolute left-0 top-0 h-full w-72 bg-white"
          >
            <button
              onClick={() => setDrawerOpen(false)}
              className="absolute right-3 top-4 text-content-muted"
              aria-label="Fechar menu"
            >
              <X className="h-5 w-5" />
            </button>
            {sidebar}
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Topbar mobile */}
        <header className="flex items-center justify-between border-b border-line bg-white p-4 lg:hidden">
          <button
            onClick={() => setDrawerOpen(true)}
            aria-label="Abrir menu"
            aria-expanded={drawerOpen}
            aria-controls="host-drawer"
          >
            <Menu className="h-6 w-6" />
          </button>
          <Logo />
          <Avatar name={user?.name ?? ''} src={user?.avatar} size="sm" />
        </header>

        <main className="flex-1 p-5 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
