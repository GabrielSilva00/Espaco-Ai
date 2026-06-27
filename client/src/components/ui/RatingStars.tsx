import { Star } from 'lucide-react'
import { cn } from '@/utils/cn'

interface RatingStarsProps {
  rating: number
  count?: number
  size?: number
  className?: string
}

/** Estrela única + nota numérica (estilo Airbnb), opcional total de avaliações. */
export function RatingStars({ rating, count, size = 14, className }: RatingStarsProps) {
  return (
    <span className={cn('inline-flex items-center gap-1 text-sm text-content', className)}>
      <Star className="fill-accent text-accent" style={{ width: size, height: size }} aria-hidden />
      <span className="font-medium">{rating.toFixed(1)}</span>
      {count != null && <span className="text-content-muted">({count})</span>}
    </span>
  )
}
