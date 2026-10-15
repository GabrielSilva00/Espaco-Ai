/**
 * Modelo de domínio do GFespaço.
 * Espelha as entidades do schema Supabase (Fase 8). Sem `any`.
 */

// ----------------------------------------------------------------------------
// Enums / unions de domínio
// ----------------------------------------------------------------------------

export type UserRole = 'CLIENT' | 'HOST' | 'BOTH' | 'ADMIN'

export type EventType =
  | 'WEDDING'
  | 'CORPORATE' // exibido como "Palestra"
  | 'BIRTHDAY'
  | 'GRADUATION'
  | 'WORKSHOP'
  | 'PARTY'
  | 'SHOW'
  | 'ANY'

export type SpacePeriod = 'MORNING' | 'AFTERNOON' | 'EVENING' | 'FULL_DAY' | 'HOURLY'

export type InfraType =
  | 'POOL'
  | 'BBQ'
  | 'KITCHEN'
  | 'STAGE'
  | 'PARKING'
  | 'WIFI'
  | 'ACCESSIBILITY'
  | 'ACOUSTIC'
  | 'AIR_CONDITIONING'
  | 'GENERATOR'

export type AddonPricingType = 'PER_UNIT' | 'PER_GUEST' | 'FLAT'

export type BookingStatus = 'PENDING' | 'CONFIRMED' | 'COMPLETED' | 'CANCELLED'

/**
 * Origem do pagamento de um aluguel manual. `MANUAL` = combinado por fora da
 * plataforma; `PAYMENT_LINK` = pago pelo cliente via link de pagamento gerado.
 */
export type ManualPaymentType = 'MANUAL' | 'PAYMENT_LINK'

export type ContractStatus = 'DRAFT' | 'PENDING_SIGNATURE' | 'SIGNED' | 'CANCELLED'

export type CancellationPolicy = 'FLEXIBLE' | 'MODERATE' | 'STRICT'

export type TransactionType = 'PAYMENT' | 'PAYOUT' | 'REFUND'

export type TransactionStatus = 'PENDING' | 'COMPLETED' | 'FAILED' | 'CANCELLED'

/** Forma de pagamento informada em aluguéis manuais (fora da plataforma). */
export type PaymentMethod = 'PIX' | 'CASH' | 'CARD' | 'TRANSFER' | 'OTHER'

export type SpaceStatus = 'ACTIVE' | 'PAUSED' | 'DRAFT'

// ----------------------------------------------------------------------------
// Entidades
// ----------------------------------------------------------------------------

export interface User {
  id: string
  /** Slug canônico para a URL do perfil público (/anfitriao/<slug>). */
  slug?: string
  name: string
  email: string
  cpf: string
  phone: string
  avatar: string | null
  city: string
  state: string
  role: UserRole
  isVerified: boolean
  /** E-mail confirmado por código? Exigido para o cliente concluir uma reserva. */
  emailVerified: boolean
  /** Só no modo demonstração: conta criada pelo Google, sem senha própria. */
  hasPassword?: boolean
  createdAt: string
}

export interface HostProfile {
  id: string
  /** Número sequencial legível (1, 2, 3...) gerado pelo banco. Só exibição. */
  numero?: number
  userId: string
  cpfCnpj: string
  bankInfo: {
    bank: string
    agency: string
    account: string
    personType: 'PF' | 'PJ'
  }
  bio: string
  responseRate: number // 0-100
  responseTime: string // ex.: "em até 1 hora"
  isSuperHost: boolean
  memberSince: string
  eventCount: number
  contractTemplateId: string | null
  /** Mercado Pago (split): preenchido quando o anfitrião conecta a conta. */
  mpCollectorId?: string | null
  mpEmail?: string | null
  /** Telefone de contato do anfitrião (edições nas configurações). */
  phone?: string | null
  /** WhatsApp de contato do anfitrião. */
  whatsapp?: string | null
  /** Tipo de pessoa (fiscal): física ou jurídica. */
  personType?: 'PF' | 'PJ'
  /** Razão social (quando PJ). */
  companyName?: string | null
  /** Preferências de notificação do anfitrião. */
  notificationPrefs?: HostNotificationPrefs
  /** Preferências de aceitação de reservas. */
  bookingPrefs?: HostBookingPrefs
  /** E-mail de contato verificado (confirmado via código/link). */
  emailVerified?: boolean
  /** Telefone verificado (confirmado via SMS/WhatsApp). */
  phoneVerified?: boolean
}

/** Canais/eventos que o anfitrião deseja ser notificado. */
export interface HostNotificationPrefs {
  bookings: boolean
  messages: boolean
  reminders: boolean
  news: boolean
}

/** Regras de aceitação de reservas configuráveis pelo anfitrião. */
export interface HostBookingPrefs {
  /** Reservas confirmadas automaticamente (sem aprovação manual). */
  autoApprove: boolean
  /** Antecedência mínima (em dias) para aceitar uma reserva. */
  minNoticeDays: number
  /** Política de cancelamento padrão aplicada às novas reservas. */
  defaultCancellationPolicy: CancellationPolicy
}

export interface SpacePhoto {
  id: string
  url: string
  order: number
  isCover: boolean
}

export interface SpacePricing {
  period: SpacePeriod
  price: number
  weekendMultiplier: number // ex.: 1.2 = +20%
  /** Horário de check-in deste período (ex.: "18:00"). */
  checkIn: string | null
  /** Horário de check-out deste período (ex.: "02:00"). */
  checkOut: string | null
}

export interface SpaceRule {
  id: string
  description: string
  isAllowed: boolean
}

export interface SpaceAddon {
  id: string
  name: string
  pricingType: AddonPricingType
  price: number
  isMandatory: boolean
  stock: number | null
}

export interface Space {
  id: string
  /** Número sequencial legível (1, 2, 3...) gerado pelo banco. Só exibição. */
  numero?: number
  hostId: string
  /** Slug canônico para a URL (/espaco/<slug>). Gerado do nome no banco. */
  slug?: string
  name: string
  description: string
  address: string
  city: string
  state: string
  lat: number
  lng: number
  capacityStanding: number
  capacitySeated: number
  parkingSpots: number
  cleaningFee: number
  depositAmount: number
  status: SpaceStatus
  rating: number
  reviewCount: number
  photos: SpacePhoto[]
  /** Vídeo de apresentação (opcional; URL pública). */
  videoUrl?: string | null
  pricing: SpacePricing[]
  rules: SpaceRule[]
  infra: InfraType[]
  eventTypes: EventType[]
  addons: SpaceAddon[]
  /** Permite reservar mais de um dia num único aluguel (intervalo de datas). */
  allowsMultiDay?: boolean
  /**
   * Modo de aluguel definido pelo anfitrião:
   * - 'PERIOD': aluga por período (manhã, tarde, noite)
   * - 'FULL_DAY': aluga o dia inteiro
   * - 'BOTH': o cliente pode escolher entre período ou dia inteiro
   */
  rentalMode?: 'PERIOD' | 'FULL_DAY' | 'BOTH'
  /** Máximo de dias que o usuário pode selecionar para alugar (definido pelo anfitrião). */
  maxRentalDays?: number | null
  /** Itens de infraestrutura personalizados ("Outro") adicionados pelo anfitrião. */
  customInfra?: string[]
  /** Total de reservas confirmadas (incrementado a cada booking). */
  bookingCount: number
  /** Total de visualizações da página do espaço. */
  viewCount: number
  createdAt: string
}

export interface BookingAddon {
  addonId: string
  name: string
  quantity: number
  price: number
}

export interface PriceBreakdown {
  base: number
  weekendAdjustment: number
  cleaningFee: number
  addonsTotal: number
  serviceFee: number // comissão da plataforma cobrada do cliente
  /** Valor da noite anterior quando a reserva de dia inteiro inicia na véspera. */
  previousEveningBase?: number
  total: number
}

export interface Booking {
  id: string
  /** Número sequencial legível (1, 2, 3...) gerado pelo banco. Só exibição. */
  numero?: number
  spaceId: string
  clientId: string
  eventType: EventType
  date: string // ISO yyyy-MM-dd (início, quando há intervalo)
  /** Data final do intervalo (reservas de múltiplos dias). Ausente = 1 dia. */
  endDate?: string | null
  period: SpacePeriod
  /**
   * Reserva de dia inteiro que começa na noite do dia anterior (o cliente paga
   * o período Noite da véspera + o(s) dia(s) inteiro(s)).
   */
  startsPreviousEvening?: boolean
  guestsCount: number
  status: BookingStatus
  breakdown: PriceBreakdown
  totalPrice: number
  addons: BookingAddon[]
  contractId: string | null
  createdAt: string
  /** true quando o anfitrião registrou um aluguel manual (fora da plataforma). */
  isManual?: boolean
  /** Dados do cliente offline (só em reservas manuais). */
  clientName?: string | null
  clientCpf?: string | null
  clientPhone?: string | null
  clientEmail?: string | null
  /** Forma de pagamento combinada e se já foi pago (só em reservas manuais). */
  paymentMethod?: PaymentMethod | null
  isPaid?: boolean
  /**
   * Origem do pagamento de um aluguel manual. Nasce `MANUAL`; ao ser pago via
   * link de pagamento, passa a `PAYMENT_LINK`.
   */
  manualPaymentType?: ManualPaymentType | null
  /** Token do link de pagamento gerado (só em reservas manuais). */
  paymentLinkToken?: string | null
  /** Justificativa do cancelamento. Obrigatória quando quem cancela é o anfitrião. */
  cancellationReason?: string | null
  /** Reserva de boas-vindas do anfitrião: sem taxa de serviço (decidido pelo servidor). */
  feeWaived?: boolean
}

export interface ContractTemplate {
  id: string
  hostId: string
  /** Nome do modelo, exibido na lista de modelos do anfitrião. */
  name: string
  cancellationPolicy: CancellationPolicy
  depositAmount: number
  depositReleaseDays: number
  checkInTime: string
  checkOutTime: string
  toleranceMinutes: number
  damageClause: string
  additionalClauses: string
  /** Corpo livre de um modelo importado (parsing real pendente de backend). */
  bodyMarkdown?: string
  /** Modelo usado por padrão na geração automática de contratos do anfitrião. */
  isDefault?: boolean
}

export interface Contract {
  id: string
  /** Número sequencial legível (1, 2, 3...) gerado pelo banco. Só exibição. */
  numero?: number
  bookingId: string
  contractNumber: string
  status: ContractStatus
  cancellationPolicy: CancellationPolicy
  signedByClientAt: string | null
  signedByHostAt: string | null
  signatureHash: string | null
  createdAt: string
  // Snapshot das partes (preenchido no servidor; evita ler perfis publicamente)
  hostName?: string | null
  hostDoc?: string | null
  clientName?: string | null
  clientDoc?: string | null
}

export interface Review {
  id: string
  bookingId: string
  spaceId: string
  userId: string
  authorName: string
  authorAvatar: string | null
  rating: number
  comment: string
  createdAt: string
}

export interface Message {
  id: string
  conversationId: string
  senderId: string
  content: string
  readAt: string | null
  createdAt: string
}

export interface Conversation {
  id: string
  participantIds: string[]
  spaceId: string | null
  lastMessageAt: string
  lastMessagePreview: string
  unreadCount: number
}

export interface Transaction {
  id: string
  /** Número sequencial legível (1, 2, 3...) gerado pelo banco. Só exibição. */
  numero?: number
  bookingId: string | null
  type: TransactionType
  description: string
  amount: number
  platformFee: number
  /** Taxa cobrada pelo Mercado Pago (deduzida do repasse ao anfitrião). */
  mpFee?: number
  netAmount: number
  status: TransactionStatus
  createdAt: string
}

export interface BlockedDate {
  id: string
  spaceId: string
  date: string
}

/** Anfitrião listado no painel do desenvolvedor (com status do Mercado Pago). */
export interface AdminHost {
  userId: string
  name: string
  email: string
  mpConnected: boolean
  mpCollectorId: string | null
  mpConnectedAt: string | null
  spaceCount: number
  memberSince: string | null
}

/** Configurações globais de contato do site (editáveis pelo desenvolvedor/admin). */
export interface SiteContact {
  email: string
  phone: string
  whatsapp: string
}

/** Feature flags controladas pelo desenvolvedor (painel /admin/desenvolvedor). */
export interface FeatureFlags {
  /** Exibe o botão de login/cadastro com Google. */
  googleLoginEnabled: boolean
  /** Exibe o botão de login/cadastro com Apple. */
  appleLoginEnabled: boolean
  /** Texto "Desenvolvido por" exibido no rodapé (vazio = oculto). */
  developedBy: string
}

/** Redes sociais suportadas no rodapé do site. */
export type SocialNetwork =
  | 'instagram'
  | 'facebook'
  | 'linkedin'
  | 'youtube'
  | 'twitter'
  | 'tiktok'
  | 'whatsapp'

/** Configuração de uma rede social: se aparece no rodapé e para onde aponta. */
export interface SocialLink {
  enabled: boolean
  url: string
}

/** Redes sociais exibidas no rodapé (editáveis pelo desenvolvedor/admin). */
export type SocialLinks = Record<SocialNetwork, SocialLink>

/** Configurações operacionais da plataforma (editáveis pelo desenvolvedor/admin). */
export interface PlatformSettings {
  /** Taxa de serviço da plataforma como fração (ex.: 0.05 = 5%). */
  serviceFeeRate: number
  /** Boas-vindas: quantas reservas de cada anfitrião saem sem taxa (0 desliga). */
  welcomeFreeBookings: number
  /** Boas-vindas: validade em meses a partir do primeiro anúncio. 0 = sem prazo. */
  welcomeMonths: number
}

/** Situação da oferta de boas-vindas de um anfitrião. */
export interface HostWelcomeStatus {
  quota: number
  used: number
  remaining: number
  /** ISO: até quando as reservas sem taxa valem. Nulo = sem prazo. */
  validUntil: string | null
}

/**
 * Configuração de SMTP para os e-mails transacionais (editável pelo admin).
 * A senha nunca é devolvida ao cliente — `hasPassword` indica se já existe uma.
 */
export interface EmailSettings {
  enabled: boolean
  smtpHost: string
  smtpPort: number
  smtpUser: string
  fromName: string
  fromEmail: string
  hasPassword: boolean
}

// ----------------------------------------------------------------------------
// Tipos auxiliares de UI / serviços
// ----------------------------------------------------------------------------

export interface Paginated<T> {
  data: T[]
  meta: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
}

export interface SearchFilters {
  query?: string
  /** Filtro por cidade (campo dedicado na busca). */
  city?: string
  /** Inclui as cidades a até N km da cidade buscada (sem `city`, é ignorado). */
  radiusKm?: number
  eventTypes?: EventType[]
  date?: string
  guests?: number
  minPrice?: number
  maxPrice?: number
  minCapacity?: number
  infra?: InfraType[]
  minRating?: number
  sort?: 'relevance' | 'price_asc' | 'price_desc' | 'rating'
  page?: number
  limit?: number
}
