import { Suspense, useEffect } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { AuthLayout } from './AuthLayout'
import { Skeleton } from '@/components/ui'

const QUOTES: Record<string, string> = {
  '/entrar': 'Cada celebração merece o lugar certo.',
  '/cadastrar': 'Anuncie seu espaço ou encontre o lugar ideal, tudo em um só lugar.',
  '/esqueci-senha': 'A gente te ajuda a voltar rapidinho.',
}

/**
 * Layout de rota das telas de conta (entrar, cadastrar, esqueci a senha).
 * O fundo com vídeo fica montado e só o conteúdo do cartão troca, na hora (sem
 * fade): alternar entre "Entrar" e "Criar conta" não pisca nem recarrega a página.
 */
export function AuthShell() {
  const { pathname } = useLocation()

  // Pré-carrega as telas vizinhas para a troca ser instantânea
  useEffect(() => {
    void import('@/pages/Login')
    void import('@/pages/Register')
    void import('@/pages/ForgotPassword')
  }, [])

  return (
    <AuthLayout quote={QUOTES[pathname]}>
      <Suspense
        fallback={
          <div className="space-y-4" role="status" aria-label="Carregando">
            <Skeleton className="h-12 w-full rounded-full" />
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </div>
        }
      >
        <Outlet />
      </Suspense>
    </AuthLayout>
  )
}
