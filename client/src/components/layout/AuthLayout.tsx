import { Link } from 'react-router-dom'
import { Logo } from './Logo'
import { Img } from '@/components/ui'

interface AuthLayoutProps {
  children: React.ReactNode
  /** Frase exibida sobre a imagem lateral (desktop). */
  quote?: string
}

/** Split-screen: imagem de evento à esquerda, formulário à direita. */
export function AuthLayout({ children, quote }: AuthLayoutProps) {
  return (
    <div className="flex min-h-screen">
      <div className="relative hidden w-[45%] flex-shrink-0 lg:block">
        <Img
          src="https://images.unsplash.com/photo-1519225421980-715cb0215aed?auto=format&fit=crop&w=1200&q=80"
          alt="Espaço de evento ao entardecer"
          fallbackSeed="auth-cover"
          className="absolute inset-0 h-full w-full"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-primary/80 to-primary/20" />
        <div className="absolute inset-0 flex flex-col justify-between p-10 text-white">
          <Logo light />
          <p className="max-w-sm font-display text-2xl leading-snug">
            {quote ?? '“Cada celebração merece o cenário perfeito.”'}
          </p>
        </div>
      </div>

      <div className="flex flex-1 flex-col">
        <div className="border-b border-line p-5 lg:hidden">
          <Logo />
        </div>
        <div className="flex flex-1 items-center justify-center px-5 py-10">
          <div className="w-full max-w-md">{children}</div>
        </div>
        <div className="p-5 text-center text-xs text-content-muted">
          <Link to="/" className="hover:text-content">
            ← Voltar para o início
          </Link>
        </div>
      </div>
    </div>
  )
}
