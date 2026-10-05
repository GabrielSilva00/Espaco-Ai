import { useRef } from 'react'
import { cn } from '@/utils/cn'

interface TabItem {
  value: string
  label: string
}

interface TabsProps {
  tabs: TabItem[]
  active: string
  onChange: (value: string) => void
  className?: string
  /** Quebra as abas em várias linhas em vez de rolar na horizontal (evita abas escondidas). */
  wrap?: boolean
  /** Rótulo acessível do grupo de abas. */
  label?: string
}

/**
 * Abas em pílula com navegação por teclado (setas, Home/End) e roving tabindex,
 * conforme o padrão WAI-ARIA de tabs com ativação automática.
 */
export function Tabs({ tabs, active, onChange, className, wrap, label }: TabsProps) {
  const refs = useRef<(HTMLButtonElement | null)[]>([])

  const onKeyDown = (e: React.KeyboardEvent, index: number) => {
    let next = -1
    if (e.key === 'ArrowRight') next = (index + 1) % tabs.length
    else if (e.key === 'ArrowLeft') next = (index - 1 + tabs.length) % tabs.length
    else if (e.key === 'Home') next = 0
    else if (e.key === 'End') next = tabs.length - 1
    if (next < 0) return
    e.preventDefault()
    refs.current[next]?.focus()
    onChange(tabs[next].value)
  }

  return (
    <div
      role="tablist"
      aria-label={label}
      className={cn('flex gap-2', wrap ? 'flex-wrap' : 'no-scrollbar -mx-1 overflow-x-auto px-1 py-1', className)}
    >
      {tabs.map((tab, i) => {
        const isActive = tab.value === active
        return (
          <button
            key={tab.value}
            ref={(el) => {
              refs.current[i] = el
            }}
            type="button"
            role="tab"
            aria-selected={isActive}
            tabIndex={isActive ? 0 : -1}
            onClick={() => onChange(tab.value)}
            onKeyDown={(e) => onKeyDown(e, i)}
            className={cn(
              'h-10 whitespace-nowrap rounded-full border-[1.5px] px-4 text-sm font-semibold transition-colors duration-fast ease-soft',
              isActive
                ? 'border-content bg-content text-white'
                : 'border-line bg-white text-content-muted hover:border-content-muted hover:text-content',
            )}
          >
            {tab.label}
          </button>
        )
      })}
    </div>
  )
}
