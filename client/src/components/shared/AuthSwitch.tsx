import { Link, useLocation } from 'react-router-dom'
import { cn } from '@/utils/cn'

/** Alternador "Entrar | Criar conta" no topo do cartão de autenticação. Preserva o destino pós-login. */
export function AuthSwitch({ active }: { active: 'entrar' | 'cadastrar' }) {
  const { state } = useLocation()
  const item = (key: 'entrar' | 'cadastrar', label: string) => (
    <Link
      to={`/${key}`}
      state={state}
      replace
      aria-current={active === key ? 'page' : undefined}
      className={cn(
        'flex h-10 flex-1 items-center justify-center rounded-full text-sm font-semibold transition-colors duration-fast',
        active === key ? 'bg-white text-content shadow-lift' : 'text-content-muted hover:text-content',
      )}
    >
      {label}
    </Link>
  )
  return (
    <nav aria-label="Conta" className="flex rounded-full bg-surface-alt p-1">
      {item('entrar', 'Entrar')}
      {item('cadastrar', 'Criar conta')}
    </nav>
  )
}
