import type { BookingAddon, PriceBreakdown } from '@/types'
import { SummaryRow } from '@/components/ui'
import { formatBRL, formatLongDate } from '@/utils/format'
import { previousDay } from '@/utils/pricing'

interface PriceSummaryProps {
  breakdown: PriceBreakdown
  addons?: BookingAddon[]
  /** Nº de dias da locação (> 1 mostra "Locação (N dias)"). */
  dayCount?: number
  /** Data do evento — usada no rótulo da "noite anterior". */
  date?: string
}

/**
 * Detalhamento do preço de uma reserva: todas as parcelas que compõem o total,
 * para não haver surpresa no pagamento. (A taxa da plataforma sai do repasse do anfitrião,
 * não entra no total do cliente.)
 */
export function PriceSummary({ breakdown, addons = [], dayCount = 1, date }: PriceSummaryProps) {
  return (
    <div className="space-y-2.5">
      <SummaryRow label={dayCount > 1 ? `Locação (${dayCount} dias)` : 'Locação'} value={formatBRL(breakdown.base)} />
      {(breakdown.previousEveningBase ?? 0) > 0 && (
        <SummaryRow
          label={date ? `Noite anterior (${formatLongDate(previousDay(date))})` : 'Noite anterior'}
          value={formatBRL(breakdown.previousEveningBase ?? 0)}
        />
      )}
      {breakdown.weekendAdjustment > 0 && <SummaryRow label="Ajuste de fim de semana" value={formatBRL(breakdown.weekendAdjustment)} />}
      {breakdown.cleaningFee > 0 && <SummaryRow label="Limpeza" value={formatBRL(breakdown.cleaningFee)} />}
      {addons.map((a) => (
        <SummaryRow
          key={a.addonId}
          label={a.quantity > 1 ? `${a.name} × ${a.quantity}` : a.name}
          value={formatBRL(a.price * a.quantity)}
        />
      ))}
      <SummaryRow strong label="Total" value={formatBRL(breakdown.total)} />
    </div>
  )
}
