import { eachDayOfInterval, format, getDay, parseISO, subDays } from 'date-fns'
import type { BookingAddon, PriceBreakdown, Space, SpacePeriod, SpacePricing } from '@/types'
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
  // A taxa de serviço é a COMISSÃO da plataforma, descontada do repasse ao
  // anfitrião — NÃO é somada ao que o cliente paga nem exibida a ele.
  const serviceFee = Math.round(subtotal * getPlatformFeeRate())
  const total = subtotal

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
  /** Reserva de dia inteiro iniciando na noite do dia anterior (soma o período Noite da véspera). */
  startsPreviousEvening?: boolean
}

/** Data ISO do dia anterior a `iso`. */
export function previousDay(iso: string): string {
  return format(subDays(parseISO(iso), 1), 'yyyy-MM-dd')
}

/**
 * Detalhamento de preço para 1 ou mais dias. Cada dia soma a base do período
 * (com ajuste de FDS quando aplicável); a taxa de limpeza é cobrada uma vez.
 * Com `startsPreviousEvening` (só em dia inteiro), soma também o período Noite
 * da véspera em `previousEveningBase`.
 */
export function computeRangeBreakdown({
  space,
  period,
  date,
  endDate,
  addons = [],
  startsPreviousEvening = false,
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
  let previousEveningBase = 0
  const evening = space.pricing.find((p) => p.period === 'EVENING')
  if (startsPreviousEvening && period === 'FULL_DAY' && evening && evening.price > 0) {
    const prev = previousDay(date)
    const multiplier = evening.weekendMultiplier ?? 1.2
    previousEveningBase =
      evening.price + (isWeekend(prev) ? Math.round(evening.price * (multiplier - 1)) : 0)
  }
  const cleaningFee = space.cleaningFee
  const addonsTotal = addons.reduce((sum, a) => sum + a.price * a.quantity, 0)
  const subtotal = base + weekendAdjustment + previousEveningBase + cleaningFee + addonsTotal
  // Comissão da plataforma: descontada do anfitrião, não somada ao cliente.
  const serviceFee = Math.round(subtotal * getPlatformFeeRate())
  return {
    base,
    weekendAdjustment,
    cleaningFee,
    addonsTotal,
    serviceFee,
    ...(previousEveningBase > 0 ? { previousEveningBase } : {}),
    total: subtotal,
  }
}

/** Ordem de prioridade do preço de vitrine: Dia inteiro > Manhã > Tarde > Noite. */
const SHOWCASE_ORDER: SpacePeriod[] = ['FULL_DAY', 'MORNING', 'AFTERNOON', 'EVENING']

/** Preço de vitrine dos cards e da página do espaço (Dia inteiro > Manhã > Tarde > Noite). */
export function startingPrice(space: Space): number {
  for (const period of SHOWCASE_ORDER) {
    const p = space.pricing.find((x) => x.period === period)
    if (p && p.price > 0) return p.price
  }
  return 0
}

/**
 * Períodos que o cliente pode reservar: com preço preenchido (> 0) e
 * compatíveis com o modo de aluguel do espaço.
 */
export function availablePeriods(space: Space): SpacePricing[] {
  const mode = space.rentalMode ?? 'BOTH'
  return space.pricing.filter((p) => {
    if (p.period === 'HOURLY' || p.price <= 0) return false
    if (mode === 'FULL_DAY') return p.period === 'FULL_DAY'
    if (mode === 'PERIOD') return p.period !== 'FULL_DAY'
    return true
  })
}

/** Dois períodos conflitam no mesmo dia se forem iguais ou se um deles for o dia inteiro. */
export function periodsConflict(a: SpacePeriod, b: SpacePeriod): boolean {
  return a === b || a === 'FULL_DAY' || b === 'FULL_DAY'
}
