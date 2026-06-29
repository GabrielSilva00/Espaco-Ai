import type {
  AddonPricingType,
  BookingStatus,
  CancellationPolicy,
  EventType,
  InfraType,
  SpacePeriod,
} from '@/types'

/** Taxa de serviço da plataforma (comissão), aplicada sobre o subtotal. */
export const PLATFORM_FEE_RATE = 0.05

export const EVENT_TYPE_LABELS: Record<EventType, string> = {
  WEDDING: 'Casamento',
  CORPORATE: 'Corporativo',
  BIRTHDAY: 'Aniversário',
  GRADUATION: 'Formatura',
  WORKSHOP: 'Workshop',
  PHOTOSHOOT: 'Social',
  BABY_SHOWER: 'Chá de Bebê',
  QUINCEANERA: '15 Anos',
  PARTY: 'Confraternização',
  SHOW: 'Shows',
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
  CORPORATE: 'Briefcase',
  BIRTHDAY: 'Cake',
  GRADUATION: 'GraduationCap',
  WORKSHOP: 'Presentation',
  PHOTOSHOOT: 'Users',
  BABY_SHOWER: 'Baby',
  QUINCEANERA: 'Crown',
  PARTY: 'PartyPopper',
  SHOW: 'Music',
}

/** Ilustração (imagem) correspondente a cada tipo de evento, usada na home. */
export const EVENT_TYPE_IMAGES: Record<EventType, string> = {
  WEDDING: '/images/event-types/wedding.svg',
  CORPORATE: '/images/event-types/corporate.svg',
  BIRTHDAY: '/images/event-types/birthday.svg',
  GRADUATION: '/images/event-types/graduation.svg',
  WORKSHOP: '/images/event-types/workshop.svg',
  PHOTOSHOOT: '/images/event-types/photoshoot.svg',
  BABY_SHOWER: '/images/event-types/baby_shower.svg',
  QUINCEANERA: '/images/event-types/quinceanera.svg',
  PARTY: '/images/event-types/party.svg',
  SHOW: '/images/event-types/show.svg',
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
  'CORPORATE',
  'SHOW',
  'WEDDING',
  'GRADUATION',
  'WORKSHOP',
  'BIRTHDAY',
  'PHOTOSHOOT',
  'PARTY',
]
