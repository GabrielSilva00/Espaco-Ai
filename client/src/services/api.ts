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

export interface SpaceService {
  search(filters: SearchFilters): Promise<Paginated<Space>>
  featured(): Promise<Space[]>
  getById(id: string): Promise<Space | null>
  byHost(hostId: string): Promise<Space[]>
  blockedDates(spaceId: string): Promise<string[]>
}

export interface CreateBookingInput {
  spaceId: string
  eventType: Booking['eventType']
  date: string
  period: Booking['period']
  guestsCount: number
}

export interface BookingService {
  byUser(userId: string): Promise<Booking[]>
  getById(id: string): Promise<Booking | null>
  create(input: CreateBookingInput): Promise<Booking>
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
