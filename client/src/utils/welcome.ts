import type { Booking, HostWelcomeStatus, Space } from '@/types'

/**
 * Oferta de boas-vindas ao anfitrião: as primeiras reservas sem taxa de serviço.
 * Espelha `_host_welcome_status` (migration 0048): o banco é a fonte da verdade
 * em produção; esta versão serve o modo demonstração e a exibição.
 */
export const WELCOME_PENDING_HOURS = 48

/** A reserva isenta ainda ocupa uma vaga da oferta? */
export function holdsWelcomeSlot(b: Booking, now = Date.now()): boolean {
  if (!b.feeWaived || b.status === 'CANCELLED') return false
  if (b.isManual) return !!b.isPaid || !!b.paymentLinkToken
  if (b.status === 'CONFIRMED' || b.status === 'COMPLETED') return true
  // Checkout abandonado devolve a vaga depois de 48 h
  return now - new Date(b.createdAt).getTime() < WELCOME_PENDING_HOURS * 3_600_000
}

export function welcomeStatus(args: {
  hostSpaces: Pick<Space, 'id' | 'createdAt'>[]
  bookings: Booking[]
  quota: number
  months: number
  now?: Date
}): HostWelcomeStatus {
  const now = args.now ?? new Date()
  // months = 0: oferta sem prazo. Com prazo, conta a partir do primeiro anúncio.
  let until: Date | null = null
  if (args.months > 0) {
    const firstListing = args.hostSpaces.reduce<string | null>(
      (min, s) => (!min || s.createdAt < min ? s.createdAt : min),
      null,
    )
    until = new Date(firstListing ?? now.toISOString())
    until.setMonth(until.getMonth() + args.months)
  }
  const spaceIds = new Set(args.hostSpaces.map((s) => s.id))
  const used = args.bookings.filter((b) => spaceIds.has(b.spaceId) && holdsWelcomeSlot(b, now.getTime())).length
  const remaining = until && now > until ? 0 : Math.max(args.quota - used, 0)
  return { quota: args.quota, used, remaining, validUntil: until?.toISOString() ?? null }
}
