import { create } from 'zustand'
import { api } from '@/services'

/**
 * Favoritos do usuário logado (coração nos cards e na página do espaço).
 * Toggle otimista: a UI muda na hora e reverte se o backend falhar.
 */
interface FavoritesState {
  ids: string[]
  /** Para qual usuário os ids foram carregados (evita recarga por card). */
  loadedFor: string | null
  load: (userId: string) => Promise<void>
  toggle: (userId: string, spaceId: string) => Promise<void>
  clear: () => void
}

export const useFavoritesStore = create<FavoritesState>((set, get) => ({
  ids: [],
  loadedFor: null,
  async load(userId) {
    if (get().loadedFor === userId) return
    set({ loadedFor: userId })
    try {
      const ids = await api.favorites.ids(userId)
      set({ ids })
    } catch {
      set({ loadedFor: null })
    }
  },
  async toggle(userId, spaceId) {
    const prev = get().ids
    const on = prev.includes(spaceId)
    set({ ids: on ? prev.filter((id) => id !== spaceId) : [...prev, spaceId] })
    try {
      await api.favorites.toggle(userId, spaceId)
    } catch {
      set({ ids: prev })
    }
  },
  clear() {
    set({ ids: [], loadedFor: null })
  },
}))
