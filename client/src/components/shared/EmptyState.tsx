import type { LucideIcon } from 'lucide-react'
import { cn } from '@/utils/cn'

interface EmptyStateProps {
  icon: LucideIcon
  title: string
  description?: string
  action?: React.ReactNode
  className?: string
}

export function EmptyState({ icon: Icon, title, description, action, className }: EmptyStateProps) {
  return (
    <div className={cn('flex flex-col items-center justify-center px-6 py-16 text-center', className)}>
      <span className="flex h-14 w-14 items-center justify-center rounded-full bg-surface-alt text-content-muted">
        <Icon className="h-6 w-6" />
      </span>
      <h3 className="mt-4 text-xl">{title}</h3>
      {description && <p className="mt-1 max-w-sm text-content-muted">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}
