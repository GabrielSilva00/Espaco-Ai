import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { Logo } from './Logo'
import { BackgroundVideo } from '@/components/brand/BackgroundVideo'

interface AuthLayoutProps {
  children: React.ReactNode
  /** Frase exibida sobre a imagem lateral (desktop). */
  quote?: string
}

/** Tela dividida: formulário à esquerda (foco) e foto de evento à direita (desktop). */
export function AuthLayout({ children, quote }: AuthLayoutProps) {
  return (
    <div className="flex min-h-screen bg-surface">
      <div className="flex flex-1 flex-col">
        <header className="flex h-16 items-center justify-between px-5 sm:px-8">
          <Logo />
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-content-muted transition-colors duration-fast hover:text-content"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden /> Voltar ao site
          </Link>
        </header>
        <main className="flex flex-1 items-center justify-center px-5 py-10">
          <div className="w-full max-w-md">{children}</div>
        </main>
      </div>

      <div className="relative hidden w-[44%] flex-shrink-0 p-4 lg:block">
        <div className="relative h-full overflow-hidden rounded-modal bg-primary">
          {/* Mesmo vídeo da Home, mais transparente sobre o marrom da marca */}
          <BackgroundVideo className="absolute inset-0 opacity-50" />
          <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-primary/90 to-transparent" />
          <div className="absolute left-10 top-10">
            <Logo light tagline />
          </div>
          <p className="absolute inset-x-0 bottom-0 max-w-md p-10 font-display text-2xl font-semibold leading-snug text-white">
            {quote ?? 'Cada celebração merece o lugar certo.'}
          </p>
        </div>
      </div>
    </div>
  )
}
