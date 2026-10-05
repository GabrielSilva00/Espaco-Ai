import type { LucideIcon } from 'lucide-react'
import { cn } from '@/utils/cn'

interface StatCardProps {
  label: string
  value: React.ReactNode
  icon?: LucideIcon
  /** Texto de apoio abaixo do valor (ex.: "+12% vs. mês passado"). */
  hint?: React.ReactNode
  className?: string
}

/** Indicador numérico (KPI) — usado no painel, perfil público e onboarding. */
export function StatCard({ label, value, icon: Icon, hint, className }: StatCardProps) {
  return (
    <div className={cn('rounded-card border border-line bg-white p-5', className)}>
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-semibold text-content-muted">{label}</p>
        {Icon && (
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-accent-soft text-accent-strong">
            <Icon className="h-4 w-4" aria-hidden />
          </span>
        )}
      </div>
      <p className="mt-2 font-display text-2xl font-semibold tabular-nums">{value}</p>
      {hint && <p className="mt-1 text-sm text-content-muted">{hint}</p>}
    </div>
  )
}
