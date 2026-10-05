import { cn } from '@/utils/cn'

/** Geometria da marca (viewBox 0 0 68 68): arco = a porta do espaço; ponto = a luz da festa. */
export const ARCH_PATH = 'M18 54V33a16 16 0 0 1 32 0v21'
export const LIGHT = { cx: 34, cy: 31, r: 4.5 }

interface BrandMarkProps {
  /** `light` = para fundos escuros (arco branco, luz dourada). */
  tone?: 'default' | 'light'
  className?: string
}

/** Símbolo da GFespaço (sem o nome). Decorativo: o texto acessível fica no `Logo`. */
export function BrandMark({ tone = 'default', className }: BrandMarkProps) {
  const arch = tone === 'light' ? '#FFFFFF' : '#3A2417'
  const light = tone === 'light' ? '#E2B486' : '#9E5C26'
  return (
    <svg viewBox="10 12 48 48" className={cn('h-8 w-8', className)} aria-hidden focusable="false">
      <path d={ARCH_PATH} stroke={arch} strokeWidth={6} strokeLinecap="round" fill="none" />
      <circle cx={LIGHT.cx} cy={LIGHT.cy} r={LIGHT.r} fill={light} />
    </svg>
  )
}
