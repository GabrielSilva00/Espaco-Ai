import { Link } from 'react-router-dom'
import { MapPin } from 'lucide-react'
import type { Space } from '@/types'
import { Badge, Img, RatingStars } from '@/components/ui'
import { FavoriteButton } from '@/components/shared/FavoriteButton'
import { EVENT_TYPE_LABELS } from '@/utils/constants'
import { formatBRLShort } from '@/utils/format'
import { startingPrice } from '@/utils/pricing'
import { cn } from '@/utils/cn'

interface SpaceCardProps {
  space: Space
  /** Variante "feature" ocupa mais altura no grid magazine da home. */
  featured?: boolean
  /** Imagem quadrada — usada na visão em grade (evita cards estreitos). */
  square?: boolean
  className?: string
}

export function SpaceCard({ space, featured, square, className }: SpaceCardProps) {
  const cover = space.photos.find((p) => p.isCover) ?? space.photos[0]
  return (
    <Link
      to={`/espaco/${space.slug ?? space.id}`}
      aria-label={`${space.name} — ${space.city}, ${space.state}`}
      className={cn('card-base card-lift group block overflow-hidden', className)}
    >
      <div className={cn('relative overflow-hidden', featured ? 'aspect-[16/10]' : square ? 'aspect-square' : 'aspect-[4/3]')}>
        <Img
          src={cover?.url}
          alt={space.name}
          fallbackSeed={space.id}
          className="h-full w-full transition-transform duration-300 ease-soft group-hover:scale-[1.03]"
        />
        <div className="absolute left-3 top-3">
          <Badge tone="dark">{EVENT_TYPE_LABELS[space.eventTypes[0]]}</Badge>
        </div>
        <FavoriteButton spaceId={space.id} />
      </div>
      <div className="p-4">
        <div className="flex items-start justify-between gap-2">
          <h3 className={cn('font-display leading-tight', featured ? 'text-xl' : 'text-lg')}>
            {space.name}
          </h3>
          <RatingStars rating={space.rating} count={space.reviewCount} className="flex-shrink-0" />
        </div>
        <p className="mt-1 flex items-center gap-1 text-sm text-content-muted">
          <MapPin className="h-3.5 w-3.5" />
          {space.city}, {space.state}
        </p>
        <p className="mt-3 text-sm text-content-muted">
          até <span className="font-medium text-content">{space.capacityStanding}</span> convidados
        </p>
        <p className="mt-1 text-content">
          <span className="font-display text-xl font-semibold">
            {formatBRLShort(startingPrice(space))}
          </span>
          <span className="text-sm text-content-muted"> / período</span>
        </p>
      </div>
    </Link>
  )
}
