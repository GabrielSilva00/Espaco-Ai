import { eachDayOfInterval, format, getDay, parseISO } from 'date-fns'
import type { BookingAddon, PriceBreakdown, Space, SpacePeriod } from '@/types'
import { getPlatformFeeRate } from './platformFee'

/** Sábado (6) ou domingo (0) aplicam o multiplicador de fim de semana. */
export function isWeekend(iso: string): boolean {
  const day = getDay(parseISO(iso))
  return day === 0 || day === 6
}

/** Lista de datas ISO (yyyy-MM-dd) de `start` até `end` (inclusive). */
export function datesInRange(start: string, end: string | null | undefined): string[] {
  if (!end || end === start) return [start]
  const [a, b] = [start, end].sort()
  return eachDayOfInterval({ start: parseISO(a), end: parseISO(b) }).map((d) => format(d, 'yyyy-MM-dd'))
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
  const serviceFee = Math.round(subtotal * getPlatformFeeRate())
  const total = subtotal + serviceFee

  void guests // capacidade é validada na UI, não altera preço aqui
  return { base, weekendAdjustment, cleaningFee, addonsTotal, serviceFee, total }
}

interface RangePriceInput {
  space: Space
  period: SpacePeriod
  /** Data inicial. */
  date: string | null
  /** Data final (inclusive); ausente = mesmo dia. */
  endDate?: string | null
  addons?: BookingAddon[]
}

/**
 * Detalhamento de preço para 1 ou mais dias. Cada dia soma a base do período
 * (com ajuste de FDS quando aplicável); a taxa de limpeza é cobrada uma vez.
 */
export function computeRangeBreakdown({
  space,
  period,
  date,
  endDate,
  addons = [],
}: RangePriceInput): PriceBreakdown {
  if (!date) return computePriceBreakdown({ space, period, date, addons })
  const dates = datesInRange(date, endDate)
  let base = 0
  let weekendAdjustment = 0
  for (const d of dates) {
    const day = computePriceBreakdown({ space, period, date: d })
    base += day.base
    weekendAdjustment += day.weekendAdjustment
  }
  const cleaningFee = space.cleaningFee
  const addonsTotal = addons.reduce((sum, a) => sum + a.price * a.quantity, 0)
  const subtotal = base + weekendAdjustment + cleaningFee + addonsTotal
  const serviceFee = Math.round(subtotal * getPlatformFeeRate())
  return { base, weekendAdjustment, cleaningFee, addonsTotal, serviceFee, total: subtotal + serviceFee }
}

/** Preço "a partir de" exibido em cards (menor período disponível). */
export function startingPrice(space: Space): number {
  const prices = space.pricing.filter((p) => p.period !== 'HOURLY').map((p) => p.price)
  return prices.length ? Math.min(...prices) : 0
}
