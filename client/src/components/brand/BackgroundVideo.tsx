import { useEffect, useRef, useState } from 'react'
import { useReducedMotion } from 'framer-motion'
import { EVENT_TYPE_IMAGES } from '@/utils/constants'
import { cn } from '@/utils/cn'

export const HERO_VIDEO = '/videos/hero-gfespaco.mp4'
export const HERO_POSTER = EVENT_TYPE_IMAGES.WEDDING

/**
 * Vídeo de fundo decorativo (mudo, em loop). Mostra o pôster enquanto carrega e
 * fica parado no pôster se o usuário pediu "reduzir movimento" ou se o vídeo falhar.
 * Retoma a reprodução quando a aba volta a ficar visível.
 */
export function BackgroundVideo({ className, src = HERO_VIDEO }: { className?: string; src?: string }) {
  const ref = useRef<HTMLVideoElement>(null)
  const reduce = useReducedMotion()
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    const el = ref.current
    if (!el || reduce) return
    const play = () => {
      el.play().catch(() => {})
    }
    play()
    const onVisible = () => document.visibilityState === 'visible' && play()
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [reduce])

  if (failed || reduce) {
    return <img src={HERO_POSTER} alt="" aria-hidden className={cn('h-full w-full object-cover', className)} />
  }
  return (
    <video
      ref={ref}
      className={cn('h-full w-full object-cover', className)}
      src={src}
      poster={HERO_POSTER}
      autoPlay
      muted
      loop
      playsInline
      preload="metadata"
      onError={() => setFailed(true)}
      aria-hidden
    />
  )
}
