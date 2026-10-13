import { describe, expect, it } from 'vitest'
import type { Booking } from '@/types'
import { holdsWelcomeSlot, welcomeStatus } from './welcome'

const now = new Date('2026-10-06T12:00:00Z')
const bk = (over: Partial<Booking>): Booking =>
  ({
    id: Math.random().toString(36),
    spaceId: 's1',
    clientId: 'c1',
    status: 'CONFIRMED',
    feeWaived: true,
    createdAt: '2026-10-01T00:00:00Z',
    ...over,
  }) as Booking
const spaces = [{ id: 's1', createdAt: '2026-06-01T00:00:00Z' }]

describe('holdsWelcomeSlot', () => {
  it('paga ocupa vaga; cancelada e sem isenção não', () => {
    expect(holdsWelcomeSlot(bk({}), now.getTime())).toBe(true)
    expect(holdsWelcomeSlot(bk({ status: 'CANCELLED' }), now.getTime())).toBe(false)
    expect(holdsWelcomeSlot(bk({ feeWaived: false }), now.getTime())).toBe(false)
  })
  it('pendente só segura a vaga por 48 h', () => {
    expect(holdsWelcomeSlot(bk({ status: 'PENDING', createdAt: '2026-10-05T12:00:00Z' }), now.getTime())).toBe(true)
    expect(holdsWelcomeSlot(bk({ status: 'PENDING', createdAt: '2026-10-03T12:00:00Z' }), now.getTime())).toBe(false)
  })
  it('manual conta com link ativo ou pago', () => {
    expect(holdsWelcomeSlot(bk({ isManual: true, paymentLinkToken: 'x' }), now.getTime())).toBe(true)
    expect(holdsWelcomeSlot(bk({ isManual: true, isPaid: true }), now.getTime())).toBe(true)
    expect(holdsWelcomeSlot(bk({ isManual: true, paymentLinkToken: null }), now.getTime())).toBe(false)
  })
})

describe('welcomeStatus', () => {
  it('desconta as vagas usadas e calcula a validade pelo primeiro anúncio', () => {
    const s = welcomeStatus({ hostSpaces: spaces, bookings: [bk({}), bk({}), bk({ spaceId: 'outro' })], quota: 5, months: 12, now })
    expect(s).toMatchObject({ quota: 5, used: 2, remaining: 3 })
    expect(s.validUntil?.slice(0, 7)).toBe('2027-06')
  })
  it('zera depois do prazo', () => {
    const s = welcomeStatus({ hostSpaces: [{ id: 's1', createdAt: '2025-01-01T00:00:00Z' }], bookings: [], quota: 5, months: 12, now })
    expect(s.remaining).toBe(0)
  })
  it('sem anúncio, o prazo começa agora', () => {
    const s = welcomeStatus({ hostSpaces: [], bookings: [], quota: 5, months: 12, now })
    expect(s.remaining).toBe(5)
    expect(s.validUntil?.slice(0, 7)).toBe('2027-10')
  })
  it('months = 0: sem prazo, mesmo com anúncio antigo', () => {
    const s = welcomeStatus({ hostSpaces: [{ id: 's1', createdAt: '2020-01-01T00:00:00Z' }], bookings: [bk({})], quota: 5, months: 0, now })
    expect(s).toMatchObject({ remaining: 4, validUntil: null })
  })
})
