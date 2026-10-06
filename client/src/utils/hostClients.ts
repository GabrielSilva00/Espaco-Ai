import type { Booking } from '@/types'

/** Cliente do anfitrião: quem já alugou algum dos seus espaços (plataforma ou aluguel manual). */
export interface HostClient {
  /** clientId (plataforma) ou chave derivada do contato (manual). */
  key: string
  source: 'platform' | 'manual'
  /** Só na plataforma: id do perfil, para buscar nome/avatar públicos. */
  userId: string | null
  /** Nome digitado pelo anfitrião (manual). Na plataforma vem do perfil. */
  name: string | null
  phone: string | null
  email: string | null
  bookingsCount: number
  totalSpent: number
  /** Data do evento mais recente (yyyy-MM-dd). */
  lastEventDate: string
  firstEventDate: string
  spaceIds: string[]
}

/** Status que contam como "já alugou": pagas/confirmadas e concluídas. */
const RENTED = new Set<Booking['status']>(['CONFIRMED', 'COMPLETED'])

const digits = (v: string) => v.replace(/\D/g, '')

/** Chave estável de um cliente offline: e-mail, senão telefone, senão nome. */
function manualKey(b: Booking): string {
  const email = b.clientEmail?.trim().toLowerCase()
  if (email) return `manual:${email}`
  const phone = b.clientPhone ? digits(b.clientPhone) : ''
  if (phone) return `manual:${phone}`
  return `manual:${(b.clientName ?? 'cliente').trim().toLowerCase()}`
}

/** Agrupa as reservas do anfitrião por cliente, do contato mais recente para o mais antigo. */
export function groupHostClients(bookings: Booking[]): HostClient[] {
  const map = new Map<string, HostClient>()
  for (const b of bookings) {
    if (!RENTED.has(b.status)) continue
    const manual = !!b.isManual
    const key = manual ? manualKey(b) : b.clientId
    const current = map.get(key)
    const date = b.endDate ?? b.date
    if (!current) {
      map.set(key, {
        key,
        source: manual ? 'manual' : 'platform',
        userId: manual ? null : b.clientId,
        name: manual ? (b.clientName ?? null) : null,
        phone: manual ? (b.clientPhone ?? null) : null,
        email: manual ? (b.clientEmail ?? null) : null,
        bookingsCount: 1,
        totalSpent: b.totalPrice,
        lastEventDate: date,
        firstEventDate: b.date,
        spaceIds: [b.spaceId],
      })
      continue
    }
    current.bookingsCount += 1
    current.totalSpent += b.totalPrice
    if (date > current.lastEventDate) current.lastEventDate = date
    if (b.date < current.firstEventDate) current.firstEventDate = b.date
    if (!current.spaceIds.includes(b.spaceId)) current.spaceIds.push(b.spaceId)
    // Contato mais completo vence (o anfitrião pode ter preenchido só numa das reservas)
    if (manual) {
      current.phone ??= b.clientPhone ?? null
      current.email ??= b.clientEmail ?? null
      current.name ??= b.clientName ?? null
    }
  }
  return [...map.values()].sort((a, b) => b.lastEventDate.localeCompare(a.lastEventDate))
}
