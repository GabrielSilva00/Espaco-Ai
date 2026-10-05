import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import { Link } from 'react-router-dom'
import { cn } from '@/utils/cn'

/**
 * Menu suspenso acessível (Radix): setas, Esc, foco e aria-expanded prontos.
 * Uso: <Menu trigger={<button>…</button>}><MenuItem …/></Menu>
 */
export function Menu({
  trigger,
  children,
  align = 'end',
  className,
}: {
  trigger: React.ReactNode
  children: React.ReactNode
  align?: 'start' | 'center' | 'end'
  className?: string
}) {
  return (
    <DropdownMenu.Root modal={false}>
      <DropdownMenu.Trigger asChild>{trigger}</DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align={align}
          sideOffset={8}
          collisionPadding={12}
          className={cn(
            'z-50 min-w-[220px] origin-[var(--radix-dropdown-menu-content-transform-origin)] rounded-card border border-line bg-white p-1.5 shadow-modal',
            'data-[state=open]:animate-menu-in',
            className,
          )}
        >
          {children}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}

const itemClass =
  'flex w-full cursor-pointer select-none items-center gap-3 rounded-input px-3 py-2.5 text-sm font-medium text-content outline-none transition-colors duration-fast data-[highlighted]:bg-surface-alt'

interface MenuItemProps {
  icon?: React.ComponentType<{ className?: string }>
  children: React.ReactNode
  /** Navega para a rota (renderiza como link). */
  to?: string
  onSelect?: () => void
  danger?: boolean
}

export function MenuItem({ icon: Icon, children, to, onSelect, danger }: MenuItemProps) {
  const content = (
    <>
      {Icon && <Icon className="h-4 w-4 text-content-muted" aria-hidden />}
      {children}
    </>
  )
  if (to)
    return (
      <DropdownMenu.Item asChild className={cn(itemClass, danger && 'text-error')}>
        <Link to={to}>{content}</Link>
      </DropdownMenu.Item>
    )
  return (
    <DropdownMenu.Item onSelect={onSelect} className={cn(itemClass, danger && 'text-error')}>
      {content}
    </DropdownMenu.Item>
  )
}

export function MenuSeparator() {
  return <DropdownMenu.Separator className="my-1 h-px bg-line" />
}

export function MenuLabel({ children }: { children: React.ReactNode }) {
  return <DropdownMenu.Label className="px-3 pb-1 pt-2 text-xs font-semibold text-content-muted">{children}</DropdownMenu.Label>
}
