import { differenceInCalendarDays, parseISO } from 'date-fns'
import type { CancellationPolicy } from '@/types'
import { CANCELLATION_POLICY_DAYS } from './constants'

/**
 * Regra de reembolso inspirada em marketplaces de aluguel (Airbnb/Getaway):
 * - Cancelou com a antecedência mínima da política (Flexível 7 / Moderada 15 /
 *   Rígida 30 dias): reembolso integral.
 * - Cancelou depois disso, mas com pelo menos 1 dia de antecedência: 50%.
 * - Cancelou na véspera/no dia ou após o evento: sem reembolso.
 */
export interface RefundInfo {
  /** Fração reembolsada (0, 0.5 ou 1). */
  percent: number
  /** Valor em reais a reembolsar. */
  amount: number
  /** Dias de antecedência em relação à data do evento. */
  daysUntil: number
}

export function computeRefund(
  eventDateISO: string,
  totalPrice: number,
  policy: CancellationPolicy,
): RefundInfo {
  const fullRefundDays = CANCELLATION_POLICY_DAYS[policy]
  const daysUntil = differenceInCalendarDays(parseISO(eventDateISO), new Date())
  let percent: number
  if (daysUntil >= fullRefundDays) percent = 1
  else if (daysUntil >= 1) percent = 0.5
  else percent = 0
  return { percent, amount: Math.round(totalPrice * percent), daysUntil }
}

/** Texto curto da regra de reembolso, para exibir antes de confirmar o cancelamento. */
export function refundExplanation(policy: CancellationPolicy): string {
  const d = CANCELLATION_POLICY_DAYS[policy]
  return `Reembolso integral se cancelar com ${d} dias ou mais de antecedência; 50% até 1 dia antes; sem reembolso na véspera ou no dia do evento.`
}
