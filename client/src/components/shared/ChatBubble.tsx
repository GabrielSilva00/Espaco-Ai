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
          'max-w-[78%] rounded-[20px] px-4 py-2.5 text-base',
          mine
            ? 'rounded-br-md bg-primary text-white'
            : 'rounded-bl-md border border-line bg-white text-content',
        )}
      >
        <p className="whitespace-pre-wrap">{content}</p>
        <span className={cn('mt-1 block text-right text-xs', mine ? 'text-white/75' : 'text-content-muted')}>
          {formatTime(createdAt)}
        </span>
      </div>
    </div>
  )
}
