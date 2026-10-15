import type { PostgrestError } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabase'
import type {
  Api,
  CreateBookingInput,
  CreateManualBookingInput,
  HostMetrics,
  LoginInput,
  ProfileCompletionInput,
  RegisterInput,
  SpaceInput,
} from '@/services/api'
import type { Booking, ContractTemplate, SearchFilters, SpacePeriod, User } from '@/types'
import {
  computeRangeBreakdown,
  datesInRange,
  periodsConflict,
  previousDay,
  startingPrice,
} from '@/utils/pricing'
import { PERIOD_LABELS, PLATFORM_FEE_RATE } from '@/utils/constants'
import { createPayLinkCheckout, isMercadoPagoConfigured } from '@/lib/payments'
import { normalizeSocialLinks } from '@/utils/social'
import {
  SPACE_SELECT,
  toBooking,
  toContract,
  toContractTemplate,
  toConversation,
  toHostProfile,
  toMessage,
  toReview,
  toSpace,
  toTransaction,
  toUser,
} from './mappers'
import type {
  BookingRow,
  ContractRow,
  ContractTemplateRow,
  ConversationRow,
  HostProfileRow,
  MessageRow,
  ProfileRow,
  ReviewRow,
  SiteSettingsRow,
  SpaceRow,
  TransactionRow,
} from './rows'
import { findCity, loadCities, normalizePlace, parseCityInput, withinRadius } from '@/utils/geo'

/** Lança em caso de erro do Postgrest; senão devolve os dados. */
function unwrap<T>(res: { data: T; error: PostgrestError | null }): T {
  if (res.error) throw new Error(res.error.message)
  return res.data
}

/**
 * Mensagem útil a partir de um erro de `functions.invoke`. O `error.message` do
 * supabase-js é sempre genérico ("Edge Function returned a non-2xx status code");
 * a mensagem de verdade (ex.: a validação do motivo do cancelamento) está no
 * corpo JSON da resposta, em `context`.
 */
async function readFunctionError(error: unknown, fallback: string): Promise<string> {
  const context = (error as { context?: { json?: () => Promise<unknown> } }).context
  if (typeof context?.json === 'function') {
    try {
      const body = (await context.json()) as { error?: string } | null
      if (body?.error) return body.error
    } catch {
      /* corpo vazio ou não-JSON: usa o fallback */
    }
  }
  return fallback
}

async function fetchProfile(id: string): Promise<User | null> {
  const { data, error } = await supabase.from('profiles').select('*').eq('id', id).maybeSingle()
  if (error) throw new Error(error.message)
  return data ? toUser(data as ProfileRow) : null
}

async function hostSpaceIds(hostId: string): Promise<string[]> {
  const rows = unwrap(await supabase.from('spaces').select('id').eq('host_id', hostId))
  return (rows as { id: string }[]).map((r) => r.id)
}

async function templateForHost(hostId: string): Promise<ContractTemplate | null> {
  const { data } = await supabase.from('contract_templates').select('*').eq('host_id', hostId).maybeSingle()
  return data ? toContractTemplate(data as ContractTemplateRow) : null
}

/** Insere as tabelas-filhas (fotos/preços/regras/add-ons) de um espaço. */
async function insertSpaceChildren(spaceId: string, input: SpaceInput): Promise<void> {
  if (input.photos.length) {
    unwrap(
      await supabase.from('space_photos').insert(
        input.photos.map((url, i) => ({ space_id: spaceId, url, order: i, is_cover: i === 0 })),
      ),
    )
  }
  if (input.pricing.length) {
    unwrap(
      await supabase.from('space_pricing').insert(
        input.pricing.map((p) => ({
          space_id: spaceId,
          period: p.period,
          price: p.price,
          weekend_multiplier: p.weekendMultiplier,
          check_in: p.checkIn,
          check_out: p.checkOut,
        })),
      ),
    )
  }
  if (input.rules.length) {
    unwrap(
      await supabase.from('space_rules').insert(
        input.rules.map((r) => ({ space_id: spaceId, description: r.description, is_allowed: r.isAllowed })),
      ),
    )
  }
  if (input.addons.length) {
    unwrap(
      await supabase.from('space_addons').insert(
        input.addons.map((a) => ({
          space_id: spaceId,
          name: a.name,
          pricing_type: a.pricingType,
          price: a.price,
          is_mandatory: a.isMandatory,
          stock: a.stock,
        })),
      ),
    )
  }
}

function spaceRowFromInput(input: SpaceInput, hostId: string) {
  return {
    host_id: hostId,
    name: input.name,
    description: input.description,
    address: input.address,
    city: input.city,
    state: input.state,
    capacity_standing: input.capacityStanding,
    capacity_seated: input.capacitySeated,
    parking_spots: input.parkingSpots,
    cleaning_fee: input.cleaningFee,
    deposit_amount: input.depositAmount,
    status: input.status,
    infra: input.infra,
    custom_infra: input.customInfra,
    event_types: input.eventTypes,
    allows_multi_day: input.allowsMultiDay,
    video_url: input.videoUrl ?? null,
    rental_mode: input.rentalMode ?? 'BOTH',
    max_rental_days: input.maxRentalDays ?? null,
  }
}

/** Ocupação por dia+período do espaço via RPC pública (sem PII). */
async function fetchOccupancy(spaceId: string): Promise<{ date: string; period: SpacePeriod }[]> {
  const { data, error } = await supabase.rpc('get_space_occupancy', { p_space_id: spaceId })
  if (error) throw new Error(error.message)
  return ((data ?? []) as { date: string; period: SpacePeriod }[]).map((r) => ({
    date: r.date,
    period: r.period,
  }))
}

/** Lança erro amigável se algum dia+período da nova reserva já estiver ocupado. */
async function assertNoConflict(input: {
  spaceId: string
  date: string
  endDate?: string | null
  period: SpacePeriod
  startsPreviousEvening?: boolean
}): Promise<void> {
  const occupied = await fetchOccupancy(input.spaceId)
  const wanted = datesInRange(input.date, input.endDate).map((d) => ({ date: d, period: input.period }))
  if (input.startsPreviousEvening) {
    wanted.push({ date: previousDay(input.date), period: 'EVENING' as const })
  }
  for (const w of wanted) {
    if (occupied.some((o) => o.date === w.date && periodsConflict(o.period, w.period))) {
      const [y, m, d] = w.date.split('-')
      throw new Error(`${PERIOD_LABELS[w.period]} de ${d}/${m}/${y} já está reservado ou bloqueado.`)
    }
  }
}

async function spaceById(id: string) {
  const data = unwrap(await supabase.from('spaces').select(SPACE_SELECT).eq('id', id).single())
  return toSpace(data as SpaceRow)
}

/** Anexa o contractId a uma reserva (a relação vive na tabela contracts). */
async function attachContractIds(bookings: Booking[]): Promise<Booking[]> {
  if (!bookings.length) return bookings
  const ids = bookings.map((b) => b.id)
  const rows = unwrap(await supabase.from('contracts').select('id, booking_id').in('booking_id', ids))
  const byBooking = new Map((rows as { id: string; booking_id: string }[]).map((r) => [r.booking_id, r.id]))
  return bookings.map((b) => ({ ...b, contractId: byBooking.get(b.id) ?? null }))
}

/**
 * Mensagens claras para os erros de Auth mais comuns (o Supabase responde em inglês).
 * `code` vem do AuthError (supabase-js v2).
 */
function authErrorMessage(error: { code?: string; message?: string } | null, fallback: string): string {
  switch (error?.code) {
    case 'invalid_credentials':
      return 'E-mail ou senha incorretos. Se você criou a conta com o Google, use "Continuar com Google" ou "Esqueci a senha".'
    case 'email_not_confirmed':
      return 'Confirme seu e-mail pelo link que enviamos no cadastro antes de entrar.'
    case 'user_already_exists':
    case 'email_exists':
      return 'Este e-mail já tem cadastro. Entre com sua senha ou com "Continuar com Google".'
    case 'weak_password':
      return 'Senha fraca. Use pelo menos 8 caracteres, misturando letras e números.'
    case 'unexpected_failure':
      // O trigger de perfil recusa CPF/CNPJ repetido (índice único da 0042) e o Auth
      // devolve só "Database error saving new user".
      if (error.message?.includes('Database error saving new user')) {
        return 'Não foi possível criar a conta: este CPF/CNPJ ou e-mail já está cadastrado. Faça login ou recupere sua senha.'
      }
      return fallback
    case 'over_email_send_rate_limit':
    case 'over_request_rate_limit':
      return 'Muitas tentativas seguidas. Aguarde alguns minutos e tente de novo.'
    default:
      return fallback
  }
}

export const supabaseApi: Api = {
  auth: {
    async login({ email, password }: LoginInput) {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) throw new Error(authErrorMessage(error, 'Não foi possível entrar. Verifique suas credenciais.'))
      const profile = await fetchProfile(data.user.id)
      if (!profile) throw new Error('Perfil não encontrado.')
      return profile
    },
    async register(input: RegisterInput) {
      // Bloqueia CPF/CNPJ já cadastrado (mensagem amigável antes do signUp).
      const { data: taken } = await supabase.rpc('document_taken', { p_doc: input.cpf })
      if (taken) throw new Error('Este CPF/CNPJ já está cadastrado. Faça login ou recupere sua senha.')
      // O perfil é criado no servidor pelo trigger handle_new_user a partir
      // destes metadados — não inserimos profiles pelo cliente (funciona mesmo
      // com "Confirm email" ligado, quando não há sessão após o signUp).
      const { data, error } = await supabase.auth.signUp({
        email: input.email,
        password: input.password,
        options: {
          data: {
            name: input.name,
            cpf: input.cpf,
            phone: input.phone,
            city: input.city,
            state: input.state,
            role: input.role,
            terms_version: '1.0',
          },
        },
      })
      if (error || !data.user) throw new Error(authErrorMessage(error, 'Não foi possível criar a conta. Tente novamente.'))
      // Com confirmação de e-mail ligada, o Supabase não acusa e-mail repetido (para
      // não revelar quem tem conta): devolve um usuário sem identidades e não envia
      // e-mail nenhum. Sem esta checagem a tela diria "enviamos o e-mail" à toa.
      if (data.user.identities?.length === 0) {
        throw new Error(authErrorMessage({ code: 'user_already_exists' }, ''))
      }
      if (!data.session) {
        // Confirmação de e-mail ativada: conta criada, mas ainda sem sessão.
        throw new Error(
          'Conta criada! Enviamos um e-mail de confirmação. Confirme o endereço para entrar.',
        )
      }
      const profile = await fetchProfile(data.user.id)
      if (profile) return profile
      // Rede de segurança: se o trigger handle_new_user (migration 0015) ainda
      // não estiver aplicado, cria o perfil pelo cliente (comportamento antigo).
      const inserted = unwrap(
        await supabase
          .from('profiles')
          .insert({
            id: data.user.id,
            name: input.name,
            email: input.email,
            cpf: input.cpf,
            phone: input.phone,
            city: input.city,
            state: input.state,
            role: input.role,
            is_verified: false,
            terms_accepted_at: new Date().toISOString(),
            terms_version: '1.0',
          })
          .select('*')
          .single(),
      )
      return toUser(inserted as ProfileRow)
    },
    async logout() {
      await supabase.auth.signOut()
    },
    async me() {
      const { data } = await supabase.auth.getSession()
      if (!data.session) return null
      return fetchProfile(data.session.user.id)
    },
    async requestPasswordReset(email: string) {
      await supabase.auth.resetPasswordForEmail(email)
    },
    async updateProfile(patch) {
      const { data: session } = await supabase.auth.getSession()
      const id = session.session?.user.id
      if (!id) throw new Error('Sessão expirada')
      const dbPatch: Record<string, unknown> = {}
      if (patch.name !== undefined) dbPatch.name = patch.name
      if (patch.cpf !== undefined) {
        // Só checa quando o documento REALMENTE muda. Checar sempre travaria o
        // perfil de quem tem um CPF duplicado herdado (a 0042 preservou esses
        // casos): `document_taken` responderia true para o próprio documento.
        const currentProfile = await fetchProfile(id)
        const digits = (v: string) => v.replace(/\D/g, '')
        if (!currentProfile || digits(currentProfile.cpf) !== digits(patch.cpf)) {
          const { data: taken } = await supabase.rpc('document_taken', { p_doc: patch.cpf })
          if (taken) throw new Error('Este CPF/CNPJ já está cadastrado em outra conta.')
        }
        dbPatch.cpf = patch.cpf
      }
      if (patch.phone !== undefined) dbPatch.phone = patch.phone
      if (patch.city !== undefined) dbPatch.city = patch.city
      if (patch.state !== undefined) dbPatch.state = patch.state
      if (patch.avatar !== undefined) dbPatch.avatar = patch.avatar
      // CLIENT ↔ HOST/BOTH (virar anfitrião). A guarda do banco nunca deixa virar ADMIN.
      if (patch.role !== undefined && patch.role !== 'ADMIN') dbPatch.role = patch.role
      const updated = unwrap(
        await supabase.from('profiles').update(dbPatch).eq('id', id).select('*').single(),
      )
      return toUser(updated as ProfileRow)
    },
    async changePassword(currentPassword, newPassword) {
      void currentPassword // o Supabase valida a sessão; não requer a senha atual aqui
      const { error } = await supabase.auth.updateUser({ password: newPassword })
      if (error) throw new Error(error.message)
    },
    async hasPassword() {
      // Conta criada pelo Google não tem senha (identidade "email" ausente).
      const { data } = await supabase.auth.getSession()
      const user = data.session?.user
      if (!user) return false
      const providers = (user.app_metadata?.providers as string[] | undefined) ?? []
      return providers.includes('email') || (user.identities ?? []).some((i) => i.provider === 'email')
    },
    async loginWithGoogle() {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}/auth/callback`,
          // Força a tela de escolha de conta: sem isto o Google reaproveita a
          // sessão ativa e o usuário cai no cadastro sem ter escolhido nada.
          queryParams: { prompt: 'select_account' },
        },
      })
      if (error) {
        // A mensagem exibida é genérica; preserva a causa real para diagnóstico.
        console.error('[auth] signInWithOAuth(google) falhou:', error.message)
        throw new Error('Não foi possível iniciar o login com Google.')
      }
    },
    async completeProfile(input: ProfileCompletionInput) {
      const { data: session } = await supabase.auth.getSession()
      const authUser = session.session?.user
      if (!authUser) throw new Error('Sessão expirada')
      // Bloqueia CPF/CNPJ já usado por OUTRA conta (a RPC ignora o próprio id).
      const { data: taken } = await supabase.rpc('document_taken', { p_doc: input.cpf })
      if (taken) throw new Error('Este CPF/CNPJ já está cadastrado em outra conta.')
      const meta = authUser.user_metadata ?? {}
      const profileRow = {
        id: authUser.id,
        name: (meta.full_name as string) ?? (meta.name as string) ?? authUser.email ?? '',
        email: authUser.email ?? '',
        avatar: (meta.avatar_url as string) ?? (meta.picture as string) ?? null,
        cpf: input.cpf,
        phone: input.phone,
        city: input.city,
        state: input.state,
        role: input.role,
        is_verified: false,
        terms_accepted_at: new Date().toISOString(),
        terms_version: '1.0',
      }
      const res = await supabase.from('profiles').upsert(profileRow).select('*').single()
      // Corrida com outro cadastro (ou CPF com outra formatação): o índice único barra.
      if (res.error?.code === '23505') throw new Error('Este CPF/CNPJ já está cadastrado em outra conta.')
      const saved = unwrap(res)
      return toUser(saved as ProfileRow)
    },
    async sendEmailCode() {
      const { error } = await supabase.functions.invoke('send-email-code')
      if (error) throw new Error('Não foi possível enviar o código. Tente novamente.')
    },
    async confirmEmailCode(code: string) {
      const { data, error } = await supabase.functions.invoke('verify-email-code', { body: { code } })
      if (error) throw new Error('Não foi possível confirmar o código. Tente novamente.')
      const res = data as { ok?: boolean; error?: string } | null
      if (!res?.ok) throw new Error(res?.error ?? 'Código inválido.')
      const { data: session } = await supabase.auth.getSession()
      const uid = session.session?.user.id
      const profile = uid ? await fetchProfile(uid) : null
      if (!profile) throw new Error('Sessão expirada. Faça login novamente.')
      return profile
    },
    onAuthChange(callback) {
      const emit = (session: { user: { id: string } } | null) => {
        // Não usar await de chamadas Supabase diretamente no callback de
        // onAuthStateChange (risco de deadlock): despacha em uma microtarefa.
        setTimeout(async () => {
          if (!session) return callback({ user: null, hasSession: false })
          try {
            const profile = await fetchProfile(session.user.id)
            // Perfil "stub" criado pelo trigger (sem CPF) = onboarding pendente:
            // sinaliza sessão sem usuário → o app leva a /completar-cadastro.
            const complete = !!profile && profile.cpf.trim() !== ''
            callback({ user: complete ? profile : null, hasSession: true })
          } catch (err) {
            // Sem isto o callback nunca roda e o app trava em `status: 'loading'`.
            console.error('[auth] falha ao carregar o perfil:', err)
            callback({ user: null, hasSession: true })
          }
        }, 0)
      }
      const { data } = supabase.auth.onAuthStateChange((_event, session) => emit(session))
      return () => data.subscription.unsubscribe()
    },
  },

  users: {
    async getById(id) {
      // View segura: expõe só nome/avatar/cidade/estado/slug (sem CPF/telefone/e-mail).
      const { data, error } = await supabase
        .from('public_profiles')
        .select('*')
        .eq('id', id)
        .maybeSingle()
      if (error) throw new Error(error.message)
      return data ? toUser(data as ProfileRow) : null
    },
    async getBySlug(slug) {
      const { data, error } = await supabase
        .from('public_profiles')
        .select('*')
        .eq('slug', slug)
        .maybeSingle()
      if (error) throw new Error(error.message)
      return data ? toUser(data as ProfileRow) : null
    },
  },

  spaces: {
    async search(filters: SearchFilters) {
      let query = supabase.from('spaces').select(SPACE_SELECT).eq('status', 'ACTIVE')
      if (filters.query) {
        // Vírgula, parênteses e curingas quebram (ou alteram) a sintaxe do .or()
        const term = filters.query.replace(/[,()%*\\]/g, ' ').trim()
        if (term) {
          // "sao paulo" também acha "São Paulo": soma o nome oficial do município, se houver
          const { name, uf } = parseCityInput(term)
          const official = findCity(await loadCities(), name, uf)?.name.replace(/[,()%*\\]/g, ' ')
          const extra = official && official !== term ? `,city.ilike.%${official}%` : ''
          query = query.or(`name.ilike.%${term}%,city.ilike.%${term}%,description.ilike.%${term}%${extra}`)
        }
      }
      // Com raio, a cidade é filtrada depois, pela distância entre municípios
      const cityTerm = filters.city ? parseCityInput(filters.city).name.replace(/[%*\\]/g, '') : ''
      if (cityTerm && !filters.radiusKm) query = query.ilike('city', `%${cityTerm}%`)
      // Espaço com 'ANY' aceita qualquer tipo de evento
      if (filters.eventTypes?.length) query = query.overlaps('event_types', [...filters.eventTypes, 'ANY'])
      if (filters.infra?.length) query = query.contains('infra', filters.infra)
      if (filters.minCapacity) query = query.gte('capacity_standing', filters.minCapacity)
      if (filters.minRating) query = query.gte('rating', filters.minRating)

      const rows = unwrap(await query)
      let list = (rows as SpaceRow[]).map(toSpace)
      if (cityTerm && filters.radiusKm) {
        const near = withinRadius(await loadCities(), list, filters.city!, filters.radiusKm)
        // Cidade fora da base de municípios: volta ao filtro por nome
        list = near ?? list.filter((s) => normalizePlace(s.city).includes(normalizePlace(cityTerm)))
      }

      // Filtros/ordenção derivados do preço (calculado a partir das tabelas-filhas)
      if (filters.minPrice != null) list = list.filter((s) => startingPrice(s) >= filters.minPrice!)
      if (filters.maxPrice != null) list = list.filter((s) => startingPrice(s) <= filters.maxPrice!)
      if (filters.sort === 'price_asc') list.sort((a, b) => startingPrice(a) - startingPrice(b))
      else if (filters.sort === 'price_desc') list.sort((a, b) => startingPrice(b) - startingPrice(a))
      else if (filters.sort === 'rating') list.sort((a, b) => b.rating - a.rating)
      else {
        // Relevância padrão: espaços mais alugados e acessados primeiro
        list.sort((a, b) => {
          const scoreA = a.bookingCount * 3 + a.viewCount * 0.01 + a.rating * 10
          const scoreB = b.bookingCount * 3 + b.viewCount * 0.01 + b.rating * 10
          return scoreB - scoreA
        })
      }

      const page = filters.page ?? 1
      const limit = filters.limit ?? 12
      const total = list.length
      return {
        data: list.slice((page - 1) * limit, (page - 1) * limit + limit),
        meta: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
      }
    },
    async featured() {
      // Espaços mais populares primeiro (por reservas e acessos)
      const rows = unwrap(
        await supabase
          .from('spaces')
          .select(SPACE_SELECT)
          .eq('status', 'ACTIVE')
          .order('booking_count', { ascending: false })
          .limit(3),
      )
      return (rows as SpaceRow[]).map(toSpace)
    },
    async getById(id) {
      const { data, error } = await supabase.from('spaces').select(SPACE_SELECT).eq('id', id).maybeSingle()
      if (error) throw new Error(error.message)
      return data ? toSpace(data as SpaceRow) : null
    },
    async getBySlug(slug) {
      const { data, error } = await supabase.from('spaces').select(SPACE_SELECT).eq('slug', slug).maybeSingle()
      if (error) throw new Error(error.message)
      return data ? toSpace(data as SpaceRow) : null
    },
    async byHost(hostId) {
      const rows = unwrap(await supabase.from('spaces').select(SPACE_SELECT).eq('host_id', hostId))
      return (rows as SpaceRow[]).map(toSpace)
    },
    async blockedDates(spaceId) {
      const [blockedRows, manualRows] = await Promise.all([
        supabase.from('blocked_dates').select('date').eq('space_id', spaceId),
        // Aluguéis manuais também deixam a data indisponível para o público.
        supabase
          .from('bookings')
          .select('date')
          .eq('space_id', spaceId)
          .eq('is_manual', true)
          .neq('status', 'CANCELLED'),
      ])
      const dates = [
        ...(unwrap(blockedRows) as { date: string }[]),
        ...(unwrap(manualRows) as { date: string }[]),
      ].map((r) => r.date)
      return [...new Set(dates)]
    },
    async blockDates(spaceId, dates) {
      if (!dates.length) return
      // owns_space garante que só o dono bloqueia; unique(space_id,date) evita duplicar.
      unwrap(
        await supabase
          .from('blocked_dates')
          .upsert(dates.map((d) => ({ space_id: spaceId, date: d })), { onConflict: 'space_id,date' }),
      )
    },
    async unblockDate(spaceId, date) {
      unwrap(await supabase.from('blocked_dates').delete().eq('space_id', spaceId).eq('date', date))
    },
    async occupancy(spaceId) {
      return fetchOccupancy(spaceId)
    },
    async create(input: SpaceInput) {
      const { data: session } = await supabase.auth.getSession()
      const hostId = session.session?.user.id
      if (!hostId) throw new Error('Sessão expirada')
      const row = unwrap(
        await supabase.from('spaces').insert(spaceRowFromInput(input, hostId)).select('id').single(),
      )
      const id = (row as { id: string }).id
      await insertSpaceChildren(id, input)
      return spaceById(id)
    },
    async update(id, input: SpaceInput) {
      const { data: session } = await supabase.auth.getSession()
      const hostId = session.session?.user.id
      if (!hostId) throw new Error('Sessão expirada')
      unwrap(await supabase.from('spaces').update(spaceRowFromInput(input, hostId)).eq('id', id).select('id'))
      // Substitui as tabelas-filhas
      await Promise.all([
        supabase.from('space_photos').delete().eq('space_id', id),
        supabase.from('space_pricing').delete().eq('space_id', id),
        supabase.from('space_rules').delete().eq('space_id', id),
        supabase.from('space_addons').delete().eq('space_id', id),
      ])
      await insertSpaceChildren(id, input)
      return spaceById(id)
    },
    async uploadPhoto(file: File) {
      const { data: session } = await supabase.auth.getSession()
      const uid = session.session?.user.id
      if (!uid) throw new Error('Sessão expirada')
      const ext = file.name.split('.').pop() || 'jpg'
      // Pasta = uid → RLS do Storage só permite gravar na própria pasta
      const path = `${uid}/${crypto.randomUUID()}.${ext}`
      const { error } = await supabase.storage.from('space-photos').upload(path, file, {
        cacheControl: '3600',
        upsert: false,
      })
      if (error) throw new Error(error.message)
      const { data } = supabase.storage.from('space-photos').getPublicUrl(path)
      return data.publicUrl
    },
  },

  bookings: {
    async byUser(userId) {
      const rows = unwrap(
        await supabase.from('bookings').select('*').eq('client_id', userId).order('date', { ascending: false }),
      )
      return attachContractIds((rows as BookingRow[]).map(toBooking))
    },
    async getById(id) {
      const { data, error } = await supabase.from('bookings').select('*').eq('id', id).maybeSingle()
      if (error) throw new Error(error.message)
      if (!data) return null
      const [booking] = await attachContractIds([toBooking(data as BookingRow)])
      return booking
    },
    async cancel(bookingId) {
      // Edge Function mp-refund: cancela (via RPC cancel_booking, que valida o
      // dono, aplica a política e registra o reembolso) e, quando houve pagamento
      // online, ESTORNA o valor no Mercado Pago com o token do anfitrião.
      const { data, error } = await supabase.functions.invoke('mp-refund', {
        body: { bookingId },
      })
      if (error) throw new Error(error.message)
      const refund = Number((data as { refund?: number } | null)?.refund ?? 0)
      const booking = await this.getById(bookingId)
      if (!booking) throw new Error('Reserva não encontrada.')
      return { booking, refund }
    },
    async hostCancel(bookingId, reason) {
      // Mesma Edge Function do cancelamento pelo cliente: a presença de `reason`
      // faz ela usar a RPC host_cancel_booking (reembolso integral) e disparar o
      // e-mail de aviso ao cliente. Estorno no Mercado Pago acontece lá dentro.
      const { data, error } = await supabase.functions.invoke('mp-refund', {
        body: { bookingId, reason },
      })
      if (error) throw new Error(await readFunctionError(error, 'Não foi possível cancelar a reserva.'))
      const refund = Number((data as { refund?: number } | null)?.refund ?? 0)
      const booking = await this.getById(bookingId)
      if (!booking) throw new Error('Reserva não encontrada.')
      return { booking, refund }
    },
    async create(input: CreateBookingInput) {
      const space = unwrap(
        await supabase.from('spaces').select(SPACE_SELECT).eq('id', input.spaceId).single(),
      )
      const mappedSpace = toSpace(space as SpaceRow)
      await assertNoConflict(input)
      const breakdown = computeRangeBreakdown({
        space: mappedSpace,
        period: input.period,
        date: input.date,
        endDate: input.endDate,
        startsPreviousEvening: input.startsPreviousEvening,
      })
      const { data: session } = await supabase.auth.getSession()
      const clientId = session.session?.user.id
      if (!clientId) throw new Error('Sessão expirada')

      const bookingRow = unwrap(
        await supabase
          .from('bookings')
          .insert({
            space_id: input.spaceId,
            client_id: clientId,
            event_type: input.eventType,
            date: input.date,
            end_date: input.endDate ?? null,
            period: input.period,
            starts_previous_evening: input.startsPreviousEvening ?? false,
            guests_count: input.guestsCount,
            status: input.requiresPayment ? 'PENDING' : 'CONFIRMED',
            // Seleção do cliente; o trigger valida os preços contra space_addons.
            addons: input.addons ?? [],
            breakdown,
            total_price: breakdown.total,
          })
          .select('*')
          .single(),
      )
      const booking = toBooking(bookingRow as BookingRow)

      const { count } = await supabase.from('contracts').select('*', { count: 'exact', head: true })
      const seq = String((count ?? 0) + 1).padStart(4, '0')
      const tpl = await templateForHost(mappedSpace.hostId)
      const contractRow = unwrap(
        await supabase
          .from('contracts')
          .insert({
            booking_id: booking.id,
            contract_number: `ESP-${new Date().getFullYear()}-${seq}`,
            status: 'PENDING_SIGNATURE',
            cancellation_policy: tpl?.cancellationPolicy ?? 'MODERATE',
            signed_by_host_at: new Date().toISOString(),
          })
          .select('id')
          .single(),
      )
      return { ...booking, contractId: (contractRow as { id: string }).id }
    },
    async createManual(input: CreateManualBookingInput) {
      const { data: session } = await supabase.auth.getSession()
      const hostId = session.session?.user.id
      if (!hostId) throw new Error('Sessão expirada')
      await assertNoConflict(input)
      const total = input.totalPrice
      const bookingRow = unwrap(
        await supabase
          .from('bookings')
          .insert({
            space_id: input.spaceId,
            client_id: hostId, // sem cliente da plataforma: placeholder = anfitrião
            client_name: input.clientName,
            client_cpf: input.clientCpf ?? null,
            client_phone: input.clientPhone ?? null,
            client_email: input.clientEmail ?? null,
            payment_method: input.paymentMethod ?? null,
            is_paid: input.isPaid ?? false,
            event_type: input.eventType,
            date: input.date,
            end_date: input.endDate ?? null,
            period: input.period,
            starts_previous_evening: input.startsPreviousEvening ?? false,
            guests_count: input.guestsCount,
            status: 'CONFIRMED',
            is_manual: true,
            manual_payment_type: 'MANUAL',
            payment_link_token: null,
            total_price: total,
            breakdown: {
              base: total,
              weekendAdjustment: 0,
              cleaningFee: 0,
              addonsTotal: 0,
              serviceFee: 0,
              total,
            },
          })
          .select('*')
          .single(),
      )
      return toBooking(bookingRow as BookingRow)
    },
    async upcomingForHost(hostId) {
      const ids = await hostSpaceIds(hostId)
      if (!ids.length) return []
      const rows = unwrap(
        await supabase
          .from('bookings')
          .select('*')
          .in('space_id', ids)
          .neq('status', 'CANCELLED')
          .order('date', { ascending: true }),
      )
      return attachContractIds((rows as BookingRow[]).map(toBooking))
    },
    async byHost(hostId) {
      const ids = await hostSpaceIds(hostId)
      if (!ids.length) return []
      const rows = unwrap(
        await supabase
          .from('bookings')
          .select('*')
          .in('space_id', ids)
          .order('date', { ascending: true }),
      )
      return attachContractIds((rows as BookingRow[]).map(toBooking))
    },
    async manualForHost(hostId) {
      const ids = await hostSpaceIds(hostId)
      if (!ids.length) return []
      const rows = unwrap(
        await supabase
          .from('bookings')
          .select('*')
          .in('space_id', ids)
          .eq('is_manual', true)
          .neq('status', 'CANCELLED')
          .order('date', { ascending: false }),
      )
      return (rows as BookingRow[]).map(toBooking)
    },
    async generatePaymentLink(bookingId) {
      // RPC security definer: valida dono+manual+não pago, gera/reusa o token,
      // cria o contrato digital e a transação PENDING ("a receber").
      const { data, error } = await supabase
        .rpc('generate_payment_link', { p_booking_id: bookingId })
        .maybeSingle()
      if (error) throw new Error(error.message)
      const row = data as { token: string; contract_id: string | null } | null
      if (!row?.token) throw new Error('Não foi possível gerar o link de pagamento.')
      return {
        token: row.token,
        url: `${window.location.origin}/pagar/${row.token}`,
        contractId: row.contract_id ?? null,
      }
    },
    async cancelPaymentLink(bookingId) {
      const { data: ok, error } = await supabase.rpc('cancel_payment_link', {
        p_booking_id: bookingId,
      })
      if (error) throw new Error(error.message)
      if (!ok) throw new Error('Não foi possível cancelar o link (o aluguel já foi pago?).')
      const updated = await this.getById(bookingId)
      if (!updated) throw new Error('Reserva não encontrada.')
      return updated
    },
    async confirmManualPayment(bookingId) {
      const { data: ok, error } = await supabase.rpc('confirm_manual_payment', {
        p_booking_id: bookingId,
      })
      if (error) throw new Error(error.message)
      if (!ok) throw new Error('Não foi possível confirmar o recebimento.')
      const updated = await this.getById(bookingId)
      if (!updated) throw new Error('Reserva não encontrada.')
      return updated
    },
    async getByPaymentToken(token) {
      // Página pública /pagar/:token — a tabela bookings está sob RLS; lemos via
      // RPC security definer que devolve só os campos da tela (sem PII de contato).
      const { data, error } = await supabase
        .rpc('get_booking_by_payment_token', { p_token: token })
        .maybeSingle()
      if (error) throw new Error(error.message)
      return data ? toBooking(data as BookingRow) : null
    },
    async getPaymentLinkContract(token) {
      const { data, error } = await supabase
        .rpc('get_payment_link_contract', { p_token: token })
        .maybeSingle()
      if (error) throw new Error(error.message)
      const row = data as { contract: ContractRow | null; template: ContractTemplateRow | null } | null
      return {
        contract: row?.contract ? toContract(row.contract) : null,
        template: row?.template ? toContractTemplate(row.template) : null,
      }
    },
    async payByLink(token, method) {
      if (isMercadoPagoConfigured()) {
        // Mercado Pago real: a Edge Function cria o checkout; o pagamento só é
        // confirmado pelo webhook (nunca aqui no cliente).
        const redirectUrl = await createPayLinkCheckout(token, method)
        const booking = await this.getByPaymentToken(token)
        if (!booking) throw new Error('Reserva não encontrada.')
        return { booking, redirectUrl }
      }
      // Fallback sem gateway: registra a intenção (método + "processando");
      // o anfitrião confirma o recebimento no painel.
      const { data: ok, error } = await supabase.rpc('start_payment_by_token', {
        p_token: token,
        p_method: method,
      })
      if (error) throw new Error(error.message)
      if (!ok) throw new Error('Link de pagamento inválido.')
      const booking = await this.getByPaymentToken(token)
      if (!booking) throw new Error('Reserva não encontrada.')
      return { booking }
    },
  },

  reviews: {
    async bySpace(spaceId) {
      const rows = unwrap(
        await supabase.from('reviews').select('*').eq('space_id', spaceId).order('created_at', { ascending: false }),
      )
      return (rows as ReviewRow[]).map(toReview)
    },
  },

  messages: {
    async conversations(userId) {
      const rows = unwrap(
        await supabase
          .from('conversations')
          .select('*')
          .contains('participant_ids', [userId])
          .order('last_message_at', { ascending: false }),
      )
      const list = (rows as ConversationRow[]).map(toConversation)
      if (!list.length) return list
      // Conta não lidas por conversa (mensagens recebidas sem read_at).
      const unreadRows = unwrap(
        await supabase
          .from('messages')
          .select('conversation_id')
          .in('conversation_id', list.map((c) => c.id))
          .neq('sender_id', userId)
          .is('read_at', null),
      )
      const counts = new Map<string, number>()
      for (const r of unreadRows as { conversation_id: string }[]) {
        counts.set(r.conversation_id, (counts.get(r.conversation_id) ?? 0) + 1)
      }
      return list.map((c) => ({ ...c, unreadCount: counts.get(c.id) ?? 0 }))
    },
    async getOrCreate(userId, otherUserId, spaceId = null) {
      let query = supabase
        .from('conversations')
        .select('*')
        .contains('participant_ids', [userId, otherUserId])
      if (spaceId) query = query.eq('space_id', spaceId)
      const { data: found, error } = await query.order('last_message_at', { ascending: false }).limit(1).maybeSingle()
      if (error) throw new Error(error.message)
      if (found) return toConversation(found as ConversationRow)
      const inserted = unwrap(
        await supabase
          .from('conversations')
          .insert({
            participant_ids: [userId, otherUserId],
            space_id: spaceId ?? null,
            last_message_at: new Date().toISOString(),
            last_message_preview: '',
          })
          .select('*')
          .single(),
      )
      return toConversation(inserted as ConversationRow)
    },
    async markRead(conversationId, userId) {
      void userId // o servidor usa auth.uid(), só as mensagens recebidas são marcadas
      const { error } = await supabase.rpc('mark_conversation_read', {
        p_conversation_id: conversationId,
      })
      if (error) throw new Error(error.message)
    },
    async unreadTotal(userId) {
      const convRows = unwrap(
        await supabase.from('conversations').select('id').contains('participant_ids', [userId]),
      )
      const ids = (convRows as { id: string }[]).map((r) => r.id)
      if (!ids.length) return 0
      const { count, error } = await supabase
        .from('messages')
        .select('id', { count: 'exact', head: true })
        .in('conversation_id', ids)
        .neq('sender_id', userId)
        .is('read_at', null)
      if (error) throw new Error(error.message)
      return count ?? 0
    },
    async messages(conversationId) {
      const rows = unwrap(
        await supabase
          .from('messages')
          .select('*')
          .eq('conversation_id', conversationId)
          .order('created_at', { ascending: true }),
      )
      return (rows as MessageRow[]).map(toMessage)
    },
    async send(conversationId, senderId, content) {
      const row = unwrap(
        await supabase
          .from('messages')
          .insert({ conversation_id: conversationId, sender_id: senderId, content })
          .select('*')
          .single(),
      )
      await supabase
        .from('conversations')
        .update({ last_message_at: new Date().toISOString(), last_message_preview: content })
        .eq('id', conversationId)
      return toMessage(row as MessageRow)
    },
    subscribe(conversationId, onMessage) {
      const channel = supabase
        .channel(`messages:${conversationId}`)
        .on(
          'postgres_changes',
          { event: 'INSERT', schema: 'public', table: 'messages', filter: `conversation_id=eq.${conversationId}` },
          (payload) => onMessage(toMessage(payload.new as MessageRow)),
        )
        .subscribe()
      return () => {
        void supabase.removeChannel(channel)
      }
    },
  },

  favorites: {
    async ids(userId) {
      const rows = unwrap(
        await supabase.from('favorites').select('space_id').eq('user_id', userId),
      )
      return (rows as { space_id: string }[]).map((r) => r.space_id)
    },
    async list(userId) {
      const ids = await this.ids(userId)
      if (!ids.length) return []
      const rows = unwrap(await supabase.from('spaces').select(SPACE_SELECT).in('id', ids))
      return (rows as SpaceRow[]).map(toSpace)
    },
    async toggle(userId, spaceId) {
      const { data, error } = await supabase
        .from('favorites')
        .select('space_id')
        .eq('user_id', userId)
        .eq('space_id', spaceId)
        .maybeSingle()
      if (error) throw new Error(error.message)
      if (data) {
        unwrap(
          await supabase.from('favorites').delete().eq('user_id', userId).eq('space_id', spaceId),
        )
        return false
      }
      unwrap(await supabase.from('favorites').insert({ user_id: userId, space_id: spaceId }))
      return true
    },
  },

  contracts: {
    async getById(id) {
      const { data, error } = await supabase.from('contracts').select('*').eq('id', id).maybeSingle()
      if (error) throw new Error(error.message)
      return data ? toContract(data as ContractRow) : null
    },
    async byHost(hostId) {
      const ids = await hostSpaceIds(hostId)
      if (!ids.length) return []
      const bookingRows = unwrap(await supabase.from('bookings').select('id').in('space_id', ids))
      const bookingIds = (bookingRows as { id: string }[]).map((b) => b.id)
      if (!bookingIds.length) return []
      const rows = unwrap(
        await supabase.from('contracts').select('*').in('booking_id', bookingIds).order('created_at', { ascending: false }),
      )
      return (rows as ContractRow[]).map(toContract)
    },
    async sign(id, role) {
      const current = unwrap(await supabase.from('contracts').select('*').eq('id', id).single())
      const c = toContract(current as ContractRow)
      const now = new Date().toISOString()
      const patch: Record<string, unknown> = { signature_hash: Math.random().toString(16).slice(2, 14) }
      if (role === 'CLIENT') patch.signed_by_client_at = now
      else patch.signed_by_host_at = now
      const clientSigned = role === 'CLIENT' ? now : c.signedByClientAt
      const hostSigned = role === 'HOST' ? now : c.signedByHostAt
      if (clientSigned && hostSigned) patch.status = 'SIGNED'
      const updated = unwrap(
        await supabase.from('contracts').update(patch).eq('id', id).select('*').single(),
      )
      return toContract(updated as ContractRow)
    },
    async getTemplate(hostId) {
      // Padrão do anfitrião primeiro (is_default), com fallback pelo mais antigo.
      const { data } = await supabase
        .from('contract_templates')
        .select('*')
        .eq('host_id', hostId)
        .order('is_default', { ascending: false })
        .order('created_at', { ascending: true })
        .limit(1)
        .maybeSingle()
      return data ? toContractTemplate(data as ContractTemplateRow) : null
    },
    async setDefaultTemplate(hostId, templateId) {
      // Zera o padrão anterior e marca o escolhido (host só altera os próprios — RLS).
      unwrap(await supabase.from('contract_templates').update({ is_default: false }).eq('host_id', hostId))
      unwrap(
        await supabase
          .from('contract_templates')
          .update({ is_default: true })
          .eq('id', templateId)
          .eq('host_id', hostId),
      )
    },
    async listTemplates(hostId) {
      const rows = unwrap(
        await supabase
          .from('contract_templates')
          .select('*')
          .eq('host_id', hostId)
          .order('created_at', { ascending: true }),
      )
      return (rows as ContractTemplateRow[]).map(toContractTemplate)
    },
    async getTemplateById(id) {
      const { data } = await supabase.from('contract_templates').select('*').eq('id', id).maybeSingle()
      return data ? toContractTemplate(data as ContractTemplateRow) : null
    },
    async saveTemplate(template: ContractTemplate) {
      const row = {
        id: template.id,
        host_id: template.hostId,
        name: template.name,
        cancellation_policy: template.cancellationPolicy,
        deposit_amount: template.depositAmount,
        deposit_release_days: template.depositReleaseDays,
        check_in_time: template.checkInTime,
        check_out_time: template.checkOutTime,
        tolerance_minutes: template.toleranceMinutes,
        damage_clause: template.damageClause,
        additional_clauses: template.additionalClauses,
        body_markdown: template.bodyMarkdown ?? null,
      }
      const saved = unwrap(
        await supabase.from('contract_templates').upsert(row).select('*').single(),
      )
      return toContractTemplate(saved as ContractTemplateRow)
    },
    async importTemplate(hostId, fileName) {
      const name = fileName.replace(/\.(pdf|docx?|txt)$/i, '') || 'Contrato importado'
      const row = {
        host_id: hostId,
        name,
        cancellation_policy: 'MODERATE',
        deposit_amount: 0,
        deposit_release_days: 2,
        check_in_time: '14:00',
        check_out_time: '02:00',
        tolerance_minutes: 30,
        damage_clause: '',
        additional_clauses: '',
        body_markdown: `Modelo importado de "${fileName}". Edite o conteúdo abaixo.`,
      }
      const saved = unwrap(
        await supabase.from('contract_templates').insert(row).select('*').single(),
      )
      return toContractTemplate(saved as ContractTemplateRow)
    },
  },

  host: {
    async profile(hostId) {
      // Perfil próprio: tabela completa (policy host_select_own) — o Settings
      // precisa de bank_info/telefones/prefs, que a view pública não expõe.
      const { data: session } = await supabase.auth.getSession()
      if (session.session?.user.id === hostId) {
        const { data, error } = await supabase
          .from('host_profiles')
          .select('*')
          .eq('user_id', hostId)
          .maybeSingle()
        if (error) throw new Error(error.message)
        return data ? toHostProfile(data as HostProfileRow) : null
      }
      // Terceiros: view segura (bio/estatísticas, sem cpf_cnpj/bank_info/mp_email).
      const { data } = await supabase
        .from('public_host_profiles')
        .select('*')
        .eq('user_id', hostId)
        .maybeSingle()
      return data ? toHostProfile(data as HostProfileRow) : null
    },
    async updateProfile(hostId, patch) {
      const dbPatch: Record<string, unknown> = {}
      if (patch.bio !== undefined) dbPatch.bio = patch.bio
      if (patch.cpfCnpj !== undefined) dbPatch.cpf_cnpj = patch.cpfCnpj
      if (patch.phone !== undefined) dbPatch.phone = patch.phone
      if (patch.whatsapp !== undefined) dbPatch.whatsapp = patch.whatsapp
      if (patch.personType !== undefined) dbPatch.person_type = patch.personType
      if (patch.companyName !== undefined) dbPatch.company_name = patch.companyName
      if (patch.notificationPrefs !== undefined) dbPatch.notification_prefs = patch.notificationPrefs
      if (patch.bookingPrefs !== undefined) dbPatch.booking_prefs = patch.bookingPrefs
      if (patch.emailVerified !== undefined) dbPatch.email_verified = patch.emailVerified
      if (patch.phoneVerified !== undefined) dbPatch.phone_verified = patch.phoneVerified
      // Upsert: cria o perfil na primeira gravação (ex.: fim do onboarding). As
      // colunas ausentes assumem os defaults NOT NULL do schema (host_profiles).
      const updated = unwrap(
        await supabase
          .from('host_profiles')
          .upsert({ user_id: hostId, ...dbPatch }, { onConflict: 'user_id' })
          .select('*')
          .single(),
      )
      return toHostProfile(updated as HostProfileRow)
    },
    async metrics(hostId): Promise<HostMetrics> {
      const ids = await hostSpaceIds(hostId)
      const spaceRows = unwrap(await supabase.from('spaces').select('rating').eq('host_id', hostId))
      const ratings = (spaceRows as { rating: number }[]).map((s) => Number(s.rating))
      const avg = ratings.length ? ratings.reduce((a, b) => a + b, 0) / ratings.length : 0

      const txRows = unwrap(await supabase.from('transactions').select('*').eq('host_id', hostId))
      const txs = (txRows as TransactionRow[]).map(toTransaction)
      const available = txs.filter((t) => t.type === 'PAYMENT' && t.status === 'COMPLETED').reduce((s, t) => s + t.netAmount, 0)
      const pending = txs.filter((t) => t.type === 'PAYMENT' && t.status === 'PENDING').reduce((s, t) => s + t.netAmount, 0)

      let totalBookings = 0
      let pendingBookings = 0
      let cancelledBookings = 0
      let monthBookings = 0
      if (ids.length) {
        // Total conta só reservas efetivas (ativas/pagas). Pendentes e canceladas à parte.
        const [{ count: activeCount }, { count: pendingCount }, { count: cancelledCount }] = await Promise.all([
          supabase.from('bookings').select('*', { count: 'exact', head: true }).in('space_id', ids).in('status', ['CONFIRMED', 'COMPLETED']),
          supabase.from('bookings').select('*', { count: 'exact', head: true }).in('space_id', ids).eq('status', 'PENDING'),
          supabase.from('bookings').select('*', { count: 'exact', head: true }).in('space_id', ids).eq('status', 'CANCELLED'),
        ])
        totalBookings = activeCount ?? 0
        pendingBookings = pendingCount ?? 0
        cancelledBookings = cancelledCount ?? 0

        // Reservas no mês corrente (por data do evento).
        const now = new Date()
        const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10)
        const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 1).toISOString().slice(0, 10)
        const { count: mCount } = await supabase
          .from('bookings')
          .select('*', { count: 'exact', head: true })
          .in('space_id', ids)
          .gte('date', monthStart)
          .lt('date', monthEnd)
        monthBookings = mCount ?? 0
      }

      // Receita por mês (últimos 6), LÍQUIDA de reembolsos concluídos: pagamentos concluídos
      // + reembolsos já estornados (netAmount negativo). Estorno pendente não abate.
      const byMonth = new Map<string, number>()
      txs
        .filter((t) => t.status === 'COMPLETED' && (t.type === 'PAYMENT' || t.type === 'REFUND'))
        .forEach((t) => {
          const key = t.createdAt.slice(0, 7)
          byMonth.set(key, (byMonth.get(key) ?? 0) + t.netAmount)
        })
      const revenueByMonth = Array.from(byMonth.entries())
        .sort()
        .slice(-6)
        .map(([month, revenue]) => ({ month, revenue }))

      // Receita do MÊS corrente (líquida, já sem taxa do MP e comissão).
      const monthRevenue = byMonth.get(new Date().toISOString().slice(0, 7)) ?? 0

      return {
        totalBookings,
        pendingBookings,
        cancelledBookings,
        monthRevenue,
        monthBookings,
        averageRating: Math.round(avg * 10) / 10,
        revenueByMonth: revenueByMonth.length ? revenueByMonth : [{ month: '—', revenue: 0 }],
        availableBalance: available,
        pendingBalance: pending,
      }
    },
    async transactions(hostId) {
      const rows = unwrap(
        await supabase.from('transactions').select('*').eq('host_id', hostId).order('created_at', { ascending: false }),
      )
      return (rows as TransactionRow[]).map(toTransaction)
    },
    async disconnectMercadoPago() {
      const { error } = await supabase.rpc('disconnect_mercadopago')
      if (error) throw new Error(error.message)
    },
    async welcomeStatus(hostId) {
      const { data, error } = await supabase.rpc('host_welcome_status', { p_host: hostId }).single()
      if (error) throw new Error(error.message)
      const r = data as { quota: number; used: number; remaining: number; valid_until: string | null }
      return { quota: r.quota, used: r.used, remaining: r.remaining, validUntil: r.valid_until }
    },
  },

  settings: {
    async getSiteContact() {
      const { data } = await supabase.from('site_settings').select('*').eq('id', 1).maybeSingle()
      const row = data as SiteSettingsRow | null
      return {
        email: row?.contact_email ?? '',
        phone: row?.contact_phone ?? '',
        whatsapp: row?.contact_whatsapp ?? '',
      }
    },
    async saveSiteContact(contact) {
      const saved = unwrap(
        await supabase
          .from('site_settings')
          .upsert({
            id: 1,
            contact_email: contact.email,
            contact_phone: contact.phone,
            contact_whatsapp: contact.whatsapp,
          })
          .select('*')
          .single(),
      )
      const row = saved as SiteSettingsRow
      return { email: row.contact_email, phone: row.contact_phone, whatsapp: row.contact_whatsapp }
    },
    async getSocialLinks() {
      const { data } = await supabase.from('site_settings').select('social_links').eq('id', 1).maybeSingle()
      const row = data as Pick<SiteSettingsRow, 'social_links'> | null
      return normalizeSocialLinks(row?.social_links)
    },
    async saveSocialLinks(links) {
      const saved = unwrap(
        await supabase
          .from('site_settings')
          .upsert({ id: 1, social_links: links })
          .select('social_links')
          .single(),
      )
      const row = saved as Pick<SiteSettingsRow, 'social_links'>
      return normalizeSocialLinks(row.social_links)
    },
    async getFeatureFlags() {
      const { data } = await supabase
        .from('site_settings')
        .select('google_login_enabled, apple_login_enabled, developed_by')
        .eq('id', 1)
        .maybeSingle()
      const row = data as Pick<
        SiteSettingsRow,
        'google_login_enabled' | 'apple_login_enabled' | 'developed_by'
      > | null
      return {
        googleLoginEnabled: row?.google_login_enabled ?? true,
        appleLoginEnabled: row?.apple_login_enabled ?? false,
        developedBy: row?.developed_by ?? '',
      }
    },
    async saveFeatureFlags(flags) {
      const saved = unwrap(
        await supabase
          .from('site_settings')
          .upsert({
            id: 1,
            google_login_enabled: flags.googleLoginEnabled,
            apple_login_enabled: flags.appleLoginEnabled,
            developed_by: flags.developedBy,
          })
          .select('google_login_enabled, apple_login_enabled, developed_by')
          .single(),
      )
      const row = saved as Pick<
        SiteSettingsRow,
        'google_login_enabled' | 'apple_login_enabled' | 'developed_by'
      >
      return {
        googleLoginEnabled: row.google_login_enabled ?? true,
        appleLoginEnabled: row.apple_login_enabled ?? false,
        developedBy: row.developed_by ?? '',
      }
    },
    async getPlatformSettings() {
      const { data } = await supabase
        .from('site_settings')
        .select('service_fee_rate, welcome_free_bookings, welcome_months')
        .eq('id', 1)
        .maybeSingle()
      const row = data as Pick<SiteSettingsRow, 'service_fee_rate' | 'welcome_free_bookings' | 'welcome_months'> | null
      // Sem configuração, cai no padrão do produto (12%) — nunca em 5%, que era
      // um resquício e fazia a exibição divergir do que o banco cobra.
      return {
        serviceFeeRate: row?.service_fee_rate ?? PLATFORM_FEE_RATE,
        welcomeFreeBookings: row?.welcome_free_bookings ?? 5,
        welcomeMonths: row?.welcome_months ?? 0,
      }
    },
    async savePlatformSettings(settings) {
      const saved = unwrap(
        await supabase
          .from('site_settings')
          .upsert({
            id: 1,
            service_fee_rate: settings.serviceFeeRate,
            welcome_free_bookings: settings.welcomeFreeBookings,
            welcome_months: settings.welcomeMonths,
          })
          .select('service_fee_rate, welcome_free_bookings, welcome_months')
          .single(),
      )
      const row = saved as Pick<SiteSettingsRow, 'service_fee_rate' | 'welcome_free_bookings' | 'welcome_months'>
      return {
        serviceFeeRate: row.service_fee_rate ?? settings.serviceFeeRate,
        welcomeFreeBookings: row.welcome_free_bookings ?? settings.welcomeFreeBookings,
        welcomeMonths: row.welcome_months ?? settings.welcomeMonths,
      }
    },
    async getEmailSettings() {
      // RPC security definer: exige admin e NUNCA devolve a senha (só has_password).
      const { data, error } = await supabase.rpc('get_email_settings').maybeSingle()
      if (error) throw new Error(error.message)
      const row = data as {
        enabled: boolean
        smtp_host: string
        smtp_port: number
        smtp_user: string
        from_name: string
        from_email: string
        has_password: boolean
      } | null
      return {
        enabled: row?.enabled ?? false,
        smtpHost: row?.smtp_host ?? 'smtp.gmail.com',
        smtpPort: row?.smtp_port ?? 587,
        smtpUser: row?.smtp_user ?? '',
        fromName: row?.from_name ?? 'GFespaço',
        fromEmail: row?.from_email ?? '',
        hasPassword: row?.has_password ?? false,
      }
    },
    async saveEmailSettings(input) {
      const { error } = await supabase.rpc('save_email_settings', {
        p_enabled: input.enabled,
        p_smtp_host: input.smtpHost,
        p_smtp_port: input.smtpPort,
        p_smtp_user: input.smtpUser,
        p_from_name: input.fromName,
        p_from_email: input.fromEmail,
        p_pass: input.password && input.password.trim() !== '' ? input.password : null,
      })
      if (error) throw new Error(error.message)
      return this.getEmailSettings()
    },
    async sendTestEmail() {
      const { data, error } = await supabase.functions.invoke('send-test-email', { body: {} })
      if (error) throw new Error(error.message)
      const res = data as { ok?: boolean; to?: string; error?: string } | null
      if (!res?.ok) throw new Error(res?.error ?? 'Falha ao enviar o e-mail de teste')
      return { to: res.to ?? '' }
    },
  },

  admin: {
    async hosts() {
      const { data, error } = await supabase.rpc('admin_list_hosts')
      if (error) throw new Error(error.message)
      const rows = (data ?? []) as {
        user_id: string
        name: string
        email: string
        mp_collector_id: string | null
        mp_connected_at: string | null
        space_count: number
        member_since: string | null
      }[]
      return rows.map((r) => ({
        userId: r.user_id,
        name: r.name,
        email: r.email,
        mpConnected: !!r.mp_collector_id,
        mpCollectorId: r.mp_collector_id,
        mpConnectedAt: r.mp_connected_at,
        spaceCount: Number(r.space_count ?? 0),
        memberSince: r.member_since,
      }))
    },
  },
}
