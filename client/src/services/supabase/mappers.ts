import type {
  Booking,
  Contract,
  ContractTemplate,
  Conversation,
  HostProfile,
  Message,
  Review,
  Space,
  Transaction,
  User,
} from '@/types'
import type {
  BookingRow,
  ContractRow,
  ContractTemplateRow,
  ConversationRow,
  HostProfileRow,
  MessageRow,
  ProfileRow,
  ReviewRow,
  SpaceRow,
  TransactionRow,
} from './rows'

export const toUser = (r: ProfileRow): User => ({
  id: r.id,
  slug: r.slug ?? undefined,
  name: r.name,
  email: r.email,
  cpf: r.cpf,
  phone: r.phone,
  avatar: r.avatar,
  city: r.city,
  state: r.state,
  role: r.role,
  isVerified: r.is_verified,
  emailVerified: r.email_verified ?? false,
  createdAt: r.created_at,
})

export const toHostProfile = (r: HostProfileRow): HostProfile => ({
  id: r.id,
  userId: r.user_id,
  cpfCnpj: r.cpf_cnpj ?? '',
  // A view pública não expõe bank_info — defensivo para não quebrar a UI.
  bankInfo: r.bank_info ?? { bank: '', agency: '', account: '', personType: 'PF' },
  bio: r.bio,
  responseRate: r.response_rate,
  responseTime: r.response_time,
  isSuperHost: r.is_super_host,
  memberSince: r.member_since,
  eventCount: r.event_count,
  contractTemplateId: r.contract_template_id,
  mpCollectorId: r.mp_collector_id,
  mpEmail: r.mp_email,
  phone: r.phone ?? null,
  whatsapp: r.whatsapp ?? null,
  personType: r.person_type ?? undefined,
  companyName: r.company_name ?? null,
  notificationPrefs: r.notification_prefs ?? undefined,
  bookingPrefs: r.booking_prefs ?? undefined,
  emailVerified: r.email_verified ?? false,
  phoneVerified: r.phone_verified ?? false,
})

export const toSpace = (r: SpaceRow): Space => ({
  id: r.id,
  hostId: r.host_id,
  slug: r.slug ?? undefined,
  name: r.name,
  description: r.description,
  address: r.address,
  city: r.city,
  state: r.state,
  lat: r.lat,
  lng: r.lng,
  capacityStanding: r.capacity_standing,
  capacitySeated: r.capacity_seated,
  parkingSpots: r.parking_spots,
  cleaningFee: Number(r.cleaning_fee),
  depositAmount: Number(r.deposit_amount),
  status: r.status,
  rating: Number(r.rating),
  reviewCount: r.review_count,
  infra: r.infra ?? [],
  eventTypes: r.event_types ?? [],
  photos: (r.space_photos ?? [])
    .slice()
    .sort((a, b) => a.order - b.order)
    .map((p) => ({ id: p.id, url: p.url, order: p.order, isCover: p.is_cover })),
  pricing: (r.space_pricing ?? []).map((p) => ({
    period: p.period,
    price: Number(p.price),
    weekendMultiplier: Number(p.weekend_multiplier),
    checkIn: p.check_in ?? null,
    checkOut: p.check_out ?? null,
  })),
  rules: (r.space_rules ?? []).map((rl) => ({
    id: rl.id,
    description: rl.description,
    isAllowed: rl.is_allowed,
  })),
  addons: (r.space_addons ?? []).map((a) => ({
    id: a.id,
    name: a.name,
    pricingType: a.pricing_type,
    price: Number(a.price),
    isMandatory: a.is_mandatory,
    stock: a.stock,
  })),
  allowsMultiDay: r.allows_multi_day ?? false,
  videoUrl: r.video_url ?? null,
  rentalMode: r.rental_mode ?? 'BOTH',
  maxRentalDays: r.max_rental_days ?? null,
  customInfra: r.custom_infra ?? [],
  bookingCount: r.booking_count ?? 0,
  viewCount: r.view_count ?? 0,
  createdAt: r.created_at,
})

export const toBooking = (r: BookingRow): Booking => ({
  id: r.id,
  spaceId: r.space_id,
  clientId: r.client_id,
  eventType: r.event_type,
  date: r.date,
  endDate: r.end_date ?? null,
  period: r.period,
  startsPreviousEvening: r.starts_previous_evening ?? false,
  guestsCount: r.guests_count,
  status: r.status,
  breakdown: r.breakdown,
  totalPrice: Number(r.total_price),
  addons: (r.addons ?? []).map((a) => ({
    addonId: a.addonId,
    name: a.name,
    quantity: Number(a.quantity),
    price: Number(a.price),
  })),
  contractId: null,
  createdAt: r.created_at,
  isManual: r.is_manual ?? false,
  clientName: r.client_name ?? null,
  clientCpf: r.client_cpf ?? null,
  clientPhone: r.client_phone ?? null,
  clientEmail: r.client_email ?? null,
  paymentMethod: r.payment_method ?? null,
  isPaid: r.is_paid ?? false,
  manualPaymentType: r.manual_payment_type ?? null,
  paymentLinkToken: r.payment_link_token ?? null,
  cancellationReason: r.cancellation_reason ?? null,
})

export const toContract = (r: ContractRow): Contract => ({
  id: r.id,
  bookingId: r.booking_id,
  contractNumber: r.contract_number,
  status: r.status,
  cancellationPolicy: r.cancellation_policy,
  signedByClientAt: r.signed_by_client_at,
  signedByHostAt: r.signed_by_host_at,
  signatureHash: r.signature_hash,
  createdAt: r.created_at,
  hostName: r.host_name,
  hostDoc: r.host_doc,
  clientName: r.client_name,
  clientDoc: r.client_doc,
})

export const toContractTemplate = (r: ContractTemplateRow): ContractTemplate => ({
  id: r.id,
  hostId: r.host_id,
  name: r.name,
  cancellationPolicy: r.cancellation_policy,
  depositAmount: Number(r.deposit_amount),
  depositReleaseDays: r.deposit_release_days,
  checkInTime: r.check_in_time,
  checkOutTime: r.check_out_time,
  toleranceMinutes: r.tolerance_minutes,
  damageClause: r.damage_clause,
  additionalClauses: r.additional_clauses,
  bodyMarkdown: r.body_markdown ?? undefined,
  isDefault: r.is_default ?? false,
})

export const toReview = (r: ReviewRow): Review => ({
  id: r.id,
  bookingId: r.booking_id ?? '',
  spaceId: r.space_id,
  userId: r.user_id,
  authorName: r.author_name,
  authorAvatar: r.author_avatar,
  rating: r.rating,
  comment: r.comment,
  createdAt: r.created_at,
})

export const toConversation = (r: ConversationRow): Conversation => ({
  id: r.id,
  participantIds: r.participant_ids,
  spaceId: r.space_id,
  lastMessageAt: r.last_message_at,
  lastMessagePreview: r.last_message_preview,
  unreadCount: 0,
})

export const toMessage = (r: MessageRow): Message => ({
  id: r.id,
  conversationId: r.conversation_id,
  senderId: r.sender_id,
  content: r.content,
  readAt: r.read_at,
  createdAt: r.created_at,
})

export const toTransaction = (r: TransactionRow): Transaction => ({
  id: r.id,
  bookingId: r.booking_id,
  type: r.type,
  description: r.description,
  amount: Number(r.amount),
  platformFee: Number(r.platform_fee),
  mpFee: Number(r.mp_fee ?? 0),
  netAmount: Number(r.net_amount),
  status: r.status,
  createdAt: r.created_at,
})

/** Template de contrato → ContractTemplate, contemplando contratos por reserva. */
export const SPACE_SELECT =
  '*, space_photos(*), space_pricing(*), space_rules(*), space_addons(*)'
