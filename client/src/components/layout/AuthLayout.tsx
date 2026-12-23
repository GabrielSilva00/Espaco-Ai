import { Link } from 'react-router-dom'
import { ArrowLeft, FileText, ShieldCheck, Wallet } from 'lucide-react'
import { Logo } from './Logo'
import { BackgroundVideo } from '@/components/brand/BackgroundVideo'

interface AuthLayoutProps {
  children: React.ReactNode
  /** Frase de destaque ao lado do formulário (desktop). */
  quote?: string
}

const BENEFITS = [
  { icon: Wallet, text: 'Preço total antes de reservar, sem taxa surpresa' },
  { icon: ShieldCheck, text: 'Pagamento protegido pela plataforma' },
  { icon: FileText, text: 'Contrato digital em cada reserva' },
]

/**
 * Telas de conta (entrar, cadastro, recuperar senha): vídeo da marca ocupando a
 * tela, com véu azul-marinho, e o formulário num cartão sólido — legível e em foco.
 */
export function AuthLayout({ children, quote }: AuthLayoutProps) {
  return (
    <div className="relative isolate min-h-screen overflow-hidden bg-primary">
      <div className="fixed inset-0 -z-10">
        <BackgroundVideo className="opacity-50" />
        <div className="absolute inset-0 bg-gradient-to-br from-primary/90 via-primary/70 to-primary/50" />
      </div>

      <header className="container-page flex h-20 items-center justify-between">
        <Logo light tagline />
        <Link
          to="/"
          className="inline-flex h-10 items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-white/85 transition-colors duration-fast hover:bg-white/10 hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden /> <span className="hidden sm:inline">Voltar ao site</span>
          <span className="sm:hidden">Voltar</span>
        </Link>
      </header>

      {/* No desktop as colunas alinham pelo topo (não pelo centro): ao trocar de
          "Entrar" para "Criar conta" o cartão só cresce para baixo, sem pular. O
          padding superior mantém o cartão de login centralizado na tela. */}
      <div className="container-page grid min-h-[calc(100vh-5rem)] items-center gap-12 pb-12 pt-2 lg:grid-cols-[1fr_440px] lg:items-start lg:gap-20 lg:pt-[max(1.5rem,calc(50vh-21rem))]">
        {/* Mensagem da marca (desktop) */}
        <div className="hidden text-white lg:block lg:pt-24">
          <p className="max-w-lg font-display text-4xl font-bold leading-[1.1] tracking-[-0.02em]">
            {quote ? quote.replace(/[“”"]/g, '') : 'Cada celebração merece o lugar certo.'}
          </p>
          <ul className="mt-10 space-y-4">
            {BENEFITS.map((b) => (
              <li key={b.text} className="flex items-center gap-3 text-md text-white/90">
                <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-white/10 text-accent-light">
                  <b.icon className="h-5 w-5" aria-hidden />
                </span>
                {b.text}
              </li>
            ))}
          </ul>
        </div>

        <main className="w-full rounded-modal bg-white p-6 shadow-modal sm:p-9 lg:justify-self-end">{children}</main>
      </div>
    </div>
  )
}
