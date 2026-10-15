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
import type {
  Booking,
  BookingAddon,
  Contract,
  ContractTemplate,
  Conversation,
  HostProfile,
  Message,
  Space,
  SpacePeriod,
  User,
} from '@/types'
import {
  blockedDates as seedBlocked,
  bookings as seedBookings,
  contractTemplates as seedTemplates,
  contracts as seedContracts,
  conversations as seedConversations,
  favorites as seedFavorites,
  hostProfiles,
  messages as seedMessages,
  reviews as seedReviews,
  siteContact as seedSiteContact,
  socialLinks as seedSocialLinks,
  spaces as seedSpaces,
  transactions as seedTransactions,
  users,
} from '@/data/mock'
import {
  computeRangeBreakdown,
  datesInRange,
  periodsConflict,
  previousDay,
  startingPrice,
} from '@/utils/pricing'
import { computeRefund } from '@/utils/cancellation'
import { getPlatformFeeRate } from '@/utils/platformFee'
import { slugify } from '@/utils/slug'
import { PERIOD_LABELS, PLATFORM_FEE_RATE } from '@/utils/constants'
import { welcomeStatus } from '@/utils/welcome'
import { loadCities, normalizePlace, parseCityInput, withinRadius } from '@/utils/geo'

/** Latência simulada para exercitar estados de loading. */
const delay = <T>(value: T, ms = 350): Promise<T> =>
  new Promise((resolve) => setTimeout(() => resolve(value), ms))

/** Só dígitos, para comparar CPF/CNPJ independentemente da máscara. */
const onlyDigits = (v: string) => v.replace(/\D/g, '')

/**
 * true se o CPF/CNPJ (normalizado) já pertence a algum usuário cadastrado.
 * `exceptUserId` ignora o próprio dono, para o update de perfil não acusar
 * conflito consigo mesmo (espelha a RPC `document_taken` do Supabase).
 */
const documentTaken = (doc: string, exceptUserId?: string): boolean => {
  const d = onlyDigits(doc)
  return d !== '' && db.users.some((u) => u.id !== exceptUserId && onlyDigits(u.cpf) === d)
}

const clone = <T>(value: T): T => structuredClone(value)

/** Numera uma coleção do seed (1, 2, 3...), espelhando o `identity` da migration 0046. */
const numerar = <T extends { numero?: number }>(rows: T[]): T[] =>
  rows.map((r, i) => ({ ...r, numero: r.numero ?? i + 1 }))

/**
 * Próximo `numero` da coleção. O banco usa uma sequência (identity), que nunca
 * reaproveita valor; aqui o max+1 é suficiente porque o mock não apaga registros.
 */
const nextNumero = (rows: { numero?: number }[]): number =>
  rows.reduce((max, r) => Math.max(max, r.numero ?? 0), 0) + 1

// Estado mutável em memória (persiste durante a sessão)
const db = {
  // Gera slug a partir do nome (espelha o banco na migration 0039).
  users: users.map((u) => ({ ...clone(u), slug: u.slug ?? slugify(u.name) })) as User[],
  // Gera slug a partir do nome (espelha o comportamento do banco na migration 0038).
  spaces: numerar(seedSpaces.map((s) => ({ ...clone(s), slug: s.slug ?? slugify(s.name) }))) as Space[],
  bookings: numerar(clone(seedBookings)),
  reviews: clone(seedReviews),
  conversations: clone(seedConversations),
  messages: clone(seedMessages),
  contracts: numerar(clone(seedContracts)),
  templates: clone(seedTemplates),
  transactions: numerar(clone(seedTransactions)),
  blocked: clone(seedBlocked),
  favorites: clone(seedFavorites),
  hosts: numerar(clone(hostProfiles)),
  siteContact: clone(seedSiteContact),
  socialLinks: clone(seedSocialLinks),
  platformSettings: { serviceFeeRate: PLATFORM_FEE_RATE, welcomeFreeBookings: 5, welcomeMonths: 0 },
  featureFlags: { googleLoginEnabled: true, appleLoginEnabled: false, developedBy: '' },
  emailSettings: {
    enabled: false,
    smtpHost: 'smtp.gmail.com',
    smtpPort: 587,
    smtpUser: '',
    password: '',
    fromName: 'GFespaço',
    fromEmail: '',
  },
}

/** Oferta de boas-vindas do anfitrião no mock (mesma regra da migration 0048). */
function hostWelcome(hostId: string) {
  return welcomeStatus({
    hostSpaces: db.spaces.filter((s) => s.hostId === hostId),
    bookings: db.bookings,
    quota: db.platformSettings.welcomeFreeBookings,
    months: db.platformSettings.welcomeMonths,
  })
}

const STORAGE_KEY = 'gfespaco.session'
// Marca uma sessão de login social ainda sem perfil (fluxo "completar cadastro").
const PENDING_KEY = 'gfespaco.pending_google'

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
    videoUrl: input.videoUrl ?? null,
    pricing: input.pricing,
    rules: input.rules.map((r, i) => ({ id: `${id}-r${i}`, description: r.description, isAllowed: r.isAllowed })),
    infra: input.infra,
    customInfra: input.customInfra,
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
    rentalMode: input.rentalMode ?? 'BOTH',
    maxRentalDays: input.maxRentalDays ?? null,
    bookingCount: prev?.bookingCount ?? 0,
    viewCount: prev?.viewCount ?? 0,
    createdAt: prev?.createdAt ?? new Date().toISOString(),
  }
}

/** Ocupação por dia+período do espaço: bloqueios (dia todo) + reservas ativas. */
function spaceOccupancy(spaceId: string): { date: string; period: SpacePeriod }[] {
  const occ: { date: string; period: SpacePeriod }[] = db.blocked
    .filter((b) => b.spaceId === spaceId)
    .map((b) => ({ date: b.date, period: 'FULL_DAY' as const }))
  for (const b of db.bookings) {
    if (b.spaceId !== spaceId || b.status === 'CANCELLED') continue
    for (const d of datesInRange(b.date, b.endDate)) occ.push({ date: d, period: b.period })
    if (b.startsPreviousEvening) occ.push({ date: previousDay(b.date), period: 'EVENING' })
  }
  return occ
}

/** Lança erro amigável se algum dia+período da nova reserva já estiver ocupado. */
function assertNoConflict(input: {
  spaceId: string
  date: string
  endDate?: string | null
  period: SpacePeriod
  startsPreviousEvening?: boolean
}): void {
  const wanted = datesInRange(input.date, input.endDate).map((d) => ({ date: d, period: input.period }))
  if (input.startsPreviousEvening) {
    wanted.push({ date: previousDay(input.date), period: 'EVENING' as const })
  }
  const occupied = spaceOccupancy(input.spaceId)
  for (const w of wanted) {
    if (occupied.some((o) => o.date === w.date && periodsConflict(o.period, w.period))) {
      const [y, m, d] = w.date.split('-')
      throw new Error(`${PERIOD_LABELS[w.period]} de ${d}/${m}/${y} já está reservado ou bloqueado.`)
    }
  }
}

export const mockApi: Api = {
  auth: {
    async login({ email }: LoginInput) {
      const user = db.users.find((u) => u.email === email) ?? db.users[0]
      localStorage.setItem(STORAGE_KEY, JSON.stringify(user))
      // Como no Supabase, entrar com outra conta substitui o login social pendente.
      localStorage.removeItem(PENDING_KEY)
      return delay(clone(user))
    },
    async register(input: RegisterInput) {
      if (documentTaken(input.cpf)) {
        throw new Error('Este CPF/CNPJ já está cadastrado. Faça login ou recupere sua senha.')
      }
      // Paridade com o Supabase: e-mail repetido não cria outra conta
      if (db.users.some((u) => u.email.toLowerCase() === input.email.trim().toLowerCase())) {
        throw new Error('Este e-mail já tem cadastro. Entre com sua senha ou com "Continuar com Google".')
      }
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
        // Cadastro por e-mail/senha começa sem e-mail confirmado (item 26b).
        emailVerified: false,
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
      // Só valida quando o documento REALMENTE muda: checar sempre travaria o
      // perfil de quem tem um CPF duplicado herdado (ver migration 0042).
      if (patch.cpf !== undefined && onlyDigits(patch.cpf) !== onlyDigits(current.cpf)) {
        if (documentTaken(patch.cpf, current.id)) {
          throw new Error('Este CPF/CNPJ já está cadastrado em outra conta.')
        }
      }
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
    async hasPassword() {
      return delay(loadSession()?.hasPassword !== false, 60)
    },
    async completeProfile(input: ProfileCompletionInput) {
      if (documentTaken(input.cpf)) {
        throw new Error('Este CPF/CNPJ já está cadastrado em outra conta.')
      }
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
        // Login social: e-mail já verificado pelo provedor.
        emailVerified: true,
        hasPassword: false,
        createdAt: new Date().toISOString(),
      }
      db.users.push(user)
      localStorage.setItem(STORAGE_KEY, JSON.stringify(user))
      localStorage.removeItem(PENDING_KEY)
      emitAuth()
      return delay(clone(user))
    },
    async sendEmailCode() {
      // Mock: finge enviar (sem e-mail real). Qualquer código de 6 dígitos confirma.
      return delay(undefined)
    },
    async confirmEmailCode(code: string) {
      if (!/^\d{6}$/.test(code)) throw new Error('Código incorreto. Tente novamente.')
      const current = loadSession()
      if (!current) throw new Error('Sessão expirada.')
      const updated = { ...current, emailVerified: true }
      const idx = db.users.findIndex((u) => u.id === current.id)
      if (idx >= 0) db.users[idx] = updated
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated))
      return delay(clone(updated))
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
    async getBySlug(slug) {
      const user = db.users.find((u) => u.slug === slug) ?? null
      return delay(user ? clone(user) : null, 80)
    },
  },

  spaces: {
    async search(filters) {
      let list = db.spaces.filter((s) => s.status === 'ACTIVE')

      if (filters.query) {
        // Busca livre (nome, cidade, descrição), sem diferenciar acentos/maiúsculas
        const q = normalizePlace(filters.query)
        list = list.filter(
          (s) =>
            normalizePlace(s.name).includes(q) ||
            normalizePlace(s.city).includes(q) ||
            normalizePlace(s.description).includes(q),
        )
      }
      if (filters.city) {
        // Com raio: cidades vizinhas (distância entre municípios); sem raio, ou com
        // cidade fora da base, o filtro por nome (sem acento/maiúsculas).
        const near = filters.radiusKm
          ? withinRadius(await loadCities(), list, filters.city, filters.radiusKm)
          : null
        if (near) list = near
        else {
          const c = normalizePlace(parseCityInput(filters.city).name)
          list = list.filter((s) => normalizePlace(s.city).includes(c))
        }
      }
      if (filters.eventTypes?.length) {
        // Espaço com 'ANY' aceita qualquer tipo de evento
        list = list.filter(
          (s) => s.eventTypes.includes('ANY') || filters.eventTypes!.some((t) => s.eventTypes.includes(t)),
        )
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
    async getBySlug(slug) {
      const space = db.spaces.find((s) => s.slug === slug) ?? null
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
    async blockDates(spaceId, dates) {
      for (const d of dates) {
        if (!db.blocked.some((b) => b.spaceId === spaceId && b.date === d)) {
          db.blocked.push({ id: `bd-${Date.now()}-${d}`, spaceId, date: d })
        }
      }
      return delay(undefined, 120)
    },
    async unblockDate(spaceId, date) {
      db.blocked = db.blocked.filter((b) => !(b.spaceId === spaceId && b.date === date))
      return delay(undefined, 120)
    },
    async occupancy(spaceId) {
      return delay(spaceOccupancy(spaceId), 120)
    },
    async create(input: SpaceInput) {
      const current = loadSession()
      const space = buildSpaceFromInput(`sp-${Date.now()}`, current?.id ?? 'user-3', input)
      space.slug = slugify(input.name) || space.id
      space.numero = nextNumero(db.spaces)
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
    async cancel(bookingId) {
      const booking = db.bookings.find((b) => b.id === bookingId)
      if (!booking) throw new Error('Reserva não encontrada')
      const contract = db.contracts.find((c) => c.id === booking.contractId)
      const policy = contract?.cancellationPolicy ?? 'MODERATE'
      const { amount: refund } = computeRefund(booking.date, booking.totalPrice, policy)
      booking.status = 'CANCELLED'
      // O contrato é cancelado mesmo se já estava assinado — refletir o
      // cancelamento na página de contratos.
      if (contract) contract.status = 'CANCELLED'
      // Reembolso só faz sentido se houve pagamento concluído.
      const paidTx = db.transactions.find(
        (t) => t.bookingId === booking.id && t.type === 'PAYMENT' && t.status === 'COMPLETED',
      )
      if (paidTx && refund > 0) {
        db.transactions.push({
          id: `tx-${Date.now()}`,
          numero: nextNumero(db.transactions),
          bookingId: booking.id,
          type: 'REFUND',
          description: `Reembolso: cancelamento (${db.spaces.find((s) => s.id === booking.spaceId)?.name ?? 'Espaço'})`,
          amount: refund,
          platformFee: 0,
          netAmount: -refund,
          status: 'COMPLETED',
          createdAt: new Date().toISOString(),
        })
      }
      // Transação pendente (ainda não paga) é apenas cancelada.
      const pendingTx = db.transactions.find(
        (t) => t.bookingId === booking.id && t.status === 'PENDING',
      )
      if (pendingTx) pendingTx.status = 'CANCELLED'
      return delay({ booking: clone(booking), refund: paidTx ? refund : 0 })
    },
    async hostCancel(bookingId, reason) {
      const trimmed = reason.trim()
      // Mesma validação da RPC host_cancel_booking (0044) — o mock precisa
      // recusar o que o banco recusaria, senão o teste passa e a produção quebra.
      if (trimmed.length < 10) {
        throw new Error('Descreva o motivo do cancelamento (mínimo 10 caracteres).')
      }
      const booking = db.bookings.find((b) => b.id === bookingId)
      if (!booking) throw new Error('Reserva não encontrada')
      if (booking.status === 'CANCELLED') {
        return delay({ booking: clone(booking), refund: 0 })
      }
      booking.status = 'CANCELLED'
      booking.cancellationReason = trimmed
      const contract = db.contracts.find((c) => c.id === booking.contractId)
      if (contract) contract.status = 'CANCELLED'

      // Cancelamento pelo anfitrião: reembolso INTEGRAL, sem política de
      // antecedência (o cliente não teve culpa).
      const paidTx = db.transactions.find(
        (t) => t.bookingId === booking.id && t.type === 'PAYMENT' && t.status === 'COMPLETED',
      )
      const refund = paidTx ? booking.totalPrice : 0
      if (refund > 0) {
        db.transactions.push({
          id: `tx-${Date.now()}`,
          numero: nextNumero(db.transactions),
          bookingId: booking.id,
          type: 'REFUND',
          description: `Reembolso integral: cancelado pelo anfitrião (${db.spaces.find((s) => s.id === booking.spaceId)?.name ?? 'Espaço'})`,
          amount: refund,
          platformFee: 0,
          netAmount: -refund,
          status: 'COMPLETED',
          createdAt: new Date().toISOString(),
        })
      }
      const pendingTx = db.transactions.find(
        (t) => t.bookingId === booking.id && t.status === 'PENDING',
      )
      if (pendingTx) pendingTx.status = 'CANCELLED'
      return delay({ booking: clone(booking), refund })
    },
    async create(input: CreateBookingInput) {
      const space = db.spaces.find((s) => s.id === input.spaceId)
      if (!space) throw new Error('Espaço não encontrado')
      assertNoConflict(input)
      // Resolve os adicionais escolhidos com o preço autoritativo do espaço.
      const addons: BookingAddon[] = (input.addons ?? []).flatMap((sel) => {
        const a = space.addons.find((x) => x.id === sel.addonId)
        if (!a) return []
        const quantity = a.pricingType === 'PER_GUEST' ? input.guestsCount : sel.quantity || 1
        return [{ addonId: a.id, name: a.name, quantity, price: a.price }]
      })
      const breakdown = computeRangeBreakdown({
        space,
        period: input.period,
        date: input.date,
        endDate: input.endDate,
        startsPreviousEvening: input.startsPreviousEvening,
        addons,
      })
      // Boas-vindas: decide a isenção na criação (como o trigger do banco)
      const feeWaived = breakdown.serviceFee > 0 && hostWelcome(space.hostId).remaining > 0
      if (feeWaived) breakdown.serviceFee = 0
      const current = loadSession()
      const contractId = `ct-${Date.now()}`
      const booking: Booking = {
        feeWaived,
        id: `bk-${Date.now()}`,
        spaceId: input.spaceId,
        clientId: current?.id ?? 'user-1',
        eventType: input.eventType,
        date: input.date,
        endDate: input.endDate ?? null,
        period: input.period,
        startsPreviousEvening: input.startsPreviousEvening ?? false,
        guestsCount: input.guestsCount,
        status: input.requiresPayment ? 'PENDING' : 'CONFIRMED',
        breakdown,
        totalPrice: breakdown.total,
        addons,
        contractId,
        createdAt: new Date().toISOString(),
      }
      booking.numero = nextNumero(db.bookings)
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
      contract.numero = nextNumero(db.contracts)
      db.contracts.push(contract)
      return delay(clone(booking))
    },
    async createManual(input: CreateManualBookingInput) {
      const space = db.spaces.find((s) => s.id === input.spaceId)
      if (!space) throw new Error('Espaço não encontrado')
      assertNoConflict(input)
      const total = input.totalPrice
      const booking: Booking = {
        id: `bk-${Date.now()}`,
        spaceId: input.spaceId,
        clientId: space.hostId, // sem cliente da plataforma: placeholder = anfitrião
        eventType: input.eventType,
        date: input.date,
        endDate: input.endDate ?? null,
        period: input.period,
        startsPreviousEvening: input.startsPreviousEvening ?? false,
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
      booking.numero = nextNumero(db.bookings)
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
    async byHost(hostId) {
      const hostSpaceIds = db.spaces.filter((s) => s.hostId === hostId).map((s) => s.id)
      const list = db.bookings
        .filter((b) => hostSpaceIds.includes(b.spaceId))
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
      if (booking.isPaid) throw new Error('Este aluguel já foi pago.')
      const token = booking.paymentLinkToken ?? crypto.randomUUID()
      booking.paymentLinkToken = token
      const space = db.spaces.find((s) => s.id === booking.spaceId)
      // Gera o contrato digital junto com o link (se ainda não existir).
      if (!booking.contractId) {
        const contractId = `ct-${Date.now()}`
        const seq = String(db.contracts.length + 1).padStart(4, '0')
        const hostUser = db.users.find((u) => u.id === space?.hostId)
        const hostProfile = db.hosts.find((h) => h.userId === space?.hostId)
        const template = db.templates.find((t) => t.hostId === space?.hostId)
        db.contracts.push({
          id: contractId,
          numero: nextNumero(db.contracts),
          bookingId: booking.id,
          contractNumber: `ESP-${new Date().getFullYear()}-${seq}`,
          status: 'PENDING_SIGNATURE',
          cancellationPolicy: template?.cancellationPolicy ?? 'MODERATE',
          signedByClientAt: null,
          signedByHostAt: new Date().toISOString(),
          signatureHash: null,
          createdAt: new Date().toISOString(),
          clientName: booking.clientName ?? '',
          clientDoc: booking.clientCpf ?? '',
          hostName: hostUser?.name ?? '',
          hostDoc: hostProfile?.cpfCnpj ?? '',
        })
        booking.contractId = contractId
      }
      // Lança o valor "a receber" no financeiro (transação pendente).
      const hasActiveTx = db.transactions.some(
        (t) => t.bookingId === booking.id && t.type === 'PAYMENT' && t.status !== 'CANCELLED',
      )
      if (!hasActiveTx) {
        // Boas-vindas: reavalia a cada cobrança nova (link cancelado devolveu a vaga)
        booking.feeWaived = false
        const fullFee = Math.round(booking.totalPrice * getPlatformFeeRate())
        booking.feeWaived = fullFee > 0 && !!space && hostWelcome(space.hostId).remaining > 0
        const fee = booking.feeWaived ? 0 : fullFee
        db.transactions.push({
          id: `tx-${Date.now()}`,
          numero: nextNumero(db.transactions),
          bookingId: booking.id,
          type: 'PAYMENT',
          description: `Link de pagamento: ${space?.name ?? 'Espaço'} (${booking.clientName ?? 'cliente'})`,
          amount: booking.totalPrice,
          platformFee: fee,
          netAmount: booking.totalPrice - fee,
          status: 'PENDING',
          createdAt: new Date().toISOString(),
        })
      }
      return delay({
        token,
        url: `${window.location.origin}/pagar/${token}`,
        contractId: booking.contractId,
      })
    },
    async cancelPaymentLink(bookingId) {
      const booking = db.bookings.find((b) => b.id === bookingId)
      if (!booking) throw new Error('Reserva não encontrada')
      if (booking.isPaid) throw new Error('Este aluguel já foi pago. O link não pode ser cancelado.')
      booking.paymentLinkToken = null
      booking.manualPaymentType = 'MANUAL'
      const tx = db.transactions.find((t) => t.bookingId === booking.id && t.status === 'PENDING')
      if (tx) tx.status = 'CANCELLED'
      const contract = db.contracts.find((c) => c.id === booking.contractId)
      if (contract && contract.status !== 'SIGNED') contract.status = 'CANCELLED'
      booking.contractId = null
      return delay(clone(booking))
    },
    async confirmManualPayment(bookingId) {
      const booking = db.bookings.find((b) => b.id === bookingId)
      if (!booking) throw new Error('Reserva não encontrada')
      booking.isPaid = true
      if (booking.paymentLinkToken) booking.manualPaymentType = 'PAYMENT_LINK'
      const tx = db.transactions.find((t) => t.bookingId === booking.id && t.status === 'PENDING')
      if (tx) tx.status = 'COMPLETED'
      return delay(clone(booking))
    },
    async getByPaymentToken(token) {
      const booking = db.bookings.find((b) => b.paymentLinkToken === token) ?? null
      return delay(booking ? clone(booking) : null)
    },
    async getPaymentLinkContract(token) {
      const booking = db.bookings.find((b) => b.paymentLinkToken === token)
      if (!booking) return delay({ contract: null, template: null })
      const contract =
        db.contracts.find((c) => c.id === booking.contractId && c.status !== 'CANCELLED') ?? null
      const space = db.spaces.find((s) => s.id === booking.spaceId)
      const template = db.templates.find((t) => t.hostId === space?.hostId) ?? null
      return delay({
        contract: contract ? clone(contract) : null,
        template: template ? clone(template) : null,
      })
    },
    async payByLink(token, method) {
      const booking = db.bookings.find((b) => b.paymentLinkToken === token)
      if (!booking) throw new Error('Link de pagamento inválido ou expirado.')
      if (booking.isPaid) return delay({ booking: clone(booking) })
      // Sem gateway no mock: registra o método e fica "processando" até o
      // anfitrião confirmar o recebimento (nunca marca como pago aqui).
      booking.paymentMethod = method === 'PIX' ? 'PIX' : 'CARD'
      booking.manualPaymentType = 'PAYMENT_LINK'
      return delay({ booking: clone(booking) })
    },
  },

  reviews: {
    async bySpace(spaceId) {
      return delay(db.reviews.filter((r) => r.spaceId === spaceId).map(clone))
    },
  },

  messages: {
    async conversations(userId) {
      const list = db.conversations
        .filter((c) => c.participantIds.includes(userId))
        .map((c) => ({
          ...clone(c),
          unreadCount: db.messages.filter(
            (m) => m.conversationId === c.id && m.senderId !== userId && !m.readAt,
          ).length,
        }))
      return delay(list)
    },
    async getOrCreate(userId, otherUserId, spaceId = null) {
      const existing = db.conversations.find(
        (c) =>
          c.participantIds.includes(userId) &&
          c.participantIds.includes(otherUserId) &&
          (spaceId ? c.spaceId === spaceId : true),
      )
      if (existing) return delay(clone(existing), 120)
      const conv: Conversation = {
        id: `conv-${Date.now()}`,
        participantIds: [userId, otherUserId],
        spaceId: spaceId ?? null,
        lastMessageAt: new Date().toISOString(),
        lastMessagePreview: '',
        unreadCount: 0,
      }
      db.conversations.push(conv)
      return delay(clone(conv), 120)
    },
    async markRead(conversationId, userId) {
      const now = new Date().toISOString()
      for (const m of db.messages) {
        if (m.conversationId === conversationId && m.senderId !== userId && !m.readAt) m.readAt = now
      }
      return delay(undefined, 80)
    },
    async unreadTotal(userId) {
      const convIds = db.conversations
        .filter((c) => c.participantIds.includes(userId))
        .map((c) => c.id)
      const total = db.messages.filter(
        (m) => convIds.includes(m.conversationId) && m.senderId !== userId && !m.readAt,
      ).length
      return delay(total, 80)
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

  favorites: {
    async ids(userId) {
      return delay(db.favorites.filter((f) => f.userId === userId).map((f) => f.spaceId), 80)
    },
    async list(userId) {
      const ids = db.favorites.filter((f) => f.userId === userId).map((f) => f.spaceId)
      return delay(db.spaces.filter((s) => ids.includes(s.id)).map(clone))
    },
    async toggle(userId, spaceId) {
      const idx = db.favorites.findIndex((f) => f.userId === userId && f.spaceId === spaceId)
      if (idx >= 0) {
        db.favorites.splice(idx, 1)
        return delay(false, 80)
      }
      db.favorites.push({ userId, spaceId })
      return delay(true, 80)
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
      const hostTpls = db.templates.filter((t) => t.hostId === hostId)
      const tpl = hostTpls.find((t) => t.isDefault) ?? hostTpls[0] ?? null
      return delay(tpl ? clone(tpl) : null)
    },
    async setDefaultTemplate(hostId, templateId) {
      db.templates = db.templates.map((t) =>
        t.hostId === hostId ? { ...t, isDefault: t.id === templateId } : t,
      )
      return delay(undefined)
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
      // Receita do mês corrente, LÍQUIDA de reembolsos: recebimentos concluídos + reembolsos
      // (REFUND tem netAmount negativo). Assim reserva cancelada deixa de contar receita.
      const monthKey = now.toISOString().slice(0, 7)
      const monthRevenue = db.transactions
        .filter((t) => t.createdAt.slice(0, 7) === monthKey)
        .filter((t) => t.status === 'COMPLETED' && (t.type === 'PAYMENT' || t.type === 'REFUND'))
        .reduce((sum, t) => sum + t.netAmount, 0)
      // Contadores só de reservas efetivas (ativas/pagas); pendentes e canceladas à parte.
      const activeBookings = hostBookings.filter((b) => b.status === 'CONFIRMED' || b.status === 'COMPLETED')
      return delay({
        totalBookings: activeBookings.length,
        pendingBookings: hostBookings.filter((b) => b.status === 'PENDING').length,
        cancelledBookings: hostBookings.filter((b) => b.status === 'CANCELLED').length,
        monthRevenue,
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
    async disconnectMercadoPago() {
      const current = loadSession()
      const idx = db.hosts.findIndex((h) => h.userId === current?.id)
      if (idx >= 0) db.hosts[idx] = { ...db.hosts[idx], mpCollectorId: null, mpEmail: null }
      return delay(undefined, 120)
    },
    async welcomeStatus(hostId) {
      return delay(hostWelcome(hostId))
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
    async getFeatureFlags() {
      return delay(clone(db.featureFlags))
    },
    async saveFeatureFlags(flags) {
      db.featureFlags = clone(flags)
      return delay(clone(db.featureFlags))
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

  admin: {
    async hosts() {
      const hostUsers = db.users.filter((u) => u.role === 'HOST' || u.role === 'BOTH')
      return delay(
        hostUsers.map((u) => {
          const hp = db.hosts.find((h) => h.userId === u.id)
          return {
            userId: u.id,
            name: u.name,
            email: u.email,
            mpConnected: !!hp?.mpCollectorId,
            mpCollectorId: hp?.mpCollectorId ?? null,
            mpConnectedAt: hp?.mpCollectorId ? '2026-07-01T10:00:00Z' : null,
            spaceCount: db.spaces.filter((s) => s.hostId === u.id).length,
            memberSince: hp?.memberSince ?? null,
          }
        }),
      )
    },
  },
}
