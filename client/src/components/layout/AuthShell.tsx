import { Suspense, useEffect } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { AuthLayout } from './AuthLayout'
import { Skeleton } from '@/components/ui'

const QUOTES: Record<string, string> = {
  '/entrar': 'Cada celebração merece o lugar certo.',
  '/cadastrar': 'Anuncie seu espaço ou encontre o lugar ideal, tudo em um só lugar.',
  '/esqueci-senha': 'A gente te ajuda a voltar rapidinho.',
}

const EASE = [0.23, 1, 0.32, 1] as const

/**
 * Layout de rota das telas de conta (entrar, cadastrar, esqueci a senha).
 * O fundo com vídeo fica montado e só o conteúdo do cartão troca, com um fade
 * curto — alternar entre "Entrar" e "Criar conta" não parece recarregar a página.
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
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={pathname}
          initial={{ opacity: 0, transform: 'translateY(6px)' }}
          animate={{ opacity: 1, transform: 'translateY(0px)' }}
          exit={{ opacity: 0, transition: { duration: 0.12 } }}
          transition={{ duration: 0.22, ease: EASE }}
        >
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
        </motion.div>
      </AnimatePresence>
    </AuthLayout>
  )
}
