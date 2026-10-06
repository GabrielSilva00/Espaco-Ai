import { describe, expect, it } from 'vitest'
import type { Booking } from '@/types'
import { groupHostClients } from './hostClients'

const base = (over: Partial<Booking>): Booking =>
  ({
    id: Math.random().toString(36),
    spaceId: 's1',
    clientId: 'c1',
    eventType: 'BIRTHDAY',
    date: '2026-05-10',
    period: 'EVENING',
    guestsCount: 50,
    status: 'CONFIRMED',
    breakdown: {} as Booking['breakdown'],
    totalPrice: 1000,
    addons: [],
    contractId: null,
    createdAt: '2026-04-01',
    ...over,
  }) as Booking

describe('groupHostClients', () => {
  it('agrupa reservas do mesmo cliente e soma valores', () => {
    const list = groupHostClients([
      base({ date: '2026-05-10', totalPrice: 1000 }),
      base({ date: '2026-08-01', totalPrice: 2500, spaceId: 's2' }),
    ])
    expect(list).toHaveLength(1)
    expect(list[0]).toMatchObject({
      source: 'platform',
      userId: 'c1',
      bookingsCount: 2,
      totalSpent: 3500,
      firstEventDate: '2026-05-10',
      lastEventDate: '2026-08-01',
      spaceIds: ['s1', 's2'],
    })
  })

  it('ignora reservas pendentes e canceladas', () => {
    expect(groupHostClients([base({ status: 'PENDING' }), base({ status: 'CANCELLED' })])).toEqual([])
  })

  it('aluguéis manuais viram clientes pelo contato, não pelo anfitrião', () => {
    const list = groupHostClients([
      base({ isManual: true, clientId: 'host', clientName: 'Ana', clientEmail: 'ANA@x.com' }),
      base({ isManual: true, clientId: 'host', clientName: 'Ana Souza', clientEmail: 'ana@x.com', clientPhone: '(11) 9999-0000' }),
      base({ isManual: true, clientId: 'host', clientName: 'Bruno', clientPhone: '11 98888-7777' }),
    ])
    expect(list).toHaveLength(2)
    const ana = list.find((c) => c.email?.toLowerCase() === 'ana@x.com')
    expect(ana).toMatchObject({ source: 'manual', userId: null, bookingsCount: 2, phone: '(11) 9999-0000' })
  })

  it('ordena pelo evento mais recente', () => {
    const list = groupHostClients([
      base({ clientId: 'velho', date: '2025-01-01' }),
      base({ clientId: 'novo', date: '2026-09-01' }),
    ])
    expect(list.map((c) => c.key)).toEqual(['novo', 'velho'])
  })
})
