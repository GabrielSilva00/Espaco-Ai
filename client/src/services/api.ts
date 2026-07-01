import type {
  Booking,
  Contract,
  ContractTemplate,
  Conversation,
  HostProfile,
  Message,
  Paginated,
  Review,
  SearchFilters,
  Space,
  Transaction,
  User,
} from '@/types'

/** Credenciais e payloads de autenticação. */
export interface LoginInput {
  email: string
  password: string
}

export interface RegisterInput {
  name: string
  email: string
  password: string
  cpf: string
  phone: string
  city: string
  state: string
  role: User['role']
}

export interface AuthService {
  login(input: LoginInput): Promise<User>
  register(input: RegisterInput): Promise<User>
  logout(): Promise<void>
  me(): Promise<User | null>
  requestPasswordReset(email: string): Promise<void>
  updateProfile(patch: Partial<User>): Promise<User>
}

/** Payload de criação/edição de espaço (vindo do wizard do anfitrião). */
export interface SpaceInput {
  name: string
  description: string
  address: string
  city: string
  state: string
  capacityStanding: number
  capacitySeated: number
  parkingSpots: number
  cleaningFee: number
  depositAmount: number
  status: Space['status']
  photos: string[]
  pricing: { period: Space['pricing'][number]['period']; price: number; weekendMultiplier: number }[]
  rules: { description: string; isAllowed: boolean }[]
  infra: Space['infra']
  eventTypes: Space['eventTypes']
  addons: { name: string; pricingType: SpaceAddonInput['pricingType']; price: number; isMandatory: boolean; stock: number | null }[]
}

type SpaceAddonInput = Space['addons'][number]

export interface SpaceService {
  search(filters: SearchFilters): Promise<Paginated<Space>>
  featured(): Promise<Space[]>
  getById(id: string): Promise<Space | null>
  byHost(hostId: string): Promise<Space[]>
  blockedDates(spaceId: string): Promise<string[]>
  create(input: SpaceInput): Promise<Space>
  update(id: string, input: SpaceInput): Promise<Space>
  /** Faz upload de uma foto e retorna a URL pública. */
  uploadPhoto(file: File): Promise<string>
}

export interface CreateBookingInput {
  spaceId: string
  eventType: Booking['eventType']
  date: string
  period: Booking['period']
  guestsCount: number
  /** Quando true, a reserva nasce PENDING e só é confirmada pelo webhook de pagamento. */
  requiresPayment?: boolean
}

/** Aluguel registrado manualmente pelo anfitrião (fora da plataforma). */
export interface CreateManualBookingInput {
  spaceId: string
  eventType: Booking['eventType']
  date: string
  period: Booking['period']
  guestsCount: number
  clientName: string
  totalPrice: number
}

export interface BookingService {
  byUser(userId: string): Promise<Booking[]>
  getById(id: string): Promise<Booking | null>
  create(input: CreateBookingInput): Promise<Booking>
  /** Registra um aluguel manual (dono do espaço). Nasce CONFIRMED e bloqueia a data. */
  createManual(input: CreateManualBookingInput): Promise<Booking>
  upcomingForHost(hostId: string): Promise<Booking[]>
}

export interface ReviewService {
  bySpace(spaceId: string): Promise<Review[]>
}

export interface MessageService {
  conversations(userId: string): Promise<Conversation[]>
  messages(conversationId: string): Promise<Message[]>
  send(conversationId: string, senderId: string, content: string): Promise<Message>
  /** Assina novas mensagens da conversa (realtime). Retorna função de unsubscribe. */
  subscribe(conversationId: string, onMessage: (message: Message) => void): () => void
}

export interface ContractService {
  getById(id: string): Promise<Contract | null>
  byHost(hostId: string): Promise<Contract[]>
  sign(id: string, role: 'CLIENT' | 'HOST'): Promise<Contract>
  getTemplate(hostId: string): Promise<ContractTemplate | null>
  saveTemplate(template: ContractTemplate): Promise<ContractTemplate>
}

export interface HostService {
  profile(hostId: string): Promise<HostProfile | null>
  metrics(hostId: string): Promise<HostMetrics>
  transactions(hostId: string): Promise<Transaction[]>
}

export interface HostMetrics {
  totalBookings: number
  monthRevenue: number
  occupancyRate: number
  averageRating: number
  revenueByMonth: { month: string; revenue: number }[]
  availableBalance: number
  pendingBalance: number
}

export interface UserService {
  getById(id: string): Promise<User | null>
}

export interface Api {
  auth: AuthService
  users: UserService
  spaces: SpaceService
  bookings: BookingService
  reviews: ReviewService
  messages: MessageService
  contracts: ContractService
  host: HostService
}
