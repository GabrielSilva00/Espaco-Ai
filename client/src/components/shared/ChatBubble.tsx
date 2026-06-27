import { formatTime } from '@/utils/format'
import { cn } from '@/utils/cn'

interface ChatBubbleProps {
  content: string
  createdAt: string
  mine: boolean
}

export function ChatBubble({ content, createdAt, mine }: ChatBubbleProps) {
  return (
    <div className={cn('flex', mine ? 'justify-end' : 'justify-start')}>
      <div
        className={cn(
          'max-w-[78%] rounded-modal px-3.5 py-2 text-sm',
          mine
            ? 'rounded-br-sm bg-primary text-white'
            : 'rounded-bl-sm border border-line bg-white text-content',
        )}
      >
        <p className="whitespace-pre-wrap">{content}</p>
        <span className={cn('mt-1 block text-right text-[10px]', mine ? 'text-white/60' : 'text-content-muted')}>
          {formatTime(createdAt)}
        </span>
      </div>
    </div>
  )
}
