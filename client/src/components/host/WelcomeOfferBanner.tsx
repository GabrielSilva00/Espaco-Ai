import { Gift } from 'lucide-react'
import { useAsync } from '@/hooks/useAsync'
import { api } from '@/services'
import { formatLongDate } from '@/utils/format'

/**
 * Oferta de boas-vindas no painel: quantas reservas ainda saem sem taxa de serviço.
 * Some quando a oferta está desligada, esgotada ou vencida. Falha na consulta
 * não atrapalha o painel (é só um aviso).
 */
export function WelcomeOfferBanner({ hostId }: { hostId: string }) {
  const { data } = useAsync(() => api.host.welcomeStatus(hostId), [hostId])
  if (!data || data.quota <= 0 || data.remaining <= 0) return null

  const used = data.quota - data.remaining
  return (
    <section
      aria-label="Oferta de boas-vindas"
      className="mt-6 flex flex-col gap-4 rounded-card border border-accent/30 bg-accent-soft p-5 sm:flex-row sm:items-center"
    >
      <span className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full bg-accent text-white">
        <Gift className="h-5 w-5" aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-semibold text-content">
          {data.remaining === 1
            ? 'Sua próxima reserva sai sem taxa de serviço'
            : `Suas próximas ${data.remaining} reservas saem sem taxa de serviço`}
        </p>
        <p className="mt-0.5 text-sm text-content-muted">
          Boas-vindas da GFespaço: você recebe o valor integral (só a tarifa do Mercado Pago é
          descontada).
          {data.validUntil && <> Válido até {formatLongDate(data.validUntil.slice(0, 10))}.</>}
        </p>
      </div>
      <div className="flex gap-1.5" aria-label={`${used} de ${data.quota} usadas`}>
        {Array.from({ length: data.quota }).map((_, i) => (
          <span
            key={i}
            className={i < used ? 'h-2.5 w-6 rounded-full bg-accent' : 'h-2.5 w-6 rounded-full bg-white ring-1 ring-accent/30'}
          />
        ))}
      </div>
    </section>
  )
}
