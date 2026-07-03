import { create } from 'zustand'
import type { User } from '@/types'
import { api, type LoginInput, type RegisterInput } from '@/services'
import { setPlatformFeeRate } from '@/utils/platformFee'

type AuthStatus = 'loading' | 'authenticated' | 'guest'

interface AuthState {
  user: User | null
  status: AuthStatus
  init: () => Promise<void>
  login: (input: LoginInput) => Promise<User>
  register: (input: RegisterInput) => Promise<User>
  logout: () => Promise<void>
  updateProfile: (patch: Partial<User>) => Promise<void>
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  status: 'loading',
  async init() {
    // Carrega a taxa de serviço configurada pelo desenvolvedor (não bloqueia o boot em caso de erro).
    void api.settings
      .getPlatformSettings()
      .then((s) => setPlatformFeeRate(s.serviceFeeRate))
      .catch(() => {})
    const user = await api.auth.me()
    set({ user, status: user ? 'authenticated' : 'guest' })
  },
  async login(input) {
    const user = await api.auth.login(input)
    set({ user, status: 'authenticated' })
    return user
  },
  async register(input) {
    const user = await api.auth.register(input)
    set({ user, status: 'authenticated' })
    return user
  },
  async logout() {
    await api.auth.logout()
    set({ user: null, status: 'guest' })
  },
  async updateProfile(patch) {
    const user = await api.auth.updateProfile(patch)
    set({ user })
  },
}))

/** Verdadeiro quando o usuário atual pode acessar o painel de anfitrião. */
export function isHostRole(user: User | null): boolean {
  return user?.role === 'HOST' || user?.role === 'BOTH'
}

/** Verdadeiro quando o usuário atual tem acesso de desenvolvedor/administrador. */
export function isAdminRole(user: User | null): boolean {
  return user?.role === 'ADMIN'
}
