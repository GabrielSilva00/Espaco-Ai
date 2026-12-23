import { motion, useReducedMotion } from 'framer-motion'
import { ARCH_PATH, LIGHT } from './BrandMark'
import { cn } from '@/utils/cn'

const EASE_OUT = [0.23, 1, 0.32, 1] as const

/**
 * Abertura da marca (hero da Home): o arco é desenhado, a luz acende com um leve
 * brilho e o nome é revelado da esquerda para a direita. Toca uma vez ao montar;
 * com "reduzir movimento" aparece já pronto, sem animação.
 */
export function AnimatedLogo({ className }: { className?: string }) {
  const reduce = useReducedMotion()
  const t = (delay: number, duration: number) => (reduce ? { duration: 0 } : { delay, duration, ease: EASE_OUT })

  return (
    <div className={cn('flex flex-col items-center gap-4 sm:flex-row sm:gap-5', className)} role="img" aria-label="GFespaço, espaços para eventos">
      <svg viewBox="10 12 48 48" className="h-20 w-20 sm:h-24 sm:w-24" aria-hidden>
        <motion.path
          d={ARCH_PATH}
          stroke="#FFFFFF"
          strokeWidth={6}
          strokeLinecap="round"
          fill="none"
          initial={reduce ? false : { pathLength: 0, opacity: 0 }}
          animate={{ pathLength: 1, opacity: 1 }}
          transition={t(0.1, 1.1)}
        />
        {/* Halo da luz: expande e some uma única vez */}
        {!reduce && (
          <motion.circle
            cx={LIGHT.cx}
            cy={LIGHT.cy}
            r={LIGHT.r}
            className="fill-accent-light"
            style={{ transformOrigin: `${LIGHT.cx}px ${LIGHT.cy}px` }}
            initial={{ scale: 1, opacity: 0 }}
            animate={{ scale: [1, 3.2], opacity: [0.55, 0] }}
            transition={{ delay: 1.05, duration: 0.9, ease: EASE_OUT }}
          />
        )}
        <motion.circle
          cx={LIGHT.cx}
          cy={LIGHT.cy}
          r={LIGHT.r}
          className="fill-accent-light"
          style={{ transformOrigin: `${LIGHT.cx}px ${LIGHT.cy}px` }}
          initial={reduce ? false : { scale: 0.4, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={reduce ? { duration: 0 } : { delay: 0.95, type: 'spring', duration: 0.5, bounce: 0.35 }}
        />
      </svg>

      <div className="flex flex-col items-center leading-none sm:items-start">
        <motion.span
          className="font-display text-5xl font-extrabold tracking-[-0.03em] text-white sm:text-6xl"
          initial={reduce ? false : { clipPath: 'inset(0 100% 0 0)', opacity: 0 }}
          animate={{ clipPath: 'inset(0 0% 0 0)', opacity: 1 }}
          transition={t(0.55, 0.9)}
        >
          GFespaço
        </motion.span>
        <motion.span
          className="mt-2 text-xs font-semibold uppercase tracking-[0.22em] text-accent-light sm:text-sm"
          initial={reduce ? false : { opacity: 0, transform: 'translateY(6px)' }}
          animate={{ opacity: 1, transform: 'translateY(0px)' }}
          transition={t(1.25, 0.6)}
        >
          espaços para eventos
        </motion.span>
      </div>
    </div>
  )
}
