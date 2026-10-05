import { Link } from 'react-router-dom'
import { Star } from 'lucide-react'
import type { Space } from '@/types'
import { Badge, Img } from '@/components/ui'
import { FavoriteButton } from '@/components/shared/FavoriteButton'
import { EVENT_TYPE_LABELS } from '@/utils/constants'
import { formatBRLShort } from '@/utils/format'
import { startingPrice } from '@/utils/pricing'
import { cn } from '@/utils/cn'

interface SpaceCardProps {
  space: Space
  /** Variante "feature" usa foto mais larga (destaques da home). */
  featured?: boolean
  /** Imagem quadrada — usada na visão em grade. */
  square?: boolean
  className?: string
}

/**
 * Card de espaço: foto protagonista, depois nome, local/capacidade e preço.
 * Sem caixa/borda — a foto arredondada já delimita o card (visual mais leve em grade).
 */
export function SpaceCard({ space, featured, square, className }: SpaceCardProps) {
  const cover = space.photos.find((p) => p.isCover) ?? space.photos[0]
  const eventLabel = space.eventTypes[0] ? EVENT_TYPE_LABELS[space.eventTypes[0]] : null
  return (
    <article className={cn('group relative flex flex-col gap-3', className)}>
      <div
        className={cn(
          'relative overflow-hidden rounded-card bg-surface-alt',
          featured ? 'aspect-[16/10]' : square ? 'aspect-square' : 'aspect-[4/3]',
        )}
      >
        <Img
          src={cover?.url}
          alt=""
          fallbackSeed={space.id}
          className="h-full w-full transition-transform duration-slow ease-soft [@media(hover:hover)]:group-hover:scale-[1.03]"
        />
        {eventLabel && (
          <div className="absolute left-3 top-3">
            <Badge tone="light">{eventLabel}</Badge>
          </div>
        )}
        {/* z-10: fica acima do link "esticado" e continua clicável */}
        <FavoriteButton spaceId={space.id} />
      </div>
      <div className="flex flex-col gap-1">
        <div className="flex items-start justify-between gap-3">
          <h3 className={cn('font-sans font-semibold leading-snug tracking-normal', featured ? 'text-lg' : 'text-base')}>
            {/* Link esticado: o card inteiro é clicável, mas só o nome é lido como link */}
            <Link
              to={`/espaco/${space.slug ?? space.id}`}
              className="after:absolute after:inset-0 after:content-[''] focus-visible:outline-none [&:focus-visible]:after:rounded-card [&:focus-visible]:after:outline [&:focus-visible]:after:outline-2 [&:focus-visible]:after:outline-offset-4 [&:focus-visible]:after:outline-focus"
            >
              {space.name}
            </Link>
          </h3>
          {space.reviewCount > 0 && (
            <span className="inline-flex flex-shrink-0 items-center gap-1 text-sm font-semibold">
              <Star className="h-3.5 w-3.5 fill-gold text-gold" aria-hidden />
              {space.rating.toFixed(1).replace('.', ',')}
              <span className="sr-only">de 5, {space.reviewCount} avaliações</span>
            </span>
          )}
        </div>
        <p className="text-sm text-content-muted">
          {space.city}, {space.state} · até {space.capacityStanding} pessoas
        </p>
        <p className="mt-1 text-base">
          <span className="font-bold">{formatBRLShort(startingPrice(space))}</span>
          <span className="text-content-muted"> / período</span>
        </p>
      </div>
    </article>
  )
}
