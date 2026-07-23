import { create } from 'zustand'
import type { User } from '@/types'
import { api, type LoginInput, type ProfileCompletionInput, type RegisterInput } from '@/services'
import { setPlatformFeeRate } from '@/utils/platformFee'

// 'incomplete' = há sessão (login social) mas o perfil de negócio ainda não existe.
type AuthStatus = 'loading' | 'authenticated' | 'guest' | 'incomplete'

interface AuthState {
  user: User | null
  status: AuthStatus
  init: () => Promise<void>
  login: (input: LoginInput) => Promise<User>
  register: (input: RegisterInput) => Promise<User>
  loginWithGoogle: () => Promise<void>
  completeProfile: (input: ProfileCompletionInput) => Promise<User>
  logout: () => Promise<void>
  updateProfile: (patch: Partial<User>) => Promise<void>
  sendEmailCode: () => Promise<void>
  confirmEmailCode: (code: string) => Promise<User>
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
    // A assinatura emite o estado atual imediatamente (cobre o boot e o retorno do OAuth).
    api.auth.onAuthChange(({ user, hasSession }) => {
      if (user) set({ user, status: 'authenticated' })
      else if (hasSession) set({ user: null, status: 'incomplete' })
      else set({ user: null, status: 'guest' })
    })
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
  async loginWithGoogle() {
    // Redireciona para o Google (Supabase). O estado é atualizado no retorno via onAuthChange.
    await api.auth.loginWithGoogle()
  },
  async completeProfile(input) {
    const user = await api.auth.completeProfile(input)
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
  async sendEmailCode() {
    await api.auth.sendEmailCode()
  },
  async confirmEmailCode(code) {
    const user = await api.auth.confirmEmailCode(code)
    set({ user, status: 'authenticated' })
    return user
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
