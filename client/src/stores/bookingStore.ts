import { create } from 'zustand'
import type { EventType, Space, SpacePeriod } from '@/types'

/** Rascunho de reserva compartilhado entre Detalhe → Checkout → Confirmação. */
export interface BookingDraft {
  space: Space
  eventType: EventType
  date: string
  /** Data final do intervalo (reservas de múltiplos dias). Ausente = 1 dia. */
  endDate?: string | null
  period: SpacePeriod
  guestsCount: number
}

interface BookingState {
  draft: BookingDraft | null
  setDraft: (draft: BookingDraft) => void
  clearDraft: () => void
}

export const useBookingStore = create<BookingState>((set) => ({
  draft: null,
  setDraft: (draft) => set({ draft }),
  clearDraft: () => set({ draft: null }),
}))
