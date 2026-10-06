import { Building2, CalendarDays, CreditCard, FileText, LayoutDashboard, Settings, Users, Wallet } from 'lucide-react'
import { DashboardShell, type DashboardNavItem } from './DashboardShell'

const items: DashboardNavItem[] = [
  { to: '/anfitriao/painel', label: 'Painel', icon: LayoutDashboard },
  { to: '/anfitriao/calendario', label: 'Calendário', icon: CalendarDays },
  { to: '/anfitriao/espacos', label: 'Meus espaços', icon: Building2 },
  { to: '/anfitriao/clientes', label: 'Clientes', icon: Users },
  { to: '/anfitriao/financeiro', label: 'Financeiro', icon: Wallet },
  { to: '/anfitriao/contratos', label: 'Contratos', icon: FileText },
  { to: '/anfitriao/link-pagamento', label: 'Link de pagamento', icon: CreditCard },
  { to: '/anfitriao/configuracoes', label: 'Configurações', icon: Settings },
]

export function HostLayout() {
  return <DashboardShell roleLabel="Anfitrião" items={items} />
}
