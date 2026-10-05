import { cn } from '@/utils/cn'

/** Placeholder de carregamento (não usar spinner genérico para conteúdo). */
export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn('animate-pulse rounded-card bg-surface-alt', className)} />
}

/** Espelha o layout do `SpaceCard` (foto + 3 linhas) para não haver salto ao carregar. */
export function SpaceCardSkeleton() {
  return (
    <div className="flex flex-col gap-3" role="status" aria-label="Carregando espaço">
      <Skeleton className="aspect-[4/3] w-full" />
      <div className="space-y-2">
        <Skeleton className="h-4 w-3/4 rounded-full" />
        <Skeleton className="h-3.5 w-1/2 rounded-full" />
        <Skeleton className="h-4 w-1/3 rounded-full" />
      </div>
    </div>
  )
}
