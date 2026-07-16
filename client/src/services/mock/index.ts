import type {
  Api,
  AuthChange,
  CreateBookingInput,
  CreateManualBookingInput,
  HostMetrics,
  LoginInput,
  ProfileCompletionInput,
  RegisterInput,
  SpaceInput,
} from '@/services/api'
import type { Booking, Contract, ContractTemplate, HostProfile, Message, Space, User } from '@/types'
import {
  blockedDates as seedBlocked,
  bookings as seedBookings,
  contractTemplates as seedTemplates,
  contracts as seedContracts,
  conversations as seedConversations,
  hostProfiles,
  messages as seedMessages,
  reviews as seedReviews,
  siteContact as seedSiteContact,
  socialLinks as seedSocialLinks,
  spaces as seedSpaces,
  transactions as seedTransactions,
  users,
} from '@/data/mock'
import { computeRangeBreakdown, datesInRange, startingPrice } from '@/utils/pricing'
import { PLATFORM_FEE_RATE } from '@/utils/constants'

/** Latência simulada para exercitar estados de loading. */
const delay = <T>(value: T, ms = 350): Promise<T> =>
  new Promise((resolve) => setTimeout(() => resolve(value), ms))

const clone = <T>(value: T): T => structuredClone(value)

// Estado mutável em memória (persiste durante a sessão)
const db = {
  users: clone(users),
  spaces: clone(seedSpaces),
  bookings: clone(seedBookings),
  reviews: clone(seedReviews),
  conversations: clone(seedConversations),
  messages: clone(seedMessages),
  contracts: clone(seedContracts),
  templates: clone(seedTemplates),
  transactions: clone(seedTransactions),
  blocked: clone(seedBlocked),
  hosts: clone(hostProfiles),
  siteContact: clone(seedSiteContact),
  socialLinks: clone(seedSocialLinks),
  platformSettings: { serviceFeeRate: PLATFORM_FEE_RATE },
  emailSettings: {
    enabled: false,
    smtpHost: 'smtp.gmail.com',
    smtpPort: 587,
    smtpUser: '',
    password: '',
    fromName: 'EspaçoAI',
    fromEmail: '',
  },
}

const STORAGE_KEY = 'espacoai.session'
// Marca uma sessão de login social ainda sem perfil (fluxo "completar cadastro").
const PENDING_KEY = 'espacoai.pending_google'

// Emissor de auth para simular o onAuthStateChange do Supabase no mock.
const authListeners = new Set<(s: AuthChange) => void>()
function currentAuth(): AuthChange {
  const user = loadSession()
  if (user) return { user, hasSession: true }
  return { user: null, hasSession: localStorage.getItem(PENDING_KEY) === '1' }
}
function emitAuth(): void {
  const state = currentAuth()
  authListeners.forEach((l) => l(state))
}

// Emissor simples para simular realtime no chat mock
const messageListeners = new Map<string, Set<(m: Message) => void>>()
const AUTO_REPLIES = [
  'Claro! Posso te ajudar com isso.',
  'Ótimo, vou verificar a disponibilidade e te retorno.',
  'Perfeito! Qualquer dúvida estou à disposição.',
  'Posso agendar uma visita para você conhecer o espaço.',
]

function loadSession(): User | null {
  const raw = localStorage.getItem(STORAGE_KEY)
  if (!raw) return null
  try {
    return JSON.parse(raw) as User
  } catch {
    return null
  }
}

function buildSpaceFromInput(id: string, hostId: string, input: SpaceInput, prev?: Space): Space {
  return {
    id,
    hostId,
    name: input.name,
    description: input.description,
    address: input.address,
    city: input.city,
    state: input.state,
    lat: prev?.lat ?? -23.55,
    lng: prev?.lng ?? -46.63,
    capacityStanding: input.capacityStanding,
    capacitySeated: input.capacitySeated,
    parkingSpots: input.parkingSpots,
    cleaningFee: input.cleaningFee,
    depositAmount: input.depositAmount,
    status: input.status,
    rating: prev?.rating ?? 0,
    reviewCount: prev?.reviewCount ?? 0,
    photos: input.photos.map((url, i) => ({ id: `${id}-p${i}`, url, order: i, isCover: i === 0 })),
    pricing: input.pricing,
    rules: input.rules.map((r, i) => ({ id: `${id}-r${i}`, description: r.description, isAllowed: r.isAllowed })),
    infra: input.infra,
    eventTypes: input.eventTypes,
    addons: input.addons.map((a, i) => ({
      id: `${id}-a${i}`,
      name: a.name,
      pricingType: a.pricingType,
      price: a.price,
      isMandatory: a.isMandatory,
      stock: a.stock,
    })),
    allowsMultiDay: input.allowsMultiDay,
    bookingCount: prev?.bookingCount ?? 0,
    viewCount: prev?.viewCount ?? 0,
    createdAt: prev?.createdAt ?? new Date().toISOString(),
  }
}

export const mockApi: Api = {
  auth: {
    async login({ email }: LoginInput) {
      const user = db.users.find((u) => u.email === email) ?? db.users[0]
      localStorage.setItem(STORAGE_KEY, JSON.stringify(user))
      return delay(clone(user))
    },
    async register(input: RegisterInput) {
      const user: User = {
        id: `user-${Date.now()}`,
        name: input.name,
        email: input.email,
        cpf: input.cpf,
        phone: input.phone,
        avatar: null,
        city: input.city,
        state: input.state,
        role: input.role,
        isVerified: false,
        createdAt: new Date().toISOString(),
      }
      db.users.push(user)
      localStorage.setItem(STORAGE_KEY, JSON.stringify(user))
      return delay(clone(user))
    },
    async logout() {
      localStorage.removeItem(STORAGE_KEY)
      localStorage.removeItem(PENDING_KEY)
      emitAuth()
      return delay(undefined)
    },
    async me() {
      return delay(loadSession(), 80)
    },
    async requestPasswordReset() {
      return delay(undefined)
    },
    async updateProfile(patch) {
      const current = loadSession()
      if (!current) throw new Error('Sessão expirada')
      const updated = { ...current, ...patch }
      const idx = db.users.findIndex((u) => u.id === current.id)
      if (idx >= 0) db.users[idx] = updated
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated))
      return delay(clone(updated))
    },
    async changePassword(currentPassword, newPassword) {
      // Mock sem armazenamento de senha: valida apenas o formato básico.
      if (!currentPassword) throw new Error('Informe a senha atual.')
      if (newPassword.length < 8) throw new Error('A nova senha deve ter ao menos 8 caracteres.')
      return delay(undefined)
    },
    async loginWithGoogle() {
      // Simula o retorno do OAuth: cria uma sessão pendente sem perfil, levando
      // o usuário ao fluxo de "completar cadastro".
      localStorage.setItem(PENDING_KEY, '1')
      emitAuth()
      return delay(undefined)
    },
    async completeProfile(input: ProfileCompletionInput) {
      const user: User = {
        id: `user-${Date.now()}`,
        name: 'Usuário Google',
        email: 'google@demo.com',
        cpf: input.cpf,
        phone: input.phone,
        avatar: null,
        city: input.city,
        state: input.state,
        role: input.role,
        isVerified: false,
        createdAt: new Date().toISOString(),
      }
      db.users.push(user)
      localStorage.setItem(STORAGE_KEY, JSON.stringify(user))
      localStorage.removeItem(PENDING_KEY)
      emitAuth()
      return delay(clone(user))
    },
    onAuthChange(callback) {
      authListeners.add(callback)
      callback(currentAuth())
      return () => {
        authListeners.delete(callback)
      }
    },
  },

  users: {
    async getById(id) {
      const user = db.users.find((u) => u.id === id) ?? null
      return delay(user ? clone(user) : null, 80)
    },
  },

  spaces: {
    async search(filters) {
      let list = db.spaces.filter((s) => s.status === 'ACTIVE')

      if (filters.query) {
        const q = filters.query.toLowerCase()
        list = list.filter(
          (s) =>
            s.name.toLowerCase().includes(q) ||
            s.city.toLowerCase().includes(q) ||
            s.description.toLowerCase().includes(q),
        )
      }
      if (filters.eventTypes?.length) {
        list = list.filter((s) => filters.eventTypes!.some((t) => s.eventTypes.includes(t)))
      }
      if (filters.infra?.length) {
        list = list.filter((s) => filters.infra!.every((i) => s.infra.includes(i)))
      }
      if (filters.minCapacity) {
        list = list.filter((s) => s.capacityStanding >= filters.minCapacity!)
      }
      if (filters.minRating) {
        list = list.filter((s) => s.rating >= filters.minRating!)
      }
      if (filters.minPrice != null) {
        list = list.filter((s) => startingPrice(s) >= filters.minPrice!)
      }
      if (filters.maxPrice != null) {
        list = list.filter((s) => startingPrice(s) <= filters.maxPrice!)
      }

      switch (filters.sort) {
        case 'price_asc':
          list = [...list].sort((a, b) => startingPrice(a) - startingPrice(b))
          break
        case 'price_desc':
          list = [...list].sort((a, b) => startingPrice(b) - startingPrice(a))
          break
        case 'rating':
          list = [...list].sort((a, b) => b.rating - a.rating)
          break
        default:
          // Relevância: espaços mais alugados e acessados primeiro
          // Score = bookingCount * 3 + viewCount * 0.01 + rating * 10
          list = [...list].sort((a, b) => {
            const scoreA = a.bookingCount * 3 + a.viewCount * 0.01 + a.rating * 10
            const scoreB = b.bookingCount * 3 + b.viewCount * 0.01 + b.rating * 10
            return scoreB - scoreA
          })
          break
      }

      const page = filters.page ?? 1
      const limit = filters.limit ?? 12
      const total = list.length
      const start = (page - 1) * limit
      const data = list.slice(start, start + limit).map(clone)

      return delay({
        data,
        meta: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
      })
    },
    async featured() {
      // Retorna os 3 espaços mais populares (por aluguéis + acessos)
      const active = db.spaces.filter((s) => s.status === 'ACTIVE')
      const sorted = [...active].sort((a, b) => {
        const scoreA = a.bookingCount * 3 + a.viewCount * 0.01 + a.rating * 10
        const scoreB = b.bookingCount * 3 + b.viewCount * 0.01 + b.rating * 10
        return scoreB - scoreA
      })
      return delay(sorted.slice(0, 3).map(clone))
    },
    async getById(id) {
      const space = db.spaces.find((s) => s.id === id) ?? null
      // Incrementa viewCount (simula rastreamento de acessos)
      if (space) space.viewCount += 1
      return delay(space ? clone(space) : null)
    },
    async byHost(hostId) {
      return delay(db.spaces.filter((s) => s.hostId === hostId).map(clone))
    },
    async blockedDates(spaceId) {
      const blocked = db.blocked.filter((b) => b.spaceId === spaceId).map((b) => b.date)
      // Aluguéis manuais também deixam a(s) data(s) indisponível(is) para o público —
      // expandindo intervalos de múltiplos dias.
      const manual = db.bookings
        .filter((b) => b.spaceId === spaceId && b.isManual && b.status !== 'CANCELLED')
        .flatMap((b) => datesInRange(b.date, b.endDate))
      return delay([...new Set([...blocked, ...manual])])
    },
    async create(input: SpaceInput) {
      const current = loadSession()
      const space = buildSpaceFromInput(`sp-${Date.now()}`, current?.id ?? 'user-3', input)
      db.spaces.push(space)
      return delay(clone(space))
    },
    async update(id, input: SpaceInput) {
      const idx = db.spaces.findIndex((s) => s.id === id)
      if (idx < 0) throw new Error('Espaço não encontrado')
      const updated = buildSpaceFromInput(id, db.spaces[idx].hostId, input, db.spaces[idx])
      db.spaces[idx] = updated
      return delay(clone(updated))
    },
    async uploadPhoto(file: File) {
      // Mock: usa um object URL local para pré-visualizar a imagem escolhida.
      return delay(URL.createObjectURL(file), 200)
    },
  },

  bookings: {
    async byUser(userId) {
      // Aluguéis manuais não são "reservas do cliente" — não aparecem aqui.
      return delay(db.bookings.filter((b) => b.clientId === userId && !b.isManual).map(clone))
    },
    async getById(id) {
      const booking = db.bookings.find((b) => b.id === id) ?? null
      return delay(booking ? clone(booking) : null)
    },
    async create(input: CreateBookingInput) {
      const space = db.spaces.find((s) => s.id === input.spaceId)
      if (!space) throw new Error('Espaço não encontrado')
      const breakdown = computeRangeBreakdown({
        space,
        period: input.period,
        date: input.date,
        endDate: input.endDate,
      })
      const current = loadSession()
      const contractId = `ct-${Date.now()}`
      const booking: Booking = {
        id: `bk-${Date.now()}`,
        spaceId: input.spaceId,
        clientId: current?.id ?? 'user-1',
        eventType: input.eventType,
        date: input.date,
        endDate: input.endDate ?? null,
        period: input.period,
        guestsCount: input.guestsCount,
        status: input.requiresPayment ? 'PENDING' : 'CONFIRMED',
        breakdown,
        totalPrice: breakdown.total,
        addons: [],
        contractId,
        createdAt: new Date().toISOString(),
      }
      db.bookings.push(booking)
      // Incrementa o contador de reservas do espaço (ranking de popularidade)
      space.bookingCount += 1
      const seq = String(db.contracts.length + 1).padStart(4, '0')
      const hostUser = db.users.find((u) => u.id === space.hostId)
      const hostProfile = db.hosts.find((h) => h.userId === space.hostId)
      const contract: Contract = {
        id: contractId,
        bookingId: booking.id,
        contractNumber: `ESP-2026-${seq}`,
        status: 'PENDING_SIGNATURE',
        cancellationPolicy: db.templates[0]?.cancellationPolicy ?? 'MODERATE',
        signedByClientAt: null,
        signedByHostAt: new Date().toISOString(),
        signatureHash: null,
        createdAt: new Date().toISOString(),
        clientName: current?.name ?? '',
        clientDoc: current?.cpf ?? '',
        hostName: hostUser?.name ?? '',
        hostDoc: hostProfile?.cpfCnpj ?? '',
      }
      db.contracts.push(contract)
      return delay(clone(booking))
    },
    async createManual(input: CreateManualBookingInput) {
      const space = db.spaces.find((s) => s.id === input.spaceId)
      if (!space) throw new Error('Espaço não encontrado')
      const total = input.totalPrice
      const booking: Booking = {
        id: `bk-${Date.now()}`,
        spaceId: input.spaceId,
        clientId: space.hostId, // sem cliente da plataforma: placeholder = anfitrião
        eventType: input.eventType,
        date: input.date,
        endDate: input.endDate ?? null,
        period: input.period,
        guestsCount: input.guestsCount,
        status: 'CONFIRMED',
        breakdown: {
          base: total,
          weekendAdjustment: 0,
          cleaningFee: 0,
          addonsTotal: 0,
          serviceFee: 0,
          total,
        },
        totalPrice: total,
        addons: [],
        contractId: null,
        createdAt: new Date().toISOString(),
        isManual: true,
        clientName: input.clientName,
        clientCpf: input.clientCpf ?? null,
        clientPhone: input.clientPhone ?? null,
        clientEmail: input.clientEmail ?? null,
        paymentMethod: input.paymentMethod ?? null,
        isPaid: input.isPaid ?? false,
        manualPaymentType: 'MANUAL',
        paymentLinkToken: null,
      }
      db.bookings.push(booking)
      return delay(clone(booking))
    },
    async upcomingForHost(hostId) {
      const hostSpaceIds = db.spaces.filter((s) => s.hostId === hostId).map((s) => s.id)
      const list = db.bookings
        .filter((b) => hostSpaceIds.includes(b.spaceId) && b.status !== 'CANCELLED')
        .sort((a, b) => a.date.localeCompare(b.date))
      return delay(list.map(clone))
    },
    async manualForHost(hostId) {
      const hostSpaceIds = db.spaces.filter((s) => s.hostId === hostId).map((s) => s.id)
      const list = db.bookings
        .filter((b) => hostSpaceIds.includes(b.spaceId) && b.isManual && b.status !== 'CANCELLED')
        .sort((a, b) => b.date.localeCompare(a.date))
      return delay(list.map(clone))
    },
    async generatePaymentLink(bookingId) {
      const booking = db.bookings.find((b) => b.id === bookingId)
      if (!booking) throw new Error('Reserva não encontrada')
      if (!booking.isManual) throw new Error('Só é possível gerar link para aluguéis manuais.')
      const token = booking.paymentLinkToken ?? crypto.randomUUID()
      booking.paymentLinkToken = token
      return delay({ token, url: `${window.location.origin}/pagar/${token}` })
    },
    async getByPaymentToken(token) {
      const booking = db.bookings.find((b) => b.paymentLinkToken === token) ?? null
      return delay(booking ? clone(booking) : null)
    },
    async payByLink(token) {
      const booking = db.bookings.find((b) => b.paymentLinkToken === token)
      if (!booking) throw new Error('Link de pagamento inválido ou expirado.')
      booking.isPaid = true
      booking.manualPaymentType = 'PAYMENT_LINK'
      return delay(clone(booking))
    },
  },

  reviews: {
    async bySpace(spaceId) {
      return delay(db.reviews.filter((r) => r.spaceId === spaceId).map(clone))
    },
  },

  messages: {
    async conversations(userId) {
      return delay(db.conversations.filter((c) => c.participantIds.includes(userId)).map(clone))
    },
    async messages(conversationId) {
      return delay(
        db.messages
          .filter((m) => m.conversationId === conversationId)
          .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
          .map(clone),
      )
    },
    async send(conversationId, senderId, content) {
      const message: Message = {
        id: `m-${Date.now()}`,
        conversationId,
        senderId,
        content,
        readAt: null,
        createdAt: new Date().toISOString(),
      }
      db.messages.push(message)
      const conv = db.conversations.find((c) => c.id === conversationId)
      if (conv) {
        conv.lastMessageAt = message.createdAt
        conv.lastMessagePreview = content
        // Auto-resposta do "anfitrião" (o outro participante) — simula realtime
        const otherId = conv.participantIds.find((id) => id !== senderId)
        if (otherId) {
          window.setTimeout(() => {
            const reply: Message = {
              id: `m-${Date.now()}`,
              conversationId,
              senderId: otherId,
              content: AUTO_REPLIES[Math.floor(Math.random() * AUTO_REPLIES.length)],
              readAt: null,
              createdAt: new Date().toISOString(),
            }
            db.messages.push(reply)
            conv.lastMessageAt = reply.createdAt
            conv.lastMessagePreview = reply.content
            messageListeners.get(conversationId)?.forEach((cb) => cb(clone(reply)))
          }, 1500)
        }
      }
      return delay(clone(message), 150)
    },
    subscribe(conversationId, onMessage) {
      const set = messageListeners.get(conversationId) ?? new Set()
      set.add(onMessage)
      messageListeners.set(conversationId, set)
      return () => set.delete(onMessage)
    },
  },

  contracts: {
    async getById(id) {
      const contract = db.contracts.find((c) => c.id === id) ?? null
      return delay(contract ? clone(contract) : null)
    },
    async byHost(hostId) {
      const hostSpaceIds = db.spaces.filter((s) => s.hostId === hostId).map((s) => s.id)
      const hostBookingIds = db.bookings
        .filter((b) => hostSpaceIds.includes(b.spaceId))
        .map((b) => b.id)
      return delay(db.contracts.filter((c) => hostBookingIds.includes(c.bookingId)).map(clone))
    },
    async sign(id, role) {
      const contract = db.contracts.find((c) => c.id === id)
      if (!contract) throw new Error('Contrato não encontrado')
      const now = new Date().toISOString()
      if (role === 'CLIENT') contract.signedByClientAt = now
      else contract.signedByHostAt = now
      contract.signatureHash = Math.random().toString(16).slice(2, 14)
      if (contract.signedByClientAt && contract.signedByHostAt) contract.status = 'SIGNED'
      return delay(clone(contract))
    },
    async getTemplate(hostId) {
      const tpl = db.templates.find((t) => t.hostId === hostId) ?? null
      return delay(tpl ? clone(tpl) : null)
    },
    async listTemplates(hostId) {
      return delay(db.templates.filter((t) => t.hostId === hostId).map(clone))
    },
    async getTemplateById(id) {
      const tpl = db.templates.find((t) => t.id === id) ?? null
      return delay(tpl ? clone(tpl) : null)
    },
    async saveTemplate(template: ContractTemplate) {
      const idx = db.templates.findIndex((t) => t.id === template.id)
      if (idx >= 0) db.templates[idx] = clone(template)
      else db.templates.push(clone(template))
      return delay(clone(template))
    },
    async importTemplate(hostId, fileName) {
      // Stub: cria um modelo em branco com o nome do arquivo para edição posterior.
      const name = fileName.replace(/\.(pdf|docx?|txt)$/i, '')
      const template: ContractTemplate = {
        id: `ctpl-${Date.now()}`,
        hostId,
        name: name || 'Contrato importado',
        cancellationPolicy: 'MODERATE',
        depositAmount: 0,
        depositReleaseDays: 2,
        checkInTime: '14:00',
        checkOutTime: '02:00',
        toleranceMinutes: 30,
        damageClause: '',
        additionalClauses: '',
        bodyMarkdown: `Modelo importado de "${fileName}". Edite o conteúdo abaixo.`,
      }
      db.templates.push(clone(template))
      return delay(clone(template))
    },
  },

  host: {
    async profile(hostId) {
      const profile = db.hosts.find((h) => h.userId === hostId) ?? null
      return delay(profile ? clone(profile) : null)
    },
    async updateProfile(hostId, patch) {
      const idx = db.hosts.findIndex((h) => h.userId === hostId)
      if (idx < 0) {
        // Cria o perfil na primeira gravação (ex.: fim do onboarding).
        const now = new Date()
        const created: HostProfile = {
          id: `host-${hostId}`,
          userId: hostId,
          cpfCnpj: '',
          bankInfo: { bank: '', agency: '', account: '', personType: 'PF' },
          bio: '',
          responseRate: 100,
          responseTime: 'em algumas horas',
          isSuperHost: false,
          memberSince: now.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }),
          eventCount: 0,
          contractTemplateId: null,
          ...patch,
        }
        db.hosts.push(clone(created))
        return delay(clone(created))
      }
      db.hosts[idx] = { ...db.hosts[idx], ...patch }
      return delay(clone(db.hosts[idx]))
    },
    async metrics(hostId): Promise<HostMetrics> {
      const hostSpaceIds = db.spaces.filter((s) => s.hostId === hostId).map((s) => s.id)
      const hostBookings = db.bookings.filter((b) => hostSpaceIds.includes(b.spaceId))
      const completedRevenue = db.transactions
        .filter((t) => t.type === 'PAYMENT' && t.status === 'COMPLETED')
        .reduce((sum, t) => sum + t.netAmount, 0)
      const pending = db.transactions
        .filter((t) => t.type === 'PAYMENT' && t.status === 'PENDING')
        .reduce((sum, t) => sum + t.netAmount, 0)
      const ratings = (db.spaces as Space[])
        .filter((s) => hostSpaceIds.includes(s.id))
        .map((s) => s.rating)
      const avg = ratings.length ? ratings.reduce((a, b) => a + b, 0) / ratings.length : 0
      const now = new Date()
      const monthBookings = hostBookings.filter((b) => {
        const d = new Date(b.date)
        return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth()
      }).length
      return delay({
        totalBookings: hostBookings.length,
        monthRevenue: 68200,
        monthBookings,
        averageRating: Math.round(avg * 10) / 10,
        revenueByMonth: [
          { month: 'Jan', revenue: 42000 },
          { month: 'Fev', revenue: 38500 },
          { month: 'Mar', revenue: 51200 },
          { month: 'Abr', revenue: 47800 },
          { month: 'Mai', revenue: 62300 },
          { month: 'Jun', revenue: 68200 },
        ],
        availableBalance: completedRevenue,
        pendingBalance: pending,
      })
    },
    async transactions(hostId) {
      void hostId
      return delay(db.transactions.map(clone))
    },
  },

  settings: {
    async getSiteContact() {
      return delay(clone(db.siteContact))
    },
    async saveSiteContact(contact) {
      db.siteContact = clone(contact)
      return delay(clone(db.siteContact))
    },
    async getSocialLinks() {
      return delay(clone(db.socialLinks))
    },
    async saveSocialLinks(links) {
      db.socialLinks = clone(links)
      return delay(clone(db.socialLinks))
    },
    async getPlatformSettings() {
      return delay(clone(db.platformSettings))
    },
    async savePlatformSettings(settings) {
      db.platformSettings = clone(settings)
      return delay(clone(db.platformSettings))
    },
    async getEmailSettings() {
      const e = db.emailSettings
      return delay({
        enabled: e.enabled,
        smtpHost: e.smtpHost,
        smtpPort: e.smtpPort,
        smtpUser: e.smtpUser,
        fromName: e.fromName,
        fromEmail: e.fromEmail,
        hasPassword: e.password !== '',
      })
    },
    async saveEmailSettings(input) {
      db.emailSettings = {
        enabled: input.enabled,
        smtpHost: input.smtpHost,
        smtpPort: input.smtpPort,
        smtpUser: input.smtpUser,
        fromName: input.fromName,
        fromEmail: input.fromEmail,
        password:
          input.password && input.password.trim() !== ''
            ? input.password
            : db.emailSettings.password,
      }
      const e = db.emailSettings
      return delay({
        enabled: e.enabled,
        smtpHost: e.smtpHost,
        smtpPort: e.smtpPort,
        smtpUser: e.smtpUser,
        fromName: e.fromName,
        fromEmail: e.fromEmail,
        hasPassword: e.password !== '',
      })
    },
    async sendTestEmail() {
      return delay({ to: db.emailSettings.smtpUser || 'admin@exemplo.com' })
    },
  },
}
