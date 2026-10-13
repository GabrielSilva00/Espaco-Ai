import { useEffect, useState } from 'react'
import { Gift, Info, Percent, Save } from 'lucide-react'
import { Button, Input, Skeleton, ErrorState, toast } from '@/components/ui'
import { useAsync } from '@/hooks/useAsync'
import { api } from '@/services'
import { setPlatformFeeRate } from '@/utils/platformFee'

export default function PlatformFee() {
  const { data, loading, error: loadError, reload } = useAsync(() => api.settings.getPlatformSettings(), [])
  // Guardamos o valor em porcentagem (ex.: "5") para edição amigável.
  const [percent, setPercent] = useState('')
  const [freeBookings, setFreeBookings] = useState('')
  const [months, setMonths] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!data) return
    setPercent(String(+(data.serviceFeeRate * 100).toFixed(2)))
    setFreeBookings(String(data.welcomeFreeBookings))
    setMonths(String(data.welcomeMonths))
  }, [data])

  const save = async (e: React.FormEvent) => {
    e.preventDefault()
    const value = Number(percent.replace(',', '.'))
    if (!Number.isFinite(value) || value < 0 || value >= 100) {
      setError('Informe uma porcentagem válida entre 0 e 100.')
      return
    }
    const free = Number(freeBookings)
    const validity = Number(months)
    if (!Number.isInteger(free) || free < 0) {
      setError('Reservas sem taxa: informe um número inteiro (0 desliga a oferta).')
      return
    }
    if (!Number.isInteger(validity) || validity < 0) {
      setError('Validade: informe os meses (0 = sem prazo).')
      return
    }
    setError(null)
    setSaving(true)
    try {
      const rate = value / 100
      const result = await api.settings.savePlatformSettings({
        serviceFeeRate: rate,
        welcomeFreeBookings: free,
        welcomeMonths: validity,
      })
      setPlatformFeeRate(result.serviceFeeRate) // passa a valer imediatamente nos cálculos
      toast.success('Configurações salvas')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Não foi possível salvar.')
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <Skeleton className="h-72" />

  if (loadError) return <ErrorState onRetry={reload} />

  return (
    <div className="max-w-xl">
      <h1 className="text-2xl font-semibold sm:text-3xl">Taxa de serviço</h1>
      <p className="mt-2 text-content-muted">
        Comissão da plataforma cobrada sobre o subtotal de cada reserva. Vale para todo o site.
      </p>

      <form onSubmit={save} className="mt-8 space-y-5 rounded-card border border-line bg-white p-5 sm:p-6">
        <div className="flex gap-2 rounded-input bg-surface-alt px-3 py-2.5 text-sm text-content-muted">
          <Info className="mt-0.5 h-4 w-4 flex-shrink-0 text-accent" />
          <p>
            A taxa é a comissão da plataforma: ela NÃO é somada ao valor que o cliente paga,
            é descontada do repasse ao anfitrião, retida no split do pagamento. O valor é
            arredondado para reais inteiros. Aluguéis manuais (fora da plataforma) não sofrem
            essa taxa.
          </p>
        </div>

        <Input
          label="Taxa de serviço (%)"
          type="number"
          min={0}
          max={99}
          step="0.1"
          leftIcon={<Percent className="h-4 w-4" />}
          value={percent}
          onChange={(e) => setPercent(e.target.value)}
        />

        <fieldset className="space-y-4 border-t border-line pt-5">
          <legend className="flex items-center gap-2 font-semibold">
            <Gift className="h-4 w-4 text-accent" aria-hidden /> Boas-vindas ao anfitrião
          </legend>
          <p className="text-sm text-content-muted">
            As primeiras reservas de cada anfitrião saem sem taxa de serviço. Com validade, o prazo
            conta a partir do primeiro anúncio dele; 0 = sem prazo. Reservas canceladas devolvem
            a vaga. Reservas sem taxa = 0 desliga a oferta.
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              label="Reservas sem taxa"
              type="number"
              min={0}
              step="1"
              value={freeBookings}
              onChange={(e) => setFreeBookings(e.target.value)}
            />
            <Input
              label="Validade (meses, 0 = sem prazo)"
              type="number"
              min={0}
              step="1"
              value={months}
              onChange={(e) => setMonths(e.target.value)}
            />
          </div>
        </fieldset>

        {error && <p className="text-sm text-error">{error}</p>}

        <div className="flex items-center gap-3">
          <Button type="submit" loading={saving}>
            <Save className="h-4 w-4" /> Salvar
          </Button>
        </div>
      </form>
    </div>
  )
}
