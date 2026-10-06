/**
 * Formato das linhas retornadas pelo Postgres (snake_case).
 * Como não geramos tipos via `supabase gen types` aqui, declaramos os shapes
 * manualmente. Os mappers (mappers.ts) convertem para o domínio camelCase.
 */
import type {
  AddonPricingType,
  BookingStatus,
  CancellationPolicy,
  ContractStatus,
  EventType,
  HostBookingPrefs,
  HostNotificationPrefs,
  InfraType,
  ManualPaymentType,
  PaymentMethod,
  PriceBreakdown,
  SocialLinks,
  SpacePeriod,
  SpaceStatus,
  TransactionStatus,
  TransactionType,
  UserRole,
} from '@/types'

export interface ProfileRow {
  id: string
  slug?: string | null
  name: string
  email: string
  cpf: string
  phone: string
  avatar: string | null
  city: string
  state: string
  role: UserRole
  is_verified: boolean
  email_verified?: boolean | null
  created_at: string
}

export interface HostProfileRow {
  numero?: number | null
  id: string
  user_id: string
  cpf_cnpj: string
  bank_info: { bank: string; agency: string; account: string; personType: 'PF' | 'PJ' }
  mp_collector_id: string | null
  mp_email: string | null
  bio: string
  response_rate: number
  response_time: string
  is_super_host: boolean
  member_since: string
  event_count: number
  contract_template_id: string | null
  phone?: string | null
  whatsapp?: string | null
  person_type?: 'PF' | 'PJ' | null
  company_name?: string | null
  notification_prefs?: HostNotificationPrefs | null
  booking_prefs?: HostBookingPrefs | null
  email_verified?: boolean | null
  phone_verified?: boolean | null
}

export interface SpacePhotoRow {
  id: string
  space_id: string
  url: string
  order: number
  is_cover: boolean
}

export interface SpacePricingRow {
  space_id: string
  period: SpacePeriod
  price: number
  weekend_multiplier: number
  check_in?: string | null
  check_out?: string | null
}

export interface SpaceRuleRow {
  id: string
  space_id: string
  description: string
  is_allowed: boolean
}

export interface SpaceAddonRow {
  id: string
  space_id: string
  name: string
  pricing_type: AddonPricingType
  price: number
  is_mandatory: boolean
  stock: number | null
}

export interface SpaceRow {
  numero?: number | null
  id: string
  host_id: string
  slug?: string | null
  name: string
  description: string
  address: string
  city: string
  state: string
  lat: number
  lng: number
  capacity_standing: number
  capacity_seated: number
  parking_spots: number
  cleaning_fee: number
  deposit_amount: number
  status: SpaceStatus
  rating: number
  review_count: number
  infra: InfraType[]
  event_types: EventType[]
  allows_multi_day: boolean | null
  video_url?: string | null
  rental_mode?: 'PERIOD' | 'FULL_DAY' | 'BOTH' | null
  max_rental_days?: number | null
  custom_infra?: string[] | null
  booking_count: number
  view_count: number
  created_at: string
  // Relações (quando incluídas no select)
  space_photos?: SpacePhotoRow[]
  space_pricing?: SpacePricingRow[]
  space_rules?: SpaceRuleRow[]
  space_addons?: SpaceAddonRow[]
}

export interface BookingRow {
  numero?: number | null
  id: string
  space_id: string
  client_id: string
  event_type: EventType
  date: string
  end_date: string | null
  period: SpacePeriod
  guests_count: number
  status: BookingStatus
  breakdown: PriceBreakdown
  total_price: number
  created_at: string
  is_manual: boolean
  client_name: string | null
  client_cpf: string | null
  client_phone: string | null
  client_email: string | null
  payment_method: PaymentMethod | null
  is_paid: boolean | null
  manual_payment_type?: ManualPaymentType | null
  payment_link_token?: string | null
  fee_waived?: boolean | null
  cancellation_reason?: string | null
  starts_previous_evening?: boolean | null
  addons?: { addonId: string; name: string; quantity: number; price: number }[] | null
}

export interface SiteSettingsRow {
  id: number
  contact_email: string
  contact_phone: string
  contact_whatsapp: string
  service_fee_rate?: number | null
  welcome_free_bookings?: number | null
  welcome_months?: number | null
  social_links?: SocialLinks | null
  google_login_enabled?: boolean | null
  apple_login_enabled?: boolean | null
  developed_by?: string | null
}

export interface ContractRow {
  numero?: number | null
  id: string
  booking_id: string
  contract_number: string
  status: ContractStatus
  cancellation_policy: CancellationPolicy
  signed_by_client_at: string | null
  signed_by_host_at: string | null
  signature_hash: string | null
  created_at: string
  host_name: string | null
  host_doc: string | null
  client_name: string | null
  client_doc: string | null
}

export interface ContractTemplateRow {
  id: string
  host_id: string
  name: string
  cancellation_policy: CancellationPolicy
  deposit_amount: number
  deposit_release_days: number
  check_in_time: string
  check_out_time: string
  tolerance_minutes: number
  damage_clause: string
  additional_clauses: string
  body_markdown: string | null
  is_default: boolean
}

export interface ReviewRow {
  id: string
  booking_id: string | null
  space_id: string
  user_id: string
  author_name: string
  author_avatar: string | null
  rating: number
  comment: string
  created_at: string
}

export interface ConversationRow {
  id: string
  participant_ids: string[]
  space_id: string | null
  last_message_at: string
  last_message_preview: string
}

export interface MessageRow {
  id: string
  conversation_id: string
  sender_id: string
  content: string
  read_at: string | null
  created_at: string
}

export interface TransactionRow {
  numero?: number | null
  id: string
  booking_id: string | null
  host_id: string
  type: TransactionType
  description: string
  amount: number
  platform_fee: number
  mp_fee?: number
  net_amount: number
  status: TransactionStatus
  created_at: string
}
