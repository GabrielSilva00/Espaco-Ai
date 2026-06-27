import { useAuthStore, isHostRole } from '@/stores/authStore'

/** Acesso conveniente ao estado e ações de autenticação. */
export function useAuth() {
  const { user, status, login, register, logout, updateProfile } = useAuthStore()
  return {
    user,
    status,
    isAuthenticated: status === 'authenticated',
    isHost: isHostRole(user),
    login,
    register,
    logout,
    updateProfile,
  }
}
