import type {
  AdminHost,
  Booking,
  Contract,
  ContractTemplate,
  Conversation,
  FeatureFlags,
  HostProfile,
  HostWelcomeStatus,
  Message,
  Paginated,
  EmailSettings,
  PlatformSettings,
  Review,
  SearchFilters,
  SiteContact,
  SocialLinks,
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

/** Dados que o login social (Google) não fornece e o usuário completa depois. */
export interface ProfileCompletionInput {
  cpf: string
  phone: string
  city: string
  state: string
  role: User['role']
}

/**
 * Estado de auth propagado pelo listener. A sessão (login social) pode existir
 * antes de o perfil de negócio ter sido criado — daí `user` poder ser null com
 * `hasSession` verdadeiro (usuário precisa completar o cadastro).
 */
export interface AuthChange {
  user: User | null
  hasSession: boolean
}

export interface AuthService {
  login(input: LoginInput): Promise<User>
  register(input: RegisterInput): Promise<User>
  logout(): Promise<void>
  me(): Promise<User | null>
  requestPasswordReset(email: string): Promise<void>
  updateProfile(patch: Partial<User>): Promise<User>
  /** Altera a senha do usuário logado. Lança se a senha atual estiver incorreta. */
  /** A conta tem senha própria? Quem entrou só pelo Google não tem o que trocar. */
  hasPassword(): Promise<boolean>
  changePassword(currentPassword: string, newPassword: string): Promise<void>
  /** Inicia o fluxo OAuth com o Google (redireciona a página para fora do app). */
  loginWithGoogle(): Promise<void>
  /** Cria o perfil de negócio de um usuário que entrou via login social. */
  completeProfile(input: ProfileCompletionInput): Promise<User>
  /** Envia um código de 6 dígitos para o e-mail do usuário logado (confirmação). */
  sendEmailCode(): Promise<void>
  /** Confirma o e-mail com o código recebido; retorna o usuário atualizado. */
  confirmEmailCode(code: string): Promise<User>
  /** Observa mudanças de sessão. Emite o estado atual na assinatura. Retorna unsubscribe. */
  onAuthChange(callback: (state: AuthChange) => void): () => void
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
  allowsMultiDay: boolean
  rentalMode?: 'PERIOD' | 'FULL_DAY' | 'BOTH'
  maxRentalDays?: number | null
  photos: string[]
  videoUrl?: string | null
  pricing: {
    period: Space['pricing'][number]['period']
    price: number
    weekendMultiplier: number
    checkIn: string | null
    checkOut: string | null
  }[]
  rules: { description: string; isAllowed: boolean }[]
  infra: Space['infra']
  customInfra: string[]
  eventTypes: Space['eventTypes']
  addons: { name: string; pricingType: SpaceAddonInput['pricingType']; price: number; isMandatory: boolean; stock: number | null }[]
}

type SpaceAddonInput = Space['addons'][number]

/**
 * Um período ocupado de um dia do espaço (reserva ou bloqueio). Bloqueios e
 * reservas de dia inteiro ocupam o dia todo (`period: 'FULL_DAY'`).
 */
export interface SpaceOccupancy {
  date: string
  period: Space['pricing'][number]['period']
}

export interface SpaceService {
  search(filters: SearchFilters): Promise<Paginated<Space>>
  featured(): Promise<Space[]>
  getById(id: string): Promise<Space | null>
  /** Busca um espaço pelo slug canônico da URL. */
  getBySlug(slug: string): Promise<Space | null>
  byHost(hostId: string): Promise<Space[]>
  blockedDates(spaceId: string): Promise<string[]>
  /** Bloqueia uma ou mais datas do espaço (indisponíveis para reserva). */
  blockDates(spaceId: string, dates: string[]): Promise<void>
  /** Remove o bloqueio de uma data do espaço. */
  unblockDate(spaceId: string, date: string): Promise<void>
  /** Ocupação por dia+período (reservas ativas + bloqueios), sem dados pessoais. */
  occupancy(spaceId: string): Promise<SpaceOccupancy[]>
  create(input: SpaceInput): Promise<Space>
  update(id: string, input: SpaceInput): Promise<Space>
  /** Faz upload de uma foto e retorna a URL pública. */
  uploadPhoto(file: File): Promise<string>
}

export interface CreateBookingInput {
  spaceId: string
  eventType: Booking['eventType']
  date: string
  /** Data final do intervalo (reservas de múltiplos dias). */
  endDate?: string | null
  period: Booking['period']
  /** Reserva de dia inteiro iniciando na noite do dia anterior. */
  startsPreviousEvening?: boolean
  guestsCount: number
  /** Serviços adicionais escolhidos pelo cliente (id + quantidade). */
  addons?: { addonId: string; quantity: number }[]
  /** Quando true, a reserva nasce PENDING e só é confirmada pelo webhook de pagamento. */
  requiresPayment?: boolean
}

/** Aluguel registrado manualmente pelo anfitrião (fora da plataforma). */
export interface CreateManualBookingInput {
  spaceId: string
  eventType: Booking['eventType']
  date: string
  /** Data final do intervalo (aluguéis de múltiplos dias). Ausente = 1 dia. */
  endDate?: string | null
  period: Booking['period']
  /** Aluguel de dia inteiro iniciando na noite do dia anterior. */
  startsPreviousEvening?: boolean
  guestsCount: number
  clientName: string
  clientCpf?: string
  clientPhone?: string
  clientEmail?: string
  paymentMethod?: Booking['paymentMethod']
  isPaid?: boolean
  totalPrice: number
}

export interface BookingService {
  byUser(userId: string): Promise<Booking[]>
  getById(id: string): Promise<Booking | null>
  create(input: CreateBookingInput): Promise<Booking>
  /**
   * Cancela uma reserva do cliente. Aplica a política de cancelamento (reembolso
   * conforme a antecedência), cancela o contrato e, se já houver pagamento,
   * registra o reembolso. Retorna a reserva atualizada e o valor reembolsado.
   */
  cancel(bookingId: string): Promise<{ booking: Booking; refund: number }>
  /**
   * Cancela uma reserva sendo o ANFITRIÃO do espaço, com motivo obrigatório.
   * Diferente de `cancel`: o reembolso é sempre INTEGRAL (o cliente não teve
   * culpa) e o cliente recebe um e-mail com o motivo.
   */
  hostCancel(bookingId: string, reason: string): Promise<{ booking: Booking; refund: number }>
  /** Registra um aluguel manual (dono do espaço). Nasce CONFIRMED e bloqueia a data. */
  createManual(input: CreateManualBookingInput): Promise<Booking>
  upcomingForHost(hostId: string): Promise<Booking[]>
  /** Todas as reservas dos espaços do anfitrião (todos os status), para o painel. */
  byHost(hostId: string): Promise<Booking[]>
  /** Todos os aluguéis manuais do anfitrião (inclui passados), para a página de link de pagamento. */
  manualForHost(hostId: string): Promise<Booking[]>
  /**
   * Gera (ou recupera) um link de pagamento para um aluguel manual. Também gera
   * o contrato digital e lança uma transação PENDING ("a receber") no financeiro.
   */
  generatePaymentLink(bookingId: string): Promise<{ token: string; url: string; contractId: string | null }>
  /** Cancela o link de pagamento: invalida o token, cancela a transação pendente e o contrato. */
  cancelPaymentLink(bookingId: string): Promise<Booking>
  /**
   * Marca um aluguel manual como pago. **Sem gatilho na UI** — o anfitrião não
   * pode mais declarar "já recebi", porque isso furava o split da plataforma.
   * Fica aqui porque a RPC `confirm_manual_payment` é usada pelo webhook do
   * Mercado Pago quando o pagamento do link cai.
   */
  confirmManualPayment(bookingId: string): Promise<Booking>
  /** Busca a reserva associada a um token de link de pagamento (página pública). */
  getByPaymentToken(token: string): Promise<Booking | null>
  /** Contrato digital + modelo do anfitrião para a página pública do link (CPF do cliente mascarado). */
  getPaymentLinkContract(token: string): Promise<{ contract: Contract | null; template: ContractTemplate | null }>
  /**
   * Inicia o pagamento do link. Com Mercado Pago configurado retorna a URL do
   * checkout (`redirectUrl`); sem gateway, marca a reserva como "processando"
   * (aguardando confirmação do anfitrião). Nunca marca como paga diretamente.
   */
  payByLink(token: string, method: 'CARD' | 'PIX'): Promise<{ booking: Booking; redirectUrl?: string }>
}

export interface ReviewService {
  bySpace(spaceId: string): Promise<Review[]>
}

export interface MessageService {
  conversations(userId: string): Promise<Conversation[]>
  messages(conversationId: string): Promise<Message[]>
  send(conversationId: string, senderId: string, content: string): Promise<Message>
  /** Busca a conversa entre dois usuários (opcionalmente sobre um espaço) ou cria uma nova. */
  getOrCreate(userId: string, otherUserId: string, spaceId?: string | null): Promise<Conversation>
  /** Marca como lidas as mensagens recebidas pelo usuário nesta conversa. */
  markRead(conversationId: string, userId: string): Promise<void>
  /** Total de mensagens não lidas do usuário (badge do menu). */
  unreadTotal(userId: string): Promise<number>
  /** Assina novas mensagens da conversa (realtime). Retorna função de unsubscribe. */
  subscribe(conversationId: string, onMessage: (message: Message) => void): () => void
}

export interface FavoriteService {
  /** IDs dos espaços favoritados pelo usuário. */
  ids(userId: string): Promise<string[]>
  /** Espaços favoritados (para a aba Favoritos do perfil). */
  list(userId: string): Promise<Space[]>
  /** Alterna favorito; retorna true se ficou favoritado. */
  toggle(userId: string, spaceId: string): Promise<boolean>
}

export interface ContractService {
  getById(id: string): Promise<Contract | null>
  byHost(hostId: string): Promise<Contract[]>
  sign(id: string, role: 'CLIENT' | 'HOST'): Promise<Contract>
  /** Modelo padrão do anfitrião (usado na geração automática de contratos). */
  getTemplate(hostId: string): Promise<ContractTemplate | null>
  /** Todos os modelos cadastrados pelo anfitrião. */
  listTemplates(hostId: string): Promise<ContractTemplate[]>
  getTemplateById(id: string): Promise<ContractTemplate | null>
  saveTemplate(template: ContractTemplate): Promise<ContractTemplate>
  /** Define qual modelo do anfitrião é o padrão (usado na geração automática). */
  setDefaultTemplate(hostId: string, templateId: string): Promise<void>
  /**
   * Importa um modelo a partir de um arquivo. Stub: cria um modelo com o nome do
   * arquivo e corpo em branco para edição posterior (parsing real pendente de backend).
   */
  importTemplate(hostId: string, fileName: string): Promise<ContractTemplate>
}

export interface HostService {
  profile(hostId: string): Promise<HostProfile | null>
  /** Atualiza campos do perfil do anfitrião (configurações). */
  updateProfile(hostId: string, patch: Partial<HostProfile>): Promise<HostProfile>
  metrics(hostId: string): Promise<HostMetrics>
  transactions(hostId: string): Promise<Transaction[]>
  /** Desconecta a conta Mercado Pago do anfitrião (remove credenciais + status). */
  disconnectMercadoPago(): Promise<void>
  /** Oferta de boas-vindas: quantas reservas sem taxa o anfitrião ainda tem. */
  welcomeStatus(hostId: string): Promise<HostWelcomeStatus>
}

export interface HostMetrics {
  /** Reservas efetivas (ativas/pagas: CONFIRMED + COMPLETED). */
  totalBookings: number
  /** Reservas aguardando pagamento (PENDING). */
  pendingBookings: number
  /** Reservas canceladas (CANCELLED). */
  cancelledBookings: number
  monthRevenue: number
  /** Reservas do host no mês corrente (calculado). */
  monthBookings: number
  averageRating: number
  revenueByMonth: { month: string; revenue: number }[]
  availableBalance: number
  pendingBalance: number
}

export interface UserService {
  getById(id: string): Promise<User | null>
  /** Busca um usuário pelo slug do perfil público (/anfitriao/<slug>). */
  getBySlug(slug: string): Promise<User | null>
}

/** Operações restritas ao desenvolvedor/admin. */
export interface AdminService {
  /** Lista os anfitriões com o status da conexão com o Mercado Pago. */
  hosts(): Promise<AdminHost[]>
}

/** Configurações globais do site, editáveis pelo desenvolvedor/admin. */
export interface SettingsService {
  getSiteContact(): Promise<SiteContact>
  saveSiteContact(contact: SiteContact): Promise<SiteContact>
  /** Redes sociais exibidas no rodapé (liga/desliga + URL). */
  getSocialLinks(): Promise<SocialLinks>
  saveSocialLinks(links: SocialLinks): Promise<SocialLinks>
  /** Configurações operacionais (ex.: taxa de serviço). */
  getPlatformSettings(): Promise<PlatformSettings>
  savePlatformSettings(settings: PlatformSettings): Promise<PlatformSettings>
  /** Configuração de SMTP dos e-mails transacionais (a senha é write-only). */
  getEmailSettings(): Promise<EmailSettings>
  saveEmailSettings(input: EmailSettingsInput): Promise<EmailSettings>
  /** Dispara um e-mail de teste para o próprio admin (valida o SMTP). */
  sendTestEmail(): Promise<{ to: string }>
  /** Feature flags do desenvolvedor (login social, "Desenvolvido por"). */
  getFeatureFlags(): Promise<FeatureFlags>
  saveFeatureFlags(flags: FeatureFlags): Promise<FeatureFlags>
}

/** Entrada de gravação do SMTP. `password` vazio = manter a senha atual. */
export interface EmailSettingsInput {
  enabled: boolean
  smtpHost: string
  smtpPort: number
  smtpUser: string
  fromName: string
  fromEmail: string
  password?: string
}

export interface Api {
  auth: AuthService
  users: UserService
  spaces: SpaceService
  bookings: BookingService
  reviews: ReviewService
  messages: MessageService
  favorites: FavoriteService
  contracts: ContractService
  host: HostService
  settings: SettingsService
  admin: AdminService
}
