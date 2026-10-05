import { useEffect } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Heart } from 'lucide-react'
import { useAuth } from '@/hooks/useAuth'
import { useFavoritesStore } from '@/stores/favoritesStore'
import { cn } from '@/utils/cn'

interface FavoriteButtonProps {
  spaceId: string
  /** 'overlay' = ícone sobre a foto do card; 'button' = botão com rótulo (página do espaço). */
  variant?: 'overlay' | 'button'
}

export function FavoriteButton({ spaceId, variant = 'overlay' }: FavoriteButtonProps) {
  const { user } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const ids = useFavoritesStore((s) => s.ids)
  const load = useFavoritesStore((s) => s.load)
  const toggle = useFavoritesStore((s) => s.toggle)

  useEffect(() => {
    if (user) void load(user.id)
  }, [user, load])

  const active = ids.includes(spaceId)

  const handleClick = (e: React.MouseEvent) => {
    // O card inteiro é clicável (link esticado): o coração não pode navegar junto.
    e.preventDefault()
    e.stopPropagation()
    if (!user) {
      navigate('/entrar', { state: { from: { pathname: location.pathname } } })
      return
    }
    void toggle(user.id, spaceId)
  }

  if (variant === 'button') {
    return (
      <button
        type="button"
        onClick={handleClick}
        aria-label={active ? 'Remover dos favoritos' : 'Salvar nos favoritos'}
        aria-pressed={active}
        className={cn(
          'pressable inline-flex h-10 items-center gap-2 rounded-full px-3.5 text-sm font-semibold transition-colors duration-fast hover:bg-surface-alt',
          active ? 'text-error' : 'text-content-muted hover:text-content',
        )}
      >
        <Heart className={cn('h-4 w-4', active && 'fill-current')} />
        <span className="hidden sm:inline">{active ? 'Salvo' : 'Salvar'}</span>
      </button>
    )
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-label={active ? 'Remover dos favoritos' : 'Salvar nos favoritos'}
      aria-pressed={active}
      className="pressable absolute right-2.5 top-2.5 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-white/95 text-content transition-colors duration-fast hover:text-error"
    >
      <Heart className={cn('h-[18px] w-[18px]', active && 'fill-current text-error')} aria-hidden />
    </button>
  )
}
