import { cn } from '@/utils/cn'

type Tone = 'neutral' | 'accent' | 'success' | 'warning' | 'error' | 'dark' | 'light'

interface BadgeProps {
  children: React.ReactNode
  tone?: Tone
  className?: string
}

const tones: Record<Tone, string> = {
  // Fundo sutil + texto escuro do mesmo matiz (todos AA)
  neutral: 'bg-surface-alt text-content-muted',
  accent: 'bg-accent-soft text-accent-strong',
  success: 'bg-success-soft text-success',
  warning: 'bg-warning-soft text-warning',
  error: 'bg-error-soft text-error',
  dark: 'bg-primary text-white',
  // Sobre fotos: fundo branco sólido para legibilidade
  light: 'bg-white text-content',
}

export function Badge({ children, tone = 'neutral', className }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 whitespace-nowrap rounded-badge px-2.5 py-1 text-xs font-semibold',
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  )
}
