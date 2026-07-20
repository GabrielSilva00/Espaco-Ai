import type {
  AddonPricingType,
  Booking,
  BookingStatus,
  CancellationPolicy,
  EventType,
  InfraType,
  PaymentMethod,
  SpacePeriod,
} from '@/types'

/** Taxa de serviço padrão da plataforma (comissão de 12%). Configurável em runtime — ver `utils/platformFee.ts`. */
export const PLATFORM_FEE_RATE = 0.12

export const EVENT_TYPE_LABELS: Record<EventType, string> = {
  WEDDING: 'Casamento',
  CORPORATE: 'Palestra',
  BIRTHDAY: 'Aniversário',
  GRADUATION: 'Formatura',
  WORKSHOP: 'Workshop',
  PARTY: 'Confraternização',
  SHOW: 'Shows',
  ANY: 'Outros eventos',
}

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  PIX: 'Pix',
  CASH: 'Dinheiro',
  CARD: 'Cartão',
  TRANSFER: 'Transferência',
  OTHER: 'Outro',
}

export const PERIOD_LABELS: Record<SpacePeriod, string> = {
  MORNING: 'Manhã',
  AFTERNOON: 'Tarde',
  EVENING: 'Noite',
  FULL_DAY: 'Dia inteiro',
  HOURLY: 'Por hora',
}

export const PERIOD_HOURS: Record<SpacePeriod, string> = {
  MORNING: '08h – 12h',
  AFTERNOON: '12h – 18h',
  EVENING: '18h – 02h',
  FULL_DAY: '08h – 02h',
  HOURLY: 'por hora',
}

export const INFRA_LABELS: Record<InfraType, string> = {
  POOL: 'Piscina',
  BBQ: 'Churrasqueira',
  KITCHEN: 'Cozinha equipada',
  STAGE: 'Palco',
  PARKING: 'Estacionamento',
  WIFI: 'Wi-Fi',
  ACCESSIBILITY: 'Acessibilidade',
  ACOUSTIC: 'Tratamento acústico',
  AIR_CONDITIONING: 'Ar-condicionado',
  GENERATOR: 'Gerador',
}

/** Nome do ícone Lucide correspondente a cada infraestrutura. */
export const INFRA_ICONS: Record<InfraType, string> = {
  POOL: 'Waves',
  BBQ: 'Flame',
  KITCHEN: 'CookingPot',
  STAGE: 'Drama',
  PARKING: 'Car',
  WIFI: 'Wifi',
  ACCESSIBILITY: 'Accessibility',
  ACOUSTIC: 'Music2',
  AIR_CONDITIONING: 'Snowflake',
  GENERATOR: 'Zap',
}

export const EVENT_TYPE_ICONS: Record<EventType, string> = {
  WEDDING: 'Heart',
  CORPORATE: 'Presentation',
  BIRTHDAY: 'Cake',
  GRADUATION: 'GraduationCap',
  WORKSHOP: 'Briefcase',
  PARTY: 'PartyPopper',
  SHOW: 'Music',
  ANY: 'Sparkles',
}

/** Foto representativa de cada tipo de evento, usada nos cards da home. */
export const EVENT_TYPE_IMAGES: Record<EventType, string> = {
  WEDDING: '/images/event-types/wedding.webp',
  CORPORATE: '/images/event-types/corporate.webp',
  BIRTHDAY: '/images/event-types/birthday.webp',
  GRADUATION: '/images/event-types/graduation.webp',
  WORKSHOP: '/images/event-types/workshop.webp',
  PARTY: '/images/event-types/party.webp',
  SHOW: '/images/event-types/show.webp',
  ANY: '/images/event-types/party.webp',
}

export const BOOKING_STATUS_LABELS: Record<BookingStatus, string> = {
  PENDING: 'Pendente',
  CONFIRMED: 'Confirmada',
  COMPLETED: 'Concluída',
  CANCELLED: 'Cancelada',
}

/** Classes de cor (texto/fundo) por status de reserva. */
export const BOOKING_STATUS_STYLES: Record<BookingStatus, string> = {
  PENDING: 'bg-accent/10 text-accent-hover',
  CONFIRMED: 'bg-success/10 text-success',
  COMPLETED: 'bg-content/5 text-content-muted',
  CANCELLED: 'bg-error/10 text-error',
}

export const ADDON_PRICING_LABELS: Record<AddonPricingType, string> = {
  PER_UNIT: 'por unidade',
  PER_GUEST: 'por convidado',
  FLAT: 'valor fixo',
}

export const CANCELLATION_POLICY_LABELS: Record<CancellationPolicy, string> = {
  FLEXIBLE: 'Flexível — reembolso total até 7 dias antes',
  MODERATE: 'Moderada — reembolso total até 15 dias antes',
  STRICT: 'Rígida — reembolso total até 30 dias antes',
}

export const CANCELLATION_POLICY_DAYS: Record<CancellationPolicy, number> = {
  FLEXIBLE: 7,
  MODERATE: 15,
  STRICT: 30,
}

/** Categorias exibidas na home (subset de eventos com destaque visual). */
export const HOME_CATEGORIES: EventType[] = [
  'WEDDING',
  'CORPORATE',
  'BIRTHDAY',
  'GRADUATION',
  'WORKSHOP',
  'PARTY',
  'SHOW',
]

/**
 * Situação de pagamento de um aluguel manual, exibida no painel/detalhes:
 * - `MANUAL`: registrado por fora, ainda sem link nem pagamento.
 * - `AWAITING_LINK`: link de pagamento gerado, aguardando pagamento do cliente.
 * - `AWAITING_CONFIRMATION`: cliente iniciou o pagamento pelo link; aguardando
 *   a confirmação (webhook do gateway ou confirmação do anfitrião).
 * - `PAYMENT_LINK`: pago pelo cliente via link de pagamento.
 * - `PAID`: marcado como pago manualmente (fora da plataforma).
 */
export type ManualPaymentDisplay =
  | 'MANUAL'
  | 'AWAITING_LINK'
  | 'AWAITING_CONFIRMATION'
  | 'PAYMENT_LINK'
  | 'PAID'

export const MANUAL_PAYMENT_LABELS: Record<ManualPaymentDisplay, string> = {
  MANUAL: 'Manual',
  AWAITING_LINK: 'Aguardando pagamento',
  AWAITING_CONFIRMATION: 'Processando pagamento',
  PAYMENT_LINK: 'Link de pagamento',
  PAID: 'Pago',
}

/** Classes de cor (texto/fundo) por situação de pagamento manual. */
export const MANUAL_PAYMENT_STYLES: Record<ManualPaymentDisplay, string> = {
  MANUAL: 'bg-content/5 text-content-muted',
  AWAITING_LINK: 'bg-accent/15 text-accent-hover',
  AWAITING_CONFIRMATION: 'bg-accent/15 text-accent-hover',
  PAYMENT_LINK: 'bg-success/10 text-success',
  PAID: 'bg-success/10 text-success',
}

/** Deriva a situação de pagamento de um aluguel manual a partir da reserva. */
export function manualPaymentDisplay(booking: Booking): ManualPaymentDisplay {
  if (booking.isPaid && booking.manualPaymentType === 'PAYMENT_LINK') return 'PAYMENT_LINK'
  if (booking.isPaid) return 'PAID'
  if (booking.paymentLinkToken && booking.manualPaymentType === 'PAYMENT_LINK') {
    return 'AWAITING_CONFIRMATION'
  }
  if (booking.paymentLinkToken) return 'AWAITING_LINK'
  return 'MANUAL'
}
