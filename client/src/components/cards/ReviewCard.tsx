import type { Review } from '@/types'
import { Avatar, RatingStars } from '@/components/ui'
import { formatLongDate } from '@/utils/format'

export function ReviewCard({ review }: { review: Review }) {
  return (
    <div className="rounded-card border border-line bg-white p-5">
      <div className="flex items-center gap-3">
        <Avatar name={review.authorName} src={review.authorAvatar} size="md" />
        <div>
          <p className="font-medium text-content">{review.authorName}</p>
          <p className="text-xs text-content-muted">{formatLongDate(review.createdAt)}</p>
        </div>
        <RatingStars rating={review.rating} className="ml-auto" />
      </div>
      <p className="mt-3 text-content-muted">{review.comment}</p>
    </div>
  )
}
