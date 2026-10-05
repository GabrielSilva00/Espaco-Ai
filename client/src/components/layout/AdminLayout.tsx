import { Code2, Mail, Percent, Phone, Share2, Users } from 'lucide-react'
import { DashboardShell, type DashboardNavItem } from './DashboardShell'

const items: DashboardNavItem[] = [
  { to: '/admin/anfitrioes', label: 'Anfitriões', icon: Users },
  { to: '/admin/contato', label: 'Contato do site', icon: Phone },
  { to: '/admin/redes-sociais', label: 'Redes sociais', icon: Share2 },
  { to: '/admin/taxa', label: 'Taxa de serviço', icon: Percent },
  { to: '/admin/email', label: 'E-mail (SMTP)', icon: Mail },
  { to: '/admin/desenvolvedor', label: 'Desenvolvedor', icon: Code2 },
]

export function AdminLayout() {
  return <DashboardShell roleLabel="Desenvolvedor" items={items} />
}
