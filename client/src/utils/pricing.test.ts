import { describe, expect, it, beforeEach } from 'vitest'
import {
  availablePeriods,
  computePriceBreakdown,
  computeRangeBreakdown,
  datesInRange,
  isWeekend,
  periodsConflict,
  previousDay,
  startingPrice,
} from './pricing'
import { setPlatformFeeRate } from './platformFee'
import { PLATFORM_FEE_RATE } from './constants'
import { MONDAY, SATURDAY, SUNDAY, makeSpace, pricing } from '@/test/factories'

beforeEach(() => {
  // Cada teste parte da taxa padrão (12%); alguns a alteram deliberadamente.
  setPlatformFeeRate(PLATFORM_FEE_RATE)
})

describe('isWeekend', () => {
  it('reconhece sábado e domingo', () => {
    expect(isWeekend(SATURDAY)).toBe(true)
    expect(isWeekend(SUNDAY)).toBe(true)
  })

  it('não marca dia de semana', () => {
    expect(isWeekend(MONDAY)).toBe(false)
  })
})

describe('datesInRange', () => {
  it('devolve um único dia quando não há fim', () => {
    expect(datesInRange(MONDAY, null)).toEqual([MONDAY])
    expect(datesInRange(MONDAY, MONDAY)).toEqual([MONDAY])
  })

  it('inclui as duas pontas do intervalo', () => {
    expect(datesInRange(SATURDAY, MONDAY)).toEqual([SATURDAY, SUNDAY, MONDAY])
  })

  it('normaliza intervalo invertido', () => {
    expect(datesInRange(MONDAY, SATURDAY)).toEqual([SATURDAY, SUNDAY, MONDAY])
  })
})

describe('previousDay', () => {
  it('volta um dia', () => {
    expect(previousDay(SUNDAY)).toBe(SATURDAY)
  })
})

describe('computePriceBreakdown', () => {
  it('soma base + limpeza em dia de semana, sem ajuste de FDS', () => {
    const space = makeSpace({ cleaningFee: 200, pricing: [pricing('FULL_DAY', 1000)] })
    const b = computePriceBreakdown({ space, period: 'FULL_DAY', date: MONDAY })
    expect(b.base).toBe(1000)
    expect(b.weekendAdjustment).toBe(0)
    expect(b.cleaningFee).toBe(200)
    expect(b.total).toBe(1200)
  })

  it('aplica +20% da base no fim de semana (só sobre a base)', () => {
    const space = makeSpace({ cleaningFee: 200, pricing: [pricing('FULL_DAY', 1000, 1.2)] })
    const b = computePriceBreakdown({ space, period: 'FULL_DAY', date: SATURDAY })
    expect(b.weekendAdjustment).toBe(200)
    expect(b.total).toBe(1400)
  })

  it('soma add-ons por quantidade', () => {
    const space = makeSpace({ cleaningFee: 0, pricing: [pricing('FULL_DAY', 1000)] })
    const b = computePriceBreakdown({
      space,
      period: 'FULL_DAY',
      date: MONDAY,
      addons: [
        { addonId: 'a1', name: 'Cadeira', quantity: 10, price: 5 },
        { addonId: 'a2', name: 'Som', quantity: 1, price: 300 },
      ],
    })
    expect(b.addonsTotal).toBe(350)
    expect(b.total).toBe(1350)
  })

  it('cai no primeiro preço quando o período pedido não existe', () => {
    const space = makeSpace({ pricing: [pricing('MORNING', 500)] })
    const b = computePriceBreakdown({ space, period: 'FULL_DAY', date: MONDAY })
    expect(b.base).toBe(500)
  })

  it('o total NÃO inclui a taxa de serviço (comissão é descontada do anfitrião)', () => {
    const space = makeSpace({ cleaningFee: 0, pricing: [pricing('FULL_DAY', 1000)] })
    const b = computePriceBreakdown({ space, period: 'FULL_DAY', date: MONDAY })
    expect(b.total).toBe(1000)
    expect(b.serviceFee).toBe(120)
  })
})

describe('taxa de serviço (12%) e arredondamento', () => {
  const feeFor = (subtotal: number) => {
    const space = makeSpace({ cleaningFee: 0, pricing: [pricing('FULL_DAY', subtotal)] })
    return computePriceBreakdown({ space, period: 'FULL_DAY', date: MONDAY }).serviceFee
  }

  it('usa 12% como padrão', () => {
    expect(PLATFORM_FEE_RATE).toBe(0.12)
    expect(feeFor(1000)).toBe(120)
  })

  it('arredonda para REAIS INTEIROS, nunca centavos', () => {
    // 1237,50 -> 148,50 -> 149 (half-up). Documenta a perda de centavos.
    expect(feeFor(1237.5)).toBe(149)
    // 100,04 -> 12,0048 -> 12
    expect(feeFor(100.04)).toBe(12)
    // 104 -> 12,48 -> 12 (arredonda para baixo)
    expect(feeFor(104)).toBe(12)
    // 105 -> 12,60 -> 13 (arredonda para cima)
    expect(feeFor(105)).toBe(13)
  })

  it('espelha a regra do Postgres round(numeric) para o caso .5', () => {
    // No banco: round(v_subtotal * v_rate). Para 1237,50*0,12 = 148,50 -> 149.
    // Math.round(148.5) === 149 -> front e banco batem.
    expect(Math.round(1237.5 * 0.12)).toBe(feeFor(1237.5))
  })

  it('respeita a taxa configurada em /admin/taxa', () => {
    setPlatformFeeRate(0.05)
    expect(feeFor(1000)).toBe(50)
  })
})

describe('computeRangeBreakdown', () => {
  it('cobra a base por dia e a limpeza uma única vez', () => {
    const space = makeSpace({ cleaningFee: 200, pricing: [pricing('FULL_DAY', 1000, 1.2)] })
    const b = computeRangeBreakdown({ space, period: 'FULL_DAY', date: SATURDAY, endDate: MONDAY })
    expect(b.base).toBe(3000)
    // sábado + domingo pagam FDS; segunda não.
    expect(b.weekendAdjustment).toBe(400)
    expect(b.cleaningFee).toBe(200)
    expect(b.total).toBe(3600)
  })

  it('soma a noite da véspera quando startsPreviousEvening (dia inteiro)', () => {
    const space = makeSpace({
      cleaningFee: 0,
      pricing: [pricing('FULL_DAY', 1000), pricing('EVENING', 600, 1.2)],
    })
    // Domingo com véspera = sábado (FDS): 600 + 120.
    const b = computeRangeBreakdown({
      space,
      period: 'FULL_DAY',
      date: SUNDAY,
      startsPreviousEvening: true,
    })
    expect(b.previousEveningBase).toBe(720)
    expect(b.total).toBe(1000 + 200 + 720)
  })

  it('ignora startsPreviousEvening fora do dia inteiro', () => {
    const space = makeSpace({
      cleaningFee: 0,
      pricing: [pricing('MORNING', 400), pricing('EVENING', 600)],
    })
    const b = computeRangeBreakdown({
      space,
      period: 'MORNING',
      date: MONDAY,
      startsPreviousEvening: true,
    })
    expect(b.previousEveningBase).toBeUndefined()
    expect(b.total).toBe(400)
  })

  it('sem data cai no cálculo de um dia', () => {
    const space = makeSpace({ cleaningFee: 0, pricing: [pricing('FULL_DAY', 1000)] })
    const b = computeRangeBreakdown({ space, period: 'FULL_DAY', date: null })
    expect(b.total).toBe(1000)
    expect(b.weekendAdjustment).toBe(0)
  })

  it('a comissão incide sobre o subtotal do intervalo inteiro', () => {
    const space = makeSpace({ cleaningFee: 0, pricing: [pricing('FULL_DAY', 1000)] })
    const b = computeRangeBreakdown({ space, period: 'FULL_DAY', date: MONDAY, endDate: '2026-07-28' })
    expect(b.total).toBe(2000)
    expect(b.serviceFee).toBe(240)
  })
})

describe('startingPrice', () => {
  it('prioriza dia inteiro, depois manhã/tarde/noite', () => {
    expect(
      startingPrice(makeSpace({ pricing: [pricing('EVENING', 600), pricing('FULL_DAY', 1000)] })),
    ).toBe(1000)
    expect(
      startingPrice(makeSpace({ pricing: [pricing('EVENING', 600), pricing('MORNING', 400)] })),
    ).toBe(400)
  })

  it('ignora períodos com preço zero e devolve 0 quando não há preço', () => {
    expect(
      startingPrice(makeSpace({ pricing: [pricing('FULL_DAY', 0), pricing('AFTERNOON', 300)] })),
    ).toBe(300)
    expect(startingPrice(makeSpace({ pricing: [] }))).toBe(0)
  })
})

describe('availablePeriods', () => {
  const all = [
    pricing('MORNING', 400),
    pricing('AFTERNOON', 300),
    pricing('EVENING', 600),
    pricing('FULL_DAY', 1000),
    pricing('HOURLY', 100),
  ]

  it('nunca oferece HOURLY', () => {
    const periods = availablePeriods(makeSpace({ pricing: all })).map((p) => p.period)
    expect(periods).not.toContain('HOURLY')
  })

  it('rentalMode FULL_DAY só oferece dia inteiro', () => {
    const periods = availablePeriods(makeSpace({ pricing: all, rentalMode: 'FULL_DAY' })).map(
      (p) => p.period,
    )
    expect(periods).toEqual(['FULL_DAY'])
  })

  it('rentalMode PERIOD exclui dia inteiro', () => {
    const periods = availablePeriods(makeSpace({ pricing: all, rentalMode: 'PERIOD' })).map(
      (p) => p.period,
    )
    expect(periods).toEqual(['MORNING', 'AFTERNOON', 'EVENING'])
  })

  it('descarta período sem preço', () => {
    const periods = availablePeriods(
      makeSpace({ pricing: [pricing('MORNING', 0), pricing('EVENING', 600)] }),
    ).map((p) => p.period)
    expect(periods).toEqual(['EVENING'])
  })
})

describe('periodsConflict', () => {
  it('mesmo período conflita', () => {
    expect(periodsConflict('MORNING', 'MORNING')).toBe(true)
  })

  it('dia inteiro conflita com qualquer período', () => {
    expect(periodsConflict('FULL_DAY', 'MORNING')).toBe(true)
    expect(periodsConflict('EVENING', 'FULL_DAY')).toBe(true)
  })

  it('períodos distintos não conflitam', () => {
    expect(periodsConflict('MORNING', 'EVENING')).toBe(false)
  })
})
