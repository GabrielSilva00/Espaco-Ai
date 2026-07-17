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
}

export function Tabs({ tabs, active, onChange, className, wrap }: TabsProps) {
  return (
    <div
      className={cn(
        'flex gap-1 border-b border-line',
        wrap ? 'flex-wrap' : 'overflow-x-auto no-scrollbar',
        className,
      )}
      role="tablist"
    >
      {tabs.map((tab) => {
        const isActive = tab.value === active
        return (
          <button
            key={tab.value}
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(tab.value)}
            className={cn(
              '-mb-px whitespace-nowrap border-b-2 px-4 py-3 text-sm font-medium transition-colors',
              isActive
                ? 'border-primary text-primary'
                : 'border-transparent text-content-muted hover:text-content',
            )}
          >
            {tab.label}
          </button>
        )
      })}
    </div>
  )
}
