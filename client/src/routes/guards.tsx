import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { FullPageSpinner } from '@/components/shared/FullPageSpinner'
import { useAuth } from '@/hooks/useAuth'

const FullScreenLoader = () => <FullPageSpinner />

/** Exige autenticação; redireciona para /entrar preservando o destino. */
export function ProtectedRoute({
  requireHost = false,
  requireAdmin = false,
}: {
  requireHost?: boolean
  requireAdmin?: boolean
}) {
  const { status, isAuthenticated, needsProfile, isHost, isAdmin } = useAuth()
  const location = useLocation()

  if (status === 'loading') return <FullScreenLoader />
  if (needsProfile) return <Navigate to="/completar-cadastro" replace />
  if (!isAuthenticated) return <Navigate to="/entrar" state={{ from: location }} replace />
  if (requireHost && !isHost) return <Navigate to="/seja-anfitriao" replace />
  if (requireAdmin && !isAdmin) return <Navigate to="/" replace />
  return <Outlet />
}

/**
 * Bloqueia rotas de visitante (login/cadastro) quando já autenticado. Uma sessão
 * pendente (cadastro social não finalizado) NÃO é redirecionada: quem volta ao
 * login ou ao cadastro precisa poder escolher outra conta. Quem acabou de voltar
 * do provedor passa por /auth/callback, que leva a /completar-cadastro.
 */
export function GuestRoute() {
  const { status, isAuthenticated, needsProfile } = useAuth()
  if (status === 'loading') return <FullScreenLoader />
  if (isAuthenticated) return <Navigate to="/" replace />
  // Login social sem perfil: termina o cadastro antes de qualquer tela de conta
  if (needsProfile) return <Navigate to="/completar-cadastro" replace />
  return <Outlet />
}

/** Libera a tela de completar cadastro apenas para quem tem sessão sem perfil. */
export function OnboardingRoute() {
  const { status, isAuthenticated, needsProfile } = useAuth()
  if (status === 'loading') return <FullScreenLoader />
  if (isAuthenticated) return <Navigate to="/" replace />
  if (!needsProfile) return <Navigate to="/entrar" replace />
  return <Outlet />
}
