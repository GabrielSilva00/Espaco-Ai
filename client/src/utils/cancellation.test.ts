import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { addDays, format } from 'date-fns'
import { computeRefund, refundExplanation } from './cancellation'
import { CANCELLATION_POLICY_DAYS } from './constants'

const NOW = new Date('2026-07-26T12:00:00Z')
const inDays = (n: number) => format(addDays(NOW, n), 'yyyy-MM-dd')

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(NOW)
})

afterEach(() => {
  vi.useRealTimers()
})

describe('computeRefund', () => {
  it('reembolsa 100% dentro do prazo de cada política', () => {
    for (const [policy, days] of Object.entries(CANCELLATION_POLICY_DAYS)) {
      const r = computeRefund(inDays(days), 1000, policy as keyof typeof CANCELLATION_POLICY_DAYS)
      expect(r.percent, policy).toBe(1)
      expect(r.amount, policy).toBe(1000)
    }
  })

  it('reembolsa 50% fora do prazo mas com 1+ dia de antecedência', () => {
    const r = computeRefund(inDays(1), 1000, 'MODERATE')
    expect(r.percent).toBe(0.5)
    expect(r.amount).toBe(500)
  })

  it('não reembolsa no dia do evento nem depois', () => {
    expect(computeRefund(inDays(0), 1000, 'FLEXIBLE').amount).toBe(0)
    expect(computeRefund(inDays(-3), 1000, 'FLEXIBLE').amount).toBe(0)
  })

  it('política rígida cobra mais antecedência que a flexível', () => {
    // 20 dias: dentro do prazo de Flexível (7) e Moderada (15), fora da Rígida (30).
    const date = inDays(20)
    expect(computeRefund(date, 1000, 'FLEXIBLE').percent).toBe(1)
    expect(computeRefund(date, 1000, 'MODERATE').percent).toBe(1)
    expect(computeRefund(date, 1000, 'STRICT').percent).toBe(0.5)
  })

  it('arredonda o valor para reais inteiros', () => {
    // 1001 * 0,5 = 500,50 -> 501 (mesmo padrão de arredondamento da comissão).
    expect(computeRefund(inDays(1), 1001, 'MODERATE').amount).toBe(501)
  })

  it('reporta os dias de antecedência', () => {
    expect(computeRefund(inDays(5), 1000, 'MODERATE').daysUntil).toBe(5)
  })
})

describe('refundExplanation', () => {
  it('cita o prazo da política', () => {
    expect(refundExplanation('STRICT')).toContain(String(CANCELLATION_POLICY_DAYS.STRICT))
  })
})
