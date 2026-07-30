import type { Space, SpacePeriod, SpacePricing, User, UserRole } from '@/types'

/** Preço de um período com valores previsíveis para os testes. */
export function pricing(period: SpacePeriod, price: number, weekendMultiplier = 1.2): SpacePricing {
  return { period, price, weekendMultiplier, checkIn: null, checkOut: null }
}

/**
 * Espaço mínimo válido. Só os campos que a lógica de preço/períodos usa têm
 * valores relevantes; o resto é preenchido com zeros/vazios.
 */
export function makeSpace(overrides: Partial<Space> = {}): Space {
  return {
    id: 'sp-1',
    hostId: 'host-1',
    name: 'Espaço Teste',
    description: '',
    address: '',
    city: 'Goiânia',
    state: 'GO',
    lat: 0,
    lng: 0,
    capacityStanding: 100,
    capacitySeated: 80,
    parkingSpots: 10,
    cleaningFee: 200,
    depositAmount: 0,
    status: 'ACTIVE',
    rating: 0,
    reviewCount: 0,
    photos: [],
    pricing: [pricing('FULL_DAY', 1000), pricing('EVENING', 600)],
    rules: [],
    infra: [],
    eventTypes: [],
    addons: [],
    bookingCount: 0,
    viewCount: 0,
    createdAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  }
}

export function makeUser(role: UserRole, overrides: Partial<User> = {}): User {
  return {
    id: 'u-1',
    name: 'Teste',
    email: 'teste@example.com',
    cpf: '268.806.510-62',
    phone: '(62) 99999-9999',
    avatar: null,
    city: 'Goiânia',
    state: 'GO',
    role,
    isVerified: false,
    emailVerified: true,
    createdAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  }
}

/** 2026-07-25 é sábado; 2026-07-27 é segunda. */
export const SATURDAY = '2026-07-25'
export const SUNDAY = '2026-07-26'
export const MONDAY = '2026-07-27'
