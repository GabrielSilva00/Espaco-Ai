import { useAuthStore, isHostRole, isAdminRole } from '@/stores/authStore'

/** Acesso conveniente ao estado e ações de autenticação. */
export function useAuth() {
  const { user, status, login, register, loginWithGoogle, completeProfile, logout, updateProfile } =
    useAuthStore()
  return {
    user,
    status,
    isAuthenticated: status === 'authenticated',
    needsProfile: status === 'incomplete',
    isHost: isHostRole(user),
    isAdmin: isAdminRole(user),
    login,
    register,
    loginWithGoogle,
    completeProfile,
    logout,
    updateProfile,
  }
}
