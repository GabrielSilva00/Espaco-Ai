import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Check, ImagePlus, Loader2, Plus, Trash2, Video, X } from 'lucide-react'
import type { EventType, InfraType, SpacePeriod, SpaceRule } from '@/types'
import { Button, Checkbox, Input, Textarea } from '@/components/ui'
import { LucideIcon } from '@/components/shared/LucideIcon'
import { useAsync } from '@/hooks/useAsync'
import { api, type SpaceInput } from '@/services'
import {
  EVENT_TYPE_LABELS,
  INFRA_ICONS,
  INFRA_LABELS,
  PERIOD_LABELS,
} from '@/utils/constants'
import { cn } from '@/utils/cn'
import { LabelWithInfo } from './space-editor/LabelWithInfo'

const STEPS = ['Dados básicos', 'Fotos', 'Precificação', 'Regras', 'Add-ons']
const PERIODS: SpacePeriod[] = ['MORNING', 'AFTERNOON', 'EVENING', 'FULL_DAY']
const PARTIAL_PERIODS: SpacePeriod[] = ['MORNING', 'AFTERNOON', 'EVENING']
const ALL_INFRA = Object.keys(INFRA_LABELS) as InfraType[]
const ALL_EVENTS = Object.keys(EVENT_TYPE_LABELS) as EventType[]

type RentalMode = 'PERIOD' | 'FULL_DAY' | 'BOTH'

/** Horários padrão de check-in/check-out por período. */
const DEFAULT_TIMES: Record<SpacePeriod, { checkIn: string; checkOut: string }> = {
  MORNING: { checkIn: '08:00', checkOut: '12:00' },
  AFTERNOON: { checkIn: '12:00', checkOut: '18:00' },
  EVENING: { checkIn: '18:00', checkOut: '02:00' },
  FULL_DAY: { checkIn: '08:00', checkOut: '02:00' },
  HOURLY: { checkIn: '08:00', checkOut: '18:00' },
}

interface EditorState {
  name: string
  description: string
  address: string
  city: string
  state: string
  capacityStanding: number
  photos: string[]
  videoUrl: string
  prices: Record<SpacePeriod, number>
  periodTimes: Record<SpacePeriod, { checkIn: string; checkOut: string }>
  weekendMultiplier: number
  cleaningFee: number
  depositAmount: number
  allowsMultiDay: boolean
  rentalMode: RentalMode
  /** Períodos parciais (Manhã/Tarde/Noite) que o anfitrião tirou das opções. */
  removedPeriods: SpacePeriod[]
  maxRentalDays: number
  infra: InfraType[]
  customInfra: string[]
  eventTypes: EventType[]
  rules: SpaceRule[]
  addons: { id: string; name: string; price: number }[]
}

const emptyState: EditorState = {
  name: '',
  description: '',
  address: '',
  city: '',
  state: 'SP',
  capacityStanding: 100,
  photos: [],
  videoUrl: '',
  prices: { MORNING: 0, AFTERNOON: 0, EVENING: 0, FULL_DAY: 0, HOURLY: 0 },
  periodTimes: DEFAULT_TIMES,
  weekendMultiplier: 1.2,
  cleaningFee: 300,
  depositAmount: 500,
  allowsMultiDay: false,
  rentalMode: 'BOTH',
  removedPeriods: [],
  maxRentalDays: 7,
  infra: [],
  customInfra: [],
  eventTypes: [],
  rules: [
    { id: 'r1', description: 'Som permitido até 02h', isAllowed: true },
    { id: 'r2', description: 'Animais de estimação', isAllowed: false },
    { id: 'r3', description: 'Fumantes', isAllowed: false },
    { id: 'r4', description: 'Menores de 18 anos', isAllowed: true },
  ],
  addons: [],
}

const COMMON_RULES = [
  'Som permitido até 02h',
  'Animais de estimação',
  'Fumantes',
  'Menores de 18 anos',
  'Bebidas alcoólicas',
  'Decoração própria',
  'Churrasqueira',
  'Fogos de artifício',
  'Piscina',
  'Estacionamento no local',
]

export default function SpaceEditor() {
  const { id } = useParams()
  const navigate = useNavigate()
  const isEdit = !!id
  const [step, setStep] = useState(0)
  const [s, setS] = useState<EditorState>(emptyState)
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [uploadingVideo, setUploadingVideo] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [newInfra, setNewInfra] = useState('')
  const fileInputRef = useRef<HTMLInputElement>(null)
  const videoInputRef = useRef<HTMLInputElement>(null)

  const { data: existing } = useAsync(() => (id ? api.spaces.getById(id) : Promise.resolve(null)), [id])
  useEffect(() => {
    if (!existing) return
    setS({
      name: existing.name,
      description: existing.description,
      address: existing.address,
      city: existing.city,
      state: existing.state,
      capacityStanding: existing.capacityStanding,
      photos: existing.photos.map((p) => p.url),
      videoUrl: existing.videoUrl ?? '',
      prices: {
        MORNING: existing.pricing.find((p) => p.period === 'MORNING')?.price ?? 0,
        AFTERNOON: existing.pricing.find((p) => p.period === 'AFTERNOON')?.price ?? 0,
        EVENING: existing.pricing.find((p) => p.period === 'EVENING')?.price ?? 0,
        FULL_DAY: existing.pricing.find((p) => p.period === 'FULL_DAY')?.price ?? 0,
        HOURLY: 0,
      },
      periodTimes: Object.fromEntries(
        (Object.keys(DEFAULT_TIMES) as SpacePeriod[]).map((p) => {
          const pr = existing.pricing.find((x) => x.period === p)
          return [p, {
            checkIn: pr?.checkIn ?? DEFAULT_TIMES[p].checkIn,
            checkOut: pr?.checkOut ?? DEFAULT_TIMES[p].checkOut,
          }]
        }),
      ) as EditorState['periodTimes'],
      weekendMultiplier: existing.pricing[0]?.weekendMultiplier ?? 1.2,
      cleaningFee: existing.cleaningFee,
      depositAmount: existing.depositAmount,
      allowsMultiDay: existing.allowsMultiDay ?? false,
      rentalMode: existing.rentalMode ?? 'BOTH',
      // Período parcial sem preço salvo = foi removido das opções
      // (se nenhum parcial tiver preço — ex.: espaço só "Dia inteiro" —, mostra todos ao trocar o modo)
      removedPeriods: PARTIAL_PERIODS.some((p) => existing.pricing.some((x) => x.period === p))
        ? PARTIAL_PERIODS.filter((p) => !existing.pricing.some((x) => x.period === p))
        : [],
      maxRentalDays: existing.maxRentalDays ?? 7,
      infra: existing.infra,
      customInfra: existing.customInfra ?? [],
      eventTypes: existing.eventTypes,
      rules: existing.rules,
      addons: existing.addons.map((a) => ({ id: a.id, name: a.name, price: a.price })),
    })
  }, [existing])

  const update = (patch: Partial<EditorState>) => setS((prev) => ({ ...prev, ...patch }))
  const last = step === STEPS.length - 1

  // Períodos visíveis conforme o modo de aluguel escolhido
  const modePeriods = PERIODS.filter((p) =>
    s.rentalMode === 'FULL_DAY' ? p === 'FULL_DAY' : s.rentalMode === 'PERIOD' ? p !== 'FULL_DAY' : true,
  )
  const visiblePeriods = modePeriods.filter((p) => !s.removedPeriods.includes(p))
  const removedVisible = modePeriods.filter((p) => s.removedPeriods.includes(p))
  const visiblePartials = visiblePeriods.filter((p) => p !== 'FULL_DAY')
  // "Por período" precisa manter ao menos um período parcial
  const canRemove = (p: SpacePeriod) =>
    p !== 'FULL_DAY' && (s.rentalMode === 'BOTH' || visiblePartials.length > 1)
  const removePeriod = (p: SpacePeriod) => update({ removedPeriods: [...s.removedPeriods, p] })
  const restorePeriod = (p: SpacePeriod) => update({ removedPeriods: s.removedPeriods.filter((x) => x !== p) })

  const addCustomInfra = () => {
    const value = newInfra.trim()
    if (!value || s.customInfra.some((x) => x.toLowerCase() === value.toLowerCase())) return
    update({ customInfra: [...s.customInfra, value] })
    setNewInfra('')
  }

  const MAX_PHOTOS = 5

  const handleFiles = async (files: FileList | null) => {
    if (!files?.length) return
    const room = MAX_PHOTOS - s.photos.length
    if (room <= 0) {
      setError(`Máximo de ${MAX_PHOTOS} fotos.`)
      return
    }
    const toSend = Array.from(files).slice(0, room)
    setUploading(true)
    setError(null)
    try {
      const urls = await Promise.all(toSend.map((f) => api.spaces.uploadPhoto(f)))
      setS((prev) => ({ ...prev, photos: [...prev.photos, ...urls].slice(0, MAX_PHOTOS) }))
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Falha ao enviar a foto')
    } finally {
      setUploading(false)
    }
  }

  const handleVideo = async (file: File | undefined) => {
    if (!file) return
    setUploadingVideo(true)
    setError(null)
    try {
      const url = await api.spaces.uploadPhoto(file) // mesmo bucket público
      setS((prev) => ({ ...prev, videoUrl: url }))
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Falha ao enviar o vídeo')
    } finally {
      setUploadingVideo(false)
    }
  }

  const finish = async () => {
    setSaving(true)
    setError(null)
    const input: SpaceInput = {
      name: s.name,
      description: s.description,
      address: s.address,
      city: s.city,
      state: s.state,
      capacityStanding: s.capacityStanding,
      capacitySeated: Math.round(s.capacityStanding * 0.7),
      parkingSpots: 0,
      cleaningFee: s.cleaningFee,
      depositAmount: s.depositAmount,
      status: 'ACTIVE',
      allowsMultiDay: s.allowsMultiDay,
      rentalMode: s.rentalMode,
      maxRentalDays: s.maxRentalDays,
      photos: s.photos,
      videoUrl: s.videoUrl.trim() || null,
      // Só os períodos do modo escolhido e com valor preenchido — período sem
      // valor não é ofertado ao cliente.
      pricing: visiblePeriods
        .filter((p) => s.prices[p] > 0)
        .map((p) => ({
          period: p,
          price: s.prices[p],
          weekendMultiplier: s.weekendMultiplier,
          checkIn: s.periodTimes[p].checkIn,
          checkOut: s.periodTimes[p].checkOut,
        })),
      rules: s.rules.map((r) => ({ description: r.description, isAllowed: r.isAllowed })),
      infra: s.infra,
      customInfra: s.customInfra,
      eventTypes: s.eventTypes,
      addons: s.addons.map((a) => ({ name: a.name, pricingType: 'FLAT' as const, price: a.price, isMandatory: false, stock: null })),
    }
    if (input.pricing.length === 0) {
      setError('Informe o valor de pelo menos um período na etapa de Precificação.')
      setSaving(false)
      return
    }
    try {
      if (isEdit && id) await api.spaces.update(id, input)
      else await api.spaces.create(input)
      navigate('/anfitriao/espacos')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível salvar o espaço')
      setSaving(false)
    }
  }

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="text-2xl font-semibold sm:text-3xl">{isEdit ? 'Editar espaço' : 'Cadastrar espaço'}</h1>

      {/* Stepper */}
      <ol className="mt-5 flex items-center gap-1">
        {STEPS.map((label, i) => (
          <li key={label} className="flex flex-1 items-center gap-1">
            <button
              onClick={() => setStep(i)}
              className={cn(
                'flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full text-xs font-medium',
                i < step ? 'bg-success text-white' : i === step ? 'bg-content text-white' : 'bg-surface-alt text-content-muted',
              )}
            >
              {i < step ? <Check className="h-3.5 w-3.5" /> : i + 1}
            </button>
            {i < STEPS.length - 1 && <span className={cn('h-px flex-1', i < step ? 'bg-success' : 'bg-line')} />}
          </li>
        ))}
      </ol>
      <p className="mt-2 text-sm font-medium text-content-muted">
        Etapa {step + 1} de {STEPS.length} — {STEPS[step]}
      </p>

      <div className="mt-6 rounded-card border border-line bg-white p-6">
        {step === 0 && (
          <div className="space-y-4">
            <Input label="Nome do espaço" value={s.name} onChange={(e) => update({ name: e.target.value })} placeholder="Ex.: Villa Jardim Imperial" />
            <Textarea label="Descrição" value={s.description} onChange={(e) => update({ description: e.target.value })} rows={4} />
            <Input label="Endereço" value={s.address} onChange={(e) => update({ address: e.target.value })} />
            <div className="grid grid-cols-[1fr_120px] gap-3">
              <Input label="Cidade" value={s.city} onChange={(e) => update({ city: e.target.value })} />
              <Input label="Estado" maxLength={2} value={s.state} onChange={(e) => update({ state: e.target.value })} />
            </div>
            <Input
              label="Capacidade (em pé)"
              type="number"
              value={s.capacityStanding || ''}
              onChange={(e) => update({ capacityStanding: Number(e.target.value) })}
            />
            <div>
              <p className="mb-2 text-sm font-medium">Eventos aceitos</p>
              <div className="flex flex-wrap gap-2">
                {ALL_EVENTS.map((t) => {
                  const on = s.eventTypes.includes(t)
                  return (
                    <button
                      key={t}
                      type="button"
                      onClick={() => update({ eventTypes: on ? s.eventTypes.filter((x) => x !== t) : [...s.eventTypes, t] })}
                      className={cn('rounded-badge border px-3 py-1.5 text-sm', on ? 'border-content bg-content text-white' : 'border-line')}
                    >
                      {EVENT_TYPE_LABELS[t]}
                    </button>
                  )
                })}
              </div>
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="space-y-6">
            <div>
              <p className="mb-1 text-sm font-medium">Fotos ({s.photos.length}/{MAX_PHOTOS})</p>
              <p className="mb-3 text-sm text-content-muted">
                Adicione até {MAX_PHOTOS} fotos de alta qualidade. A primeira é a capa.
              </p>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {s.photos.map((url, i) => (
                  <div key={i} className="relative aspect-square overflow-hidden rounded-input border border-line">
                    <img src={url} alt={`Foto ${i + 1}`} className="h-full w-full object-cover" />
                    {i === 0 && (
                      <span className="absolute left-1 top-1 rounded-badge bg-primary px-1.5 py-0.5 text-xs font-medium text-white">
                        Capa
                      </span>
                    )}
                    <button
                      onClick={() => update({ photos: s.photos.filter((_, j) => j !== i) })}
                      className="absolute right-1 top-1 rounded-full bg-primary/80 p-1 text-white"
                      aria-label="Remover foto"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
                {s.photos.length < MAX_PHOTOS && (
                  <button
                    type="button"
                    disabled={uploading}
                    onClick={() => fileInputRef.current?.click()}
                    className="flex aspect-square flex-col items-center justify-center gap-1 rounded-input border-2 border-dashed border-line text-content-muted hover:border-accent disabled:opacity-60"
                  >
                    {uploading ? <Loader2 className="h-6 w-6 animate-spin" /> : <ImagePlus className="h-6 w-6" />}
                    <span className="text-xs">{uploading ? 'Enviando…' : 'Adicionar'}</span>
                  </button>
                )}
                {/* Slots vazios restantes — deixam explícito que cabem até MAX_PHOTOS fotos. */}
                {Array.from({ length: Math.max(0, MAX_PHOTOS - s.photos.length - 1) }).map((_, i) => (
                  <div
                    key={`empty-${i}`}
                    aria-hidden
                    className="flex aspect-square items-center justify-center rounded-input border border-dashed border-line/70 text-content-muted/40"
                  >
                    <ImagePlus className="h-5 w-5" />
                  </div>
                ))}
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    void handleFiles(e.target.files)
                    e.target.value = ''
                  }}
                />
              </div>
            </div>

            {/* Vídeo (opcional, 1) */}
            <div>
              <p className="mb-1 text-sm font-medium">Vídeo (opcional)</p>
              <p className="mb-3 text-sm text-content-muted">Um vídeo curto de apresentação do espaço.</p>
              {s.videoUrl ? (
                <div className="relative overflow-hidden rounded-input border border-line">
                  <video src={s.videoUrl} controls className="max-h-64 w-full bg-black" />
                  <button
                    onClick={() => update({ videoUrl: '' })}
                    className="absolute right-2 top-2 rounded-full bg-primary/80 p-1.5 text-white"
                    aria-label="Remover vídeo"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={uploadingVideo}
                  onClick={() => videoInputRef.current?.click()}
                  className="flex h-28 w-full flex-col items-center justify-center gap-1 rounded-input border-2 border-dashed border-line text-content-muted hover:border-accent disabled:opacity-60"
                >
                  {uploadingVideo ? <Loader2 className="h-6 w-6 animate-spin" /> : <Video className="h-6 w-6" />}
                  <span className="text-xs">{uploadingVideo ? 'Enviando…' : 'Adicionar vídeo'}</span>
                </button>
              )}
              <input
                ref={videoInputRef}
                type="file"
                accept="video/*"
                className="hidden"
                onChange={(e) => {
                  void handleVideo(e.target.files?.[0])
                  e.target.value = ''
                }}
              />
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            {/* Modo de aluguel — decidido primeiro; define quais períodos aparecem */}
            <div className="space-y-2">
              <p className="text-sm font-medium text-content">Modo de aluguel</p>
              <p className="text-xs text-content-muted">Defina se o espaço pode ser alugado por período, dia inteiro, ou ambos.</p>
              <div className="flex gap-2">
                {([['PERIOD', 'Por período'], ['FULL_DAY', 'Dia inteiro'], ['BOTH', 'Ambos']] as const).map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => update({ rentalMode: value })}
                    className={cn(
                      'flex-1 rounded-input border px-3 py-2 text-sm font-medium transition-colors',
                      s.rentalMode === value
                        ? 'border-accent bg-accent-soft text-accent-strong'
                        : 'border-line text-content-muted hover:border-primary/50',
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {/* Valores + horários por período */}
            <div className="space-y-2">
              <p className="text-sm font-medium text-content">Valores e horários por período</p>
              <p className="text-xs text-content-muted">
                Períodos sem valor não são ofertados ao cliente. O check-in e o check-out valem para cada período.
              </p>
              <div className="space-y-2">
                {visiblePeriods.map((p) => (
                  <div key={p} className="rounded-input border border-line p-3">
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <p className="text-sm font-semibold">{PERIOD_LABELS[p]}</p>
                      {canRemove(p) && (
                        <button
                          type="button"
                          onClick={() => removePeriod(p)}
                          className="inline-flex h-8 items-center gap-1 rounded-full px-2.5 text-xs font-semibold text-content-muted transition-colors duration-fast hover:bg-error-soft hover:text-error"
                          aria-label={`Remover o período ${PERIOD_LABELS[p]}`}
                        >
                          <X className="h-3.5 w-3.5" aria-hidden /> Remover
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_110px_110px]">
                      <Input
                        label="Valor (R$)"
                        type="number"
                        min={0}
                        value={s.prices[p] || ''}
                        onChange={(e) => update({ prices: { ...s.prices, [p]: Number(e.target.value) } })}
                      />
                      <Input
                        label="Check-in"
                        type="time"
                        value={s.periodTimes[p].checkIn}
                        onChange={(e) =>
                          update({ periodTimes: { ...s.periodTimes, [p]: { ...s.periodTimes[p], checkIn: e.target.value } } })
                        }
                      />
                      <Input
                        label="Check-out"
                        type="time"
                        value={s.periodTimes[p].checkOut}
                        onChange={(e) =>
                          update({ periodTimes: { ...s.periodTimes, [p]: { ...s.periodTimes[p], checkOut: e.target.value } } })
                        }
                      />
                    </div>
                  </div>
                ))}
              </div>
              {removedVisible.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 rounded-input border border-dashed border-line px-3 py-2.5">
                  <span className="text-xs font-semibold text-content-muted">Períodos removidos:</span>
                  {removedVisible.map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => restorePeriod(p)}
                      className="inline-flex h-8 items-center gap-1 rounded-full bg-surface-alt px-3 text-xs font-semibold text-content transition-colors duration-fast hover:bg-line"
                      aria-label={`Adicionar de volta o período ${PERIOD_LABELS[p]}`}
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden /> {PERIOD_LABELS[p]}
                    </button>
                  ))}
                </div>
              )}
              {s.rentalMode === 'BOTH' && visiblePeriods.includes('EVENING') && (
                <p className="rounded-input bg-surface-alt px-3 py-2 text-xs text-content-muted">
                  Com o valor da <strong>Noite</strong> preenchido, quem alugar o dia inteiro poderá
                  iniciar na noite anterior: os valores da noite e do dia inteiro são somados, o
                  check-in acontece no horário da noite da véspera e o check-out no horário do dia
                  inteiro do dia seguinte.
                </p>
              )}
            </div>

            <div>
              <LabelWithInfo
                label="Multiplicador de fim de semana"
                htmlFor="weekend-multiplier"
                info={
                  <>
                    <p className="font-medium text-content">Aumenta o preço nos fins de semana.</p>
                    <p className="mt-1">
                      É um fator que multiplica a diária de sexta a domingo. Exemplos:
                    </p>
                    <ul className="mt-1 list-disc space-y-0.5 pl-4">
                      <li><strong>1.0</strong> = sem acréscimo (mesmo preço).</li>
                      <li><strong>1.2</strong> = +20% (diária de R$ 1.000 vira R$ 1.200).</li>
                      <li><strong>1.5</strong> = +50% (R$ 1.000 vira R$ 1.500).</li>
                    </ul>
                  </>
                }
              />
              <Input
                id="weekend-multiplier"
                type="number"
                step="0.1"
                value={s.weekendMultiplier || ''}
                onChange={(e) => update({ weekendMultiplier: Number(e.target.value) })}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Input label="Taxa de limpeza" type="number" value={s.cleaningFee || ''} onChange={(e) => update({ cleaningFee: Number(e.target.value) })} />
              <Input label="Caução" type="number" value={s.depositAmount || ''} onChange={(e) => update({ depositAmount: Number(e.target.value) })} />
            </div>

            {/* Multi-day + max days */}
            <div className="rounded-input border border-line p-3 space-y-3">
              <Checkbox
                checked={s.allowsMultiDay}
                onChange={(e) => update({ allowsMultiDay: e.target.checked })}
                label={
                  <span>
                    <span className="font-medium">Permitir aluguel de múltiplos dias</span>
                    <span className="mt-0.5 block text-xs text-content-muted">
                      O cliente poderá selecionar um intervalo de datas; o valor é somado por dia.
                    </span>
                  </span>
                }
              />
              {s.allowsMultiDay && (
                <Input
                  label="Máximo de dias por reserva"
                  type="number"
                  min={2}
                  max={365}
                  value={s.maxRentalDays || ''}
                  onChange={(e) => update({ maxRentalDays: Number(e.target.value) })}
                />
              )}
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-5">
            <div>
              <p className="mb-2 text-sm font-medium">Infraestrutura disponível</p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {ALL_INFRA.map((t) => (
                  <Checkbox
                    key={t}
                    checked={s.infra.includes(t)}
                    onChange={() => update({ infra: s.infra.includes(t) ? s.infra.filter((x) => x !== t) : [...s.infra, t] })}
                    label={
                      <span className="inline-flex items-center gap-2">
                        <LucideIcon name={INFRA_ICONS[t]} className="h-4 w-4 text-content-muted" />
                        {INFRA_LABELS[t]}
                      </span>
                    }
                  />
                ))}
              </div>

              {/* "Outro" — itens de infraestrutura personalizados */}
              <div className="mt-4">
                <p className="mb-1 text-sm font-medium">Outro</p>
                <p className="mb-2 text-xs text-content-muted">
                  Seu espaço tem algo que não está na lista? Adicione aqui (ex.: espaço kids, quadra, horta).
                </p>
                {s.customInfra.length > 0 && (
                  <div className="mb-2 flex flex-wrap gap-1.5">
                    {s.customInfra.map((item) => (
                      <span
                        key={item}
                        className="inline-flex items-center gap-1 rounded-badge border border-line bg-surface-alt px-2.5 py-1 text-xs"
                      >
                        {item}
                        <button
                          type="button"
                          aria-label={`Remover ${item}`}
                          onClick={() => update({ customInfra: s.customInfra.filter((x) => x !== item) })}
                          className="text-content-muted hover:text-error"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
                <div className="flex gap-2">
                  <input
                    value={newInfra}
                    placeholder="Ex.: Espaço kids"
                    onChange={(e) => setNewInfra(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault()
                        addCustomInfra()
                      }
                    }}
                    className="h-11 flex-1 rounded-input border-[1.5px] border-line-strong bg-white px-3 text-sm focus:border-accent focus:outline-none focus:ring-4 focus:ring-accent/15"
                  />
                  <Button variant="secondary" size="sm" onClick={addCustomInfra} disabled={!newInfra.trim()}>
                    <Plus className="h-4 w-4" /> Adicionar
                  </Button>
                </div>
              </div>
            </div>
            <div>
              <p className="mb-1 text-sm font-medium">Regras da casa</p>
              <p className="mb-3 text-xs text-content-muted">
                Defina o que é permitido e proibido no seu espaço. Clique nas sugestões abaixo para adicionar rapidamente.
              </p>

              {/* Sugestões rápidas */}
              <div className="mb-4 flex flex-wrap gap-1.5">
                {COMMON_RULES.filter(
                  (r) => !s.rules.some((existing) => existing.description.toLowerCase() === r.toLowerCase()),
                ).map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    onClick={() =>
                      update({
                        rules: [
                          ...s.rules,
                          { id: `r${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, description: suggestion, isAllowed: true },
                        ],
                      })
                    }
                    className="rounded-full border border-dashed border-line px-3 py-1 text-xs text-content-muted transition-colors hover:border-primary hover:text-primary"
                  >
                    + {suggestion}
                  </button>
                ))}
              </div>

              {/* Regras adicionadas */}
              <div className="space-y-2">
                {s.rules.map((rule, i) => (
                  <div
                    key={rule.id}
                    className={cn(
                      'flex flex-col gap-2 rounded-input border p-3 sm:flex-row sm:items-center',
                      rule.isAllowed ? 'border-success/30 bg-success/5' : 'border-error/30 bg-error/5',
                    )}
                  >
                    <input
                      value={rule.description}
                      placeholder="Descreva a regra..."
                      onChange={(e) => {
                        const rules = [...s.rules]
                        rules[i] = { ...rule, description: e.target.value }
                        update({ rules })
                      }}
                      className="h-11 w-full flex-1 rounded-input border-[1.5px] border-line-strong bg-white px-3 text-sm focus:border-accent focus:outline-none focus:ring-4 focus:ring-accent/15"
                    />
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          const rules = [...s.rules]
                          rules[i] = { ...rule, isAllowed: !rule.isAllowed }
                          update({ rules })
                        }}
                        className={cn(
                          'flex h-9 items-center gap-1.5 rounded-input px-3 text-xs font-medium transition-colors sm:flex-none',
                          rule.isAllowed
                            ? 'bg-success/15 text-success hover:bg-success/25'
                            : 'bg-error/15 text-error hover:bg-error/25',
                        )}
                      >
                        {rule.isAllowed ? (
                          <><Check className="h-3.5 w-3.5" /> Permitido</>
                        ) : (
                          <><X className="h-3.5 w-3.5" /> Proibido</>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => update({ rules: s.rules.filter((_, j) => j !== i) })}
                        aria-label="Remover regra"
                        className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-input text-content-muted hover:bg-error-soft hover:text-error"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() =>
                    update({
                      rules: [
                        ...s.rules,
                        { id: `r${Date.now()}`, description: '', isAllowed: true },
                      ],
                    })
                  }
                >
                  <Plus className="h-4 w-4" /> Adicionar regra personalizada
                </Button>
              </div>
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-3">
            <p className="text-sm text-content-muted">Serviços adicionais opcionais.</p>
            {s.addons.map((a, i) => (
              <div key={a.id} className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <input
                  placeholder="Nome do serviço"
                  value={a.name}
                  onChange={(e) => {
                    const addons = [...s.addons]
                    addons[i] = { ...a, name: e.target.value }
                    update({ addons })
                  }}
                  className="h-11 w-full flex-1 rounded-input border-[1.5px] border-line-strong px-3 text-sm focus:border-accent focus:outline-none focus:ring-4 focus:ring-accent/15"
                />
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    placeholder="R$"
                    value={a.price}
                    onChange={(e) => {
                      const addons = [...s.addons]
                      addons[i] = { ...a, price: Number(e.target.value) }
                      update({ addons })
                    }}
                    className="h-11 w-full flex-1 rounded-input border-[1.5px] border-line-strong px-3 text-sm focus:border-accent focus:outline-none focus:ring-4 focus:ring-accent/15 sm:w-24 sm:flex-none"
                  />
                  <button onClick={() => update({ addons: s.addons.filter((_, j) => j !== i) })} aria-label="Remover" className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-input text-content-muted hover:text-error">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
            <Button variant="ghost" size="sm" onClick={() => update({ addons: [...s.addons, { id: `a${Date.now()}`, name: '', price: 0 }] })}>
              <Plus className="h-4 w-4" /> Adicionar serviço
            </Button>
          </div>
        )}
      </div>

      {error && (
        <p role="alert" className="mt-4 rounded-input bg-error-soft px-4 py-3 text-sm font-medium text-error">{error}</p>
      )}

      {/* Navegação */}
      <div className="mt-5 flex justify-between">
        <Button variant="secondary" disabled={saving} onClick={() => (step === 0 ? navigate(-1) : setStep((p) => p - 1))}>
          {step === 0 ? 'Cancelar' : 'Voltar'}
        </Button>
        {last ? (
          <Button onClick={finish} loading={saving}>
            <Check className="h-4 w-4" /> {isEdit ? 'Salvar alterações' : 'Publicar espaço'}
          </Button>
        ) : (
          <Button onClick={() => setStep((p) => p + 1)}>Continuar</Button>
        )}
      </div>
    </div>
  )
}

/** Label com um botão "i" que abre um popover explicativo (ex.: multiplicador de FDS). */
