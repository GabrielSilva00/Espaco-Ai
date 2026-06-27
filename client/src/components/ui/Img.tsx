import { useState } from 'react'
import { cn } from '@/utils/cn'

interface ImgProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  /** Semente determinística usada no fallback caso a imagem original falhe. */
  fallbackSeed?: string
}

/**
 * <img> com lazy loading e fallback resiliente: se a URL original (ex.: Unsplash)
 * falhar, troca por uma imagem determinística do picsum — evita imagem quebrada.
 */
export function Img({ src, alt = '', className, fallbackSeed, ...rest }: ImgProps) {
  const [failed, setFailed] = useState(false)
  const seed = encodeURIComponent(fallbackSeed ?? alt ?? 'espaco')
  const finalSrc = failed ? `https://picsum.photos/seed/${seed}/1200/800` : src

  return (
    <img
      src={finalSrc}
      alt={alt}
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
      className={cn('object-cover', className)}
      {...rest}
    />
  )
}
