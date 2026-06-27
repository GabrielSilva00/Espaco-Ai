import { getDay, parseISO } from 'date-fns'
import type { BookingAddon, PriceBreakdown, Space, SpacePeriod } from '@/types'
import { PLATFORM_FEE_RATE } from './constants'

/** Sábado (6) ou domingo (0) aplicam o multiplicador de fim de semana. */
export function isWeekend(iso: string): boolean {
  const day = getDay(parseISO(iso))
  return day === 0 || day === 6
}

interface PriceInput {
  space: Space
  period: SpacePeriod
  date: string | null
  addons?: BookingAddon[]
  guests?: number
}

/**
 * Calcula o detalhamento de preço de uma reserva.
 * Espelha a lógica do protótipo: base do período + ajuste de FDS (+20% por
 * padrão) + taxa de limpeza + add-ons + taxa de serviço da plataforma.
 */
export function computePriceBreakdown({
  space,
  period,
  date,
  addons = [],
  guests = 0,
}: PriceInput): PriceBreakdown {
  const pricing = space.pricing.find((p) => p.period === period) ?? space.pricing[0]
  const base = pricing?.price ?? 0
  const multiplier = pricing?.weekendMultiplier ?? 1.2

  const weekendAdjustment =
    date && isWeekend(date) ? Math.round(base * (multiplier - 1)) : 0

  const cleaningFee = space.cleaningFee

  const addonsTotal = addons.reduce((sum, a) => {
    return sum + a.price * a.quantity
  }, 0)

  const subtotal = base + weekendAdjustment + cleaningFee + addonsTotal
  const serviceFee = Math.round(subtotal * PLATFORM_FEE_RATE)
  const total = subtotal + serviceFee

  void guests // capacidade é validada na UI, não altera preço aqui
  return { base, weekendAdjustment, cleaningFee, addonsTotal, serviceFee, total }
}

/** Preço "a partir de" exibido em cards (menor período disponível). */
export function startingPrice(space: Space): number {
  const prices = space.pricing.filter((p) => p.period !== 'HOURLY').map((p) => p.price)
  return prices.length ? Math.min(...prices) : 0
}
