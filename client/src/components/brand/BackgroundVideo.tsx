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
export function BackgroundVideo({
  className,
  src = HERO_VIDEO,
  introDurationMs = 0,
}: {
  className?: string
  src?: string
  introDurationMs?: number
}) {
  const ref = useRef<HTMLVideoElement>(null)
  const reduce = useReducedMotion()
  const [failed, setFailed] = useState(false)
  const [posterReady, setPosterReady] = useState(false)
  const [playing, setPlaying] = useState(false)
  const hasIntro = introDurationMs > 0

  useEffect(() => {
    const el = ref.current
    if (!el || reduce || (hasIntro && !posterReady)) return
    let started = false
    const play = () => {
      el.play().catch(() => {})
    }
    const start = () => {
      started = true
      play()
    }
    const timer = hasIntro ? window.setTimeout(start, introDurationMs) : undefined
    if (!hasIntro) start()
    const onVisible = () => {
      if (started && document.visibilityState === 'visible') play()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [failed, hasIntro, introDurationMs, posterReady, reduce])

  if (failed || reduce) {
    return <img src={HERO_POSTER} alt="" aria-hidden className={cn('h-full w-full object-cover', className)} />
  }
  return (
    <>
      <video
        ref={ref}
        className={cn('h-full w-full object-cover', className)}
        src={src}
        poster={HERO_POSTER}
        autoPlay={!hasIntro}
        muted
        loop
        playsInline
        preload={hasIntro ? 'auto' : 'metadata'}
        onPlaying={hasIntro ? () => setPlaying(true) : undefined}
        onError={() => setFailed(true)}
        aria-hidden
      />
      {hasIntro && (
        <img
          alt=""
          aria-hidden
          src={HERO_POSTER}
          onLoad={() => setPosterReady(true)}
          onError={() => setPosterReady(true)}
          className={cn(
            'pointer-events-none absolute inset-0 h-full w-full object-cover transition-opacity duration-500',
            playing ? 'opacity-0' : 'opacity-100',
            className,
          )}
        />
      )}
    </>
  )
}
