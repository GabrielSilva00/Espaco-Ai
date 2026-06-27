import { cn } from '@/utils/cn'

type Tone = 'neutral' | 'accent' | 'success' | 'error' | 'dark'

interface BadgeProps {
  children: React.ReactNode
  tone?: Tone
  className?: string
}

const tones: Record<Tone, string> = {
  // Fundo sutil, texto saturado — radius pequeno
  neutral: 'bg-content/5 text-content-muted',
  accent: 'bg-accent/15 text-accent-hover',
  success: 'bg-success/10 text-success',
  error: 'bg-error/10 text-error',
  dark: 'bg-primary text-white',
}

export function Badge({ children, tone = 'neutral', className }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-badge px-2 py-0.5 text-xs font-medium',
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  )
}
