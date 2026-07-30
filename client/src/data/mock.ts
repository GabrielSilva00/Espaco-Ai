import type {
  Booking,
  BlockedDate,
  Contract,
  ContractTemplate,
  Conversation,
  HostProfile,
  Message,
  Review,
  SiteContact,
  SocialLinks,
  Space,
  Transaction,
  User,
} from '@/types'
import { computePriceBreakdown } from '@/utils/pricing'

/** Monta URL do Unsplash; o componente <Img> tem fallback em caso de erro. */
const u = (id: string, w = 1200) =>
  `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${w}&q=80`

// ----------------------------------------------------------------------------
// Usuários
// ----------------------------------------------------------------------------

export const users: User[] = [
  {
    id: 'user-1',
    name: 'Maria Silva',
    email: 'maria.silva@email.com',
    cpf: '123.456.789-00',
    phone: '(11) 99999-0000',
    avatar: u('1494790108377-be9c29b29330', 200),
    city: 'São Paulo',
    state: 'SP',
    role: 'CLIENT',
    isVerified: true,
    emailVerified: true,
    createdAt: '2024-03-12T10:00:00Z',
  },
  {
    id: 'user-2',
    name: 'Ana Santos',
    email: 'ana.santos@email.com',
    cpf: '987.654.321-00',
    phone: '(11) 98888-1111',
    avatar: u('1438761681033-6461ffad8d80', 200),
    city: 'Barueri',
    state: 'SP',
    role: 'CLIENT',
    isVerified: true,
    emailVerified: true,
    createdAt: '2024-06-20T10:00:00Z',
  },
  {
    id: 'user-3',
    name: 'Roberto Lima',
    email: 'roberto.lima@email.com',
    cpf: '456.789.123-00',
    phone: '(11) 97777-2222',
    avatar: u('1500648767791-00dcc994a43e', 200),
    city: 'Barueri',
    state: 'SP',
    role: 'BOTH',
    isVerified: true,
    emailVerified: true,
    createdAt: '2022-01-15T10:00:00Z',
  },
  {
    id: 'user-dev',
    name: 'Desenvolvedor',
    email: 'dev@gfespaco.com.br',
    cpf: '000.000.000-00',
    phone: '(11) 90000-0000',
    avatar: null,
    city: 'São Paulo',
    state: 'SP',
    role: 'ADMIN',
    isVerified: true,
    emailVerified: true,
    createdAt: '2022-01-01T10:00:00Z',
  },
]

export const hostProfiles: HostProfile[] = [
  {
    id: 'host-1',
    userId: 'user-3',
    cpfCnpj: '12.345.678/0001-90',
    bankInfo: { bank: 'Banco do Brasil', agency: '1234-5', account: '67890-1', personType: 'PJ' },
    bio: 'Especialista em espaços para eventos há mais de 8 anos. Cuido pessoalmente de cada detalhe para que o seu momento seja inesquecível.',
    responseRate: 98,
    responseTime: 'em até 1 hora',
    isSuperHost: true,
    memberSince: 'Janeiro de 2022',
    eventCount: 89,
    contractTemplateId: 'ctpl-1',
    emailVerified: true,
    phoneVerified: true,
  },
]

export const CURRENT_USER_ID = 'user-1'
export const HOST_USER_ID = 'user-3'

// ----------------------------------------------------------------------------
// Configurações globais do site (contato) — editáveis pelo admin/desenvolvedor
// ----------------------------------------------------------------------------

export const siteContact: SiteContact = {
  email: 'contato@gfespaco.com.br',
  phone: '(11) 4000-0000',
  whatsapp: '(11) 90000-0000',
}

// Redes sociais do rodapé — editáveis pelo desenvolvedor/admin.
// As três primeiras já vêm habilitadas; as demais ficam ocultas até serem configuradas.
export const socialLinks: SocialLinks = {
  instagram: { enabled: true, url: 'https://instagram.com/gfespaco' },
  facebook: { enabled: true, url: 'https://facebook.com/gfespaco' },
  linkedin: { enabled: true, url: 'https://linkedin.com/company/gfespaco' },
  youtube: { enabled: false, url: '' },
  twitter: { enabled: false, url: '' },
  tiktok: { enabled: false, url: '' },
  whatsapp: { enabled: false, url: '' },
}

// ----------------------------------------------------------------------------
// Espaços
// ----------------------------------------------------------------------------

const photos = (ids: string[]) =>
  ids.map((id, i) => ({ id: `${id}-${i}`, url: u(id), order: i, isCover: i === 0 }))

const fullPricing = (morning: number, afternoon: number, evening: number, fullDay: number) => [
  { period: 'MORNING' as const, price: morning, weekendMultiplier: 1.2, checkIn: '08:00', checkOut: '12:00' },
  { period: 'AFTERNOON' as const, price: afternoon, weekendMultiplier: 1.2, checkIn: '12:00', checkOut: '18:00' },
  { period: 'EVENING' as const, price: evening, weekendMultiplier: 1.2, checkIn: '18:00', checkOut: '02:00' },
  { period: 'FULL_DAY' as const, price: fullDay, weekendMultiplier: 1.2, checkIn: '08:00', checkOut: '02:00' },
]

const commonRules = (extra: { description: string; isAllowed: boolean }[] = []) => [
  { id: 'r1', description: 'Som permitido até 02h', isAllowed: true },
  { id: 'r2', description: 'Permitido buffet externo', isAllowed: true },
  { id: 'r3', description: 'Animais de estimação', isAllowed: false },
  { id: 'r4', description: 'Fumar em áreas internas', isAllowed: false },
  ...extra.map((e, i) => ({ id: `rx${i}`, ...e })),
]

export const spaces: Space[] = [
  {
    id: 'sp-1',
    hostId: 'user-3',
    name: 'Villa Jardim Imperial',
    description:
      'Um salão de festas sofisticado em meio a jardins arborizados em Alphaville. Pé-direito alto, iluminação cênica e amplo espaço gourmet. Ideal para casamentos e grandes celebrações com estrutura completa.',
    address: 'Alameda das Flores, 1200',
    city: 'Barueri',
    state: 'SP',
    lat: -23.4951,
    lng: -46.8492,
    capacityStanding: 300,
    capacitySeated: 220,
    parkingSpots: 80,
    cleaningFee: 350,
    depositAmount: 500,
    status: 'ACTIVE',
    rating: 4.9,
    reviewCount: 64,
    photos: photos(['1519225421980-715cb0215aed', '1464366400600-7168b8af9bc3', '1511795409834-ef04bbd61622', '1505236858219-8359eb29e329', '1530103862676-de8c9debad1d']),
    pricing: fullPricing(3200, 4500, 6800, 12000),
    rules: commonRules(),
    infra: ['POOL', 'BBQ', 'KITCHEN', 'STAGE', 'PARKING', 'WIFI', 'ACCESSIBILITY', 'AIR_CONDITIONING'],
    eventTypes: ['WEDDING', 'CORPORATE', 'GRADUATION', 'BIRTHDAY', 'SHOW'],
    addons: [
      { id: 'a1', name: 'Equipe de limpeza pós-evento', pricingType: 'FLAT', price: 600, isMandatory: false, stock: null },
      { id: 'a2', name: 'DJ e som profissional', pricingType: 'FLAT', price: 1800, isMandatory: false, stock: null },
      { id: 'a3', name: 'Segurança (por profissional)', pricingType: 'PER_UNIT', price: 350, isMandatory: false, stock: 6 },
    ],
    allowsMultiDay: true,
    bookingCount: 89,
    viewCount: 3200,
    createdAt: '2022-02-01T10:00:00Z',
  },
  {
    id: 'sp-2',
    hostId: 'user-3',
    name: 'Chácara Recanto Verde',
    description:
      'Chácara aconchegante cercada por natureza em Cotia. Piscina, churrasqueira completa e amplo gramado. Perfeita para confraternizações, aniversários e eventos ao ar livre com clima de interior.',
    address: 'Estrada do Capuava, 4500',
    city: 'Cotia',
    state: 'SP',
    lat: -23.6039,
    lng: -46.9189,
    capacityStanding: 150,
    capacitySeated: 100,
    parkingSpots: 40,
    cleaningFee: 250,
    depositAmount: 400,
    status: 'ACTIVE',
    rating: 4.8,
    reviewCount: 41,
    photos: photos(['1600585154340-be6161a56a0c', '1540541338287-41700207dee6', '1571003123894-1f0594d2b5d9', '1505691938895-1758d7feb511', '1600566753086-00f18fb6b3ea']),
    pricing: fullPricing(1800, 2400, 3200, 5500),
    rules: commonRules([{ description: 'Pernoite mediante acordo', isAllowed: true }]),
    infra: ['POOL', 'BBQ', 'KITCHEN', 'PARKING', 'WIFI'],
    customInfra: ['Espaço kids', 'Campo de futebol'],
    eventTypes: ['BIRTHDAY', 'PARTY', 'WEDDING'],
    addons: [
      { id: 'a1', name: 'Churrasqueiro', pricingType: 'FLAT', price: 450, isMandatory: false, stock: null },
      { id: 'a2', name: 'Aluguel de mesas e cadeiras', pricingType: 'PER_GUEST', price: 12, isMandatory: false, stock: null },
    ],
    allowsMultiDay: true,
    bookingCount: 12,
    viewCount: 480,
    createdAt: '2022-05-10T10:00:00Z',
  },
  {
    id: 'sp-3',
    hostId: 'user-3',
    name: 'Fazenda Santa Helena',
    description:
      'Fazenda histórica em Itu com capela, lago e estrutura para grandes casamentos no campo. Cenário rústico-chique inesquecível, com amplo estacionamento e suíte para os noivos.',
    address: 'Rodovia Itu-Salto, km 12',
    city: 'Itu',
    state: 'SP',
    lat: -23.2641,
    lng: -47.2992,
    capacityStanding: 400,
    capacitySeated: 300,
    parkingSpots: 120,
    cleaningFee: 500,
    depositAmount: 800,
    status: 'ACTIVE',
    rating: 5.0,
    reviewCount: 28,
    photos: photos(['1464983953574-0892a716854b', '1469371670807-013ccf25f16a', '1519167758481-83f550bb49b3', '1522413452208-996ff3f3e740', '1507504031003-b417219a0fde']),
    pricing: fullPricing(4000, 5500, 8500, 15000),
    rules: commonRules([{ description: 'Cerimônia na capela', isAllowed: true }]),
    infra: ['KITCHEN', 'STAGE', 'PARKING', 'WIFI', 'ACCESSIBILITY', 'GENERATOR'],
    eventTypes: ['WEDDING', 'CORPORATE', 'GRADUATION'],
    addons: [
      { id: 'a1', name: 'Decoração floral do campo', pricingType: 'FLAT', price: 3500, isMandatory: false, stock: null },
      { id: 'a2', name: 'Transfer de convidados (van)', pricingType: 'PER_UNIT', price: 800, isMandatory: false, stock: 4 },
    ],
    bookingCount: 45,
    viewCount: 1850,
    createdAt: '2022-08-22T10:00:00Z',
  },
  {
    id: 'sp-4',
    hostId: 'user-3',
    name: 'Loft Industrial Vila Madalena',
    description:
      'Loft de estética industrial no coração da Vila Madalena. Tijolo aparente, vigas de aço e iluminação editorial. Excelente para ensaios fotográficos, workshops e eventos corporativos descolados.',
    address: 'Rua Harmonia, 567',
    city: 'São Paulo',
    state: 'SP',
    lat: -23.5546,
    lng: -46.6916,
    capacityStanding: 80,
    capacitySeated: 50,
    parkingSpots: 10,
    cleaningFee: 200,
    depositAmount: 300,
    status: 'ACTIVE',
    rating: 4.7,
    reviewCount: 53,
    photos: photos(['1517457373958-b7bdd4587205', '1464047736614-af63643285bf', '1497366754035-f200968a6e72', '1497366811353-6870744d04b2', '1524758631624-e2822e304c36']),
    pricing: fullPricing(900, 1300, 1800, 3200),
    rules: commonRules([{ description: 'Capacidade máxima rigorosa', isAllowed: true }]),
    infra: ['KITCHEN', 'WIFI', 'ACOUSTIC', 'AIR_CONDITIONING'],
    eventTypes: ['ANY'],
    addons: [
      { id: 'a1', name: 'Kit iluminação fotográfica', pricingType: 'FLAT', price: 400, isMandatory: false, stock: null },
      { id: 'a2', name: 'Coffee break (por pessoa)', pricingType: 'PER_GUEST', price: 35, isMandatory: false, stock: null },
    ],
    bookingCount: 67,
    viewCount: 2400,
    createdAt: '2023-01-18T10:00:00Z',
  },
  {
    id: 'sp-5',
    hostId: 'user-3',
    name: 'Casa Beira-Mar Camburi',
    description:
      'Casa de frente para o mar em Camburi, São Sebastião. Deck com vista, acesso direto à praia e ambientes integrados. Perfeita para casamentos pé na areia e celebrações intimistas.',
    address: 'Rua da Praia, 88 — Camburi',
    city: 'São Sebastião',
    state: 'SP',
    lat: -23.7806,
    lng: -45.6489,
    capacityStanding: 120,
    capacitySeated: 80,
    parkingSpots: 25,
    cleaningFee: 400,
    depositAmount: 600,
    status: 'ACTIVE',
    rating: 4.9,
    reviewCount: 37,
    photos: photos(['1499793983690-e29da59ef1c2', '1505881502353-a1986add3762', '1518495973542-4542c06a5843', '1502672260266-1c1ef2d93688', '1520250497591-112f2f40a3f4']),
    pricing: fullPricing(2500, 3500, 5000, 9000),
    rules: commonRules([{ description: 'Respeitar silêncio após 22h (área residencial)', isAllowed: true }]),
    infra: ['POOL', 'BBQ', 'KITCHEN', 'WIFI', 'PARKING'],
    eventTypes: ['WEDDING', 'BIRTHDAY', 'PARTY'],
    addons: [
      { id: 'a1', name: 'Estrutura de tenda para praia', pricingType: 'FLAT', price: 2200, isMandatory: false, stock: null },
    ],
    bookingCount: 34,
    viewCount: 1200,
    createdAt: '2023-04-09T10:00:00Z',
  },
  {
    id: 'sp-6',
    hostId: 'user-3',
    name: 'Rooftop Sky Garden',
    description:
      'Rooftop sofisticado com vista panorâmica do skyline paulistano. Bar integrado, jardim suspenso e lounge climatizado. Ideal para coquetéis corporativos, aniversários e confraternizações ao entardecer.',
    address: 'Av. Brigadeiro Faria Lima, 3900 — 22º andar',
    city: 'São Paulo',
    state: 'SP',
    lat: -23.5862,
    lng: -46.6819,
    capacityStanding: 180,
    capacitySeated: 110,
    parkingSpots: 60,
    cleaningFee: 300,
    depositAmount: 500,
    status: 'PAUSED',
    rating: 4.8,
    reviewCount: 45,
    photos: photos(['1519671482749-fd09be7ccebf', '1533174072545-7a4b6ad7a6c3', '1470229722913-7c0e2dbbafd3', '1492684223066-81342ee5ff30', '1444084316824-dc26d6657664']),
    pricing: fullPricing(2800, 3800, 5800, 9800),
    rules: commonRules([{ description: 'Acesso por elevador exclusivo', isAllowed: true }]),
    infra: ['KITCHEN', 'WIFI', 'PARKING', 'AIR_CONDITIONING', 'ACOUSTIC', 'STAGE'],
    eventTypes: ['CORPORATE', 'BIRTHDAY', 'PARTY', 'GRADUATION', 'SHOW'],
    addons: [
      { id: 'a1', name: 'Bartender e open bar (por pessoa)', pricingType: 'PER_GUEST', price: 75, isMandatory: false, stock: null },
      { id: 'a2', name: 'DJ residente', pricingType: 'FLAT', price: 1500, isMandatory: false, stock: null },
    ],
    bookingCount: 23,
    viewCount: 920,
    createdAt: '2023-09-30T10:00:00Z',
  },
]

// ----------------------------------------------------------------------------
// Reviews
// ----------------------------------------------------------------------------

const review = (
  id: string,
  spaceId: string,
  authorName: string,
  rating: number,
  comment: string,
  createdAt: string,
  avatar: string | null,
): Review => ({
  id,
  bookingId: `bk-${id}`,
  spaceId,
  userId: 'user-1',
  authorName,
  authorAvatar: avatar,
  rating,
  comment,
  createdAt,
})

export const reviews: Review[] = [
  review('1', 'sp-1', 'Camila Rocha', 5, 'Espaço impecável! A iluminação ao entardecer deixou o casamento mágico. Roberto foi super atencioso.', '2026-03-15T10:00:00Z', u('1534528741775-53994a69daeb', 200)),
  review('2', 'sp-1', 'Fernando Dias', 5, 'Estrutura completa e estacionamento amplo. Nossos convidados elogiaram muito.', '2026-02-28T10:00:00Z', null),
  review('3', 'sp-1', 'Patrícia Gomes', 4, 'Lindíssimo. Apenas o ar-condicionado de um salão demorou a gelar, mas resolveram rápido.', '2026-01-20T10:00:00Z', u('1517841905240-472988babdf9', 200)),
  review('4', 'sp-2', 'Lucas Martins', 5, 'A chácara é um paraíso. Churrasqueira excelente e piscina limpíssima.', '2026-04-02T10:00:00Z', null),
  review('5', 'sp-2', 'Juliana Reis', 5, 'Perfeita para o chá de bebê. Muito verde e tranquilo.', '2026-03-10T10:00:00Z', u('1487412720507-e7ab37603c6f', 200)),
  review('6', 'sp-3', 'Marcelo e Bianca', 5, 'Casamento dos sonhos na fazenda. A capela é emocionante e o pôr do sol no lago, surreal.', '2026-05-01T10:00:00Z', u('1519085360753-af0119f7cbe7', 200)),
  review('7', 'sp-4', 'Estúdio Norte', 5, 'Loft perfeito para nosso ensaio editorial. Luz natural maravilhosa.', '2026-04-18T10:00:00Z', null),
  review('8', 'sp-4', 'Renata Alves', 4, 'Ótimo para workshop. Só o estacionamento é limitado.', '2026-03-22T10:00:00Z', u('1502685104226-ee32379fefbe', 200)),
  review('9', 'sp-5', 'Thiago Nunes', 5, 'Casamento pé na areia inesquecível. Vista de tirar o fôlego.', '2026-02-14T10:00:00Z', null),
  review('10', 'sp-6', 'Tech Solutions', 5, 'Coquetel corporativo com vista incrível. Estrutura de som e bar nota 10.', '2026-01-30T10:00:00Z', u('1506794778202-cad84cf45f1d', 200)),
]

// ----------------------------------------------------------------------------
// Reservas (5 estados)
// ----------------------------------------------------------------------------

const buildBooking = (
  id: string,
  spaceId: string,
  clientId: string,
  eventType: Booking['eventType'],
  date: string,
  period: Booking['period'],
  guests: number,
  status: Booking['status'],
  contractId: string | null,
  createdAt: string,
): Booking => {
  const space = spaces.find((s) => s.id === spaceId)!
  const breakdown = computePriceBreakdown({ space, period, date, guests })
  return {
    id,
    spaceId,
    clientId,
    eventType,
    date,
    period,
    guestsCount: guests,
    status,
    breakdown,
    totalPrice: breakdown.total,
    addons: [],
    contractId,
    createdAt,
  }
}

/** Aluguel manual de exemplo (fora da plataforma), sem taxa de serviço. */
const buildManualBooking = (
  id: string,
  spaceId: string,
  eventType: Booking['eventType'],
  date: string,
  period: Booking['period'],
  guests: number,
  clientName: string,
  clientCpf: string,
  clientPhone: string,
  total: number,
  isPaid: boolean,
): Booking => {
  const space = spaces.find((s) => s.id === spaceId)!
  return {
    id,
    spaceId,
    clientId: space.hostId,
    eventType,
    date,
    period,
    guestsCount: guests,
    status: 'CONFIRMED',
    breakdown: { base: total, weekendAdjustment: 0, cleaningFee: 0, addonsTotal: 0, serviceFee: 0, total },
    totalPrice: total,
    addons: [],
    contractId: null,
    createdAt: '2026-06-15T10:00:00Z',
    isManual: true,
    clientName,
    clientCpf,
    clientPhone,
    clientEmail: null,
    paymentMethod: 'PIX',
    isPaid,
    manualPaymentType: 'MANUAL',
    paymentLinkToken: null,
  }
}

export const bookings: Booking[] = [
  buildBooking('bk-1', 'sp-1', 'user-2', 'WEDDING', '2026-07-04', 'EVENING', 180, 'CONFIRMED', 'ct-1', '2026-05-01T10:00:00Z'),
  buildBooking('bk-2', 'sp-2', 'user-1', 'BIRTHDAY', '2026-08-15', 'AFTERNOON', 90, 'PENDING', null, '2026-06-10T10:00:00Z'),
  buildBooking('bk-3', 'sp-3', 'user-2', 'WEDDING', '2026-09-20', 'FULL_DAY', 250, 'CONFIRMED', 'ct-2', '2026-06-01T10:00:00Z'),
  buildBooking('bk-4', 'sp-4', 'user-1', 'WORKSHOP', '2026-03-12', 'MORNING', 40, 'COMPLETED', 'ct-3', '2026-02-01T10:00:00Z'),
  buildBooking('bk-5', 'sp-5', 'user-1', 'PARTY', '2026-05-10', 'EVENING', 70, 'CANCELLED', null, '2026-04-01T10:00:00Z'),
  // Aluguéis manuais (registrados por fora da plataforma) — base para o link de pagamento.
  buildManualBooking('bk-m1', 'sp-1', 'BIRTHDAY', '2026-07-18', 'AFTERNOON', 60, 'Fernanda Costa', '321.654.987-00', '(11) 98888-1122', 3200, false),
  buildManualBooking('bk-m2', 'sp-2', 'PARTY', '2026-07-25', 'EVENING', 45, 'Carlos Menezes', '456.789.123-00', '(11) 97777-3344', 2600, true),
]

// ----------------------------------------------------------------------------
// Contratos
// ----------------------------------------------------------------------------

export const contractTemplates: ContractTemplate[] = [
  {
    id: 'ctpl-1',
    hostId: 'user-3',
    name: 'Modelo padrão',
    cancellationPolicy: 'MODERATE',
    depositAmount: 500,
    depositReleaseDays: 2,
    checkInTime: '14:00',
    checkOutTime: '02:00',
    toleranceMinutes: 30,
    damageClause:
      'O LOCATÁRIO responde integralmente por quaisquer danos causados ao imóvel, mobiliário e equipamentos durante o período de locação, autorizando a retenção do valor da caução para cobertura dos prejuízos apurados.',
    additionalClauses:
      'É proibida a realização de atividades que excedam a capacidade máxima do espaço. O LOCATÁRIO compromete-se a respeitar a legislação de ruído do município.',
  },
  {
    id: 'ctpl-2',
    hostId: 'user-3',
    name: 'Eventos corporativos',
    cancellationPolicy: 'STRICT',
    depositAmount: 1500,
    depositReleaseDays: 5,
    checkInTime: '08:00',
    checkOutTime: '22:00',
    toleranceMinutes: 15,
    damageClause:
      'O LOCATÁRIO responde por danos ao imóvel e equipamentos audiovisuais, com vistoria de entrada e saída registrada em laudo assinado pelas partes.',
    additionalClauses:
      'Cobertura de seguro de responsabilidade civil obrigatória para eventos com mais de 100 participantes.',
  },
]

const HOST_NAME = 'Roberto Lima'
const HOST_DOC = '12.345.678/0001-90'

export const contracts: Contract[] = [
  { id: 'ct-1', bookingId: 'bk-1', contractNumber: 'ESP-2026-0847', status: 'SIGNED', cancellationPolicy: 'MODERATE', signedByClientAt: '2026-05-02T12:00:00Z', signedByHostAt: '2026-05-02T15:00:00Z', signatureHash: 'a1b2c3d4e5f6', createdAt: '2026-05-01T10:05:00Z', hostName: HOST_NAME, hostDoc: HOST_DOC, clientName: 'Ana Santos', clientDoc: '987.654.321-00' },
  { id: 'ct-2', bookingId: 'bk-3', contractNumber: 'ESP-2026-0912', status: 'PENDING_SIGNATURE', cancellationPolicy: 'MODERATE', signedByClientAt: null, signedByHostAt: '2026-06-01T16:00:00Z', signatureHash: null, createdAt: '2026-06-01T10:05:00Z', hostName: HOST_NAME, hostDoc: HOST_DOC, clientName: 'Ana Santos', clientDoc: '987.654.321-00' },
  { id: 'ct-3', bookingId: 'bk-4', contractNumber: 'ESP-2026-0631', status: 'SIGNED', cancellationPolicy: 'MODERATE', signedByClientAt: '2026-02-02T09:00:00Z', signedByHostAt: '2026-02-02T10:00:00Z', signatureHash: 'f6e5d4c3b2a1', createdAt: '2026-02-01T10:05:00Z', hostName: HOST_NAME, hostDoc: HOST_DOC, clientName: 'Maria Silva', clientDoc: '123.456.789-00' },
]

// ----------------------------------------------------------------------------
// Conversas e mensagens
// ----------------------------------------------------------------------------

export const conversations: Conversation[] = [
  { id: 'conv-1', participantIds: ['user-1', 'user-3'], spaceId: 'sp-1', lastMessageAt: '2026-06-26T14:35:00Z', lastMessagePreview: 'Perfeito, podemos confirmar a visita então!', unreadCount: 2 },
  { id: 'conv-2', participantIds: ['user-1', 'user-3'], spaceId: 'sp-4', lastMessageAt: '2026-06-25T09:10:00Z', lastMessagePreview: 'O loft está disponível nessa data sim.', unreadCount: 0 },
  { id: 'conv-3', participantIds: ['user-2', 'user-3'], spaceId: 'sp-3', lastMessageAt: '2026-06-20T18:00:00Z', lastMessagePreview: 'Enviei o contrato para sua assinatura.', unreadCount: 0 },
]

export const messages: Message[] = [
  { id: 'm1', conversationId: 'conv-1', senderId: 'user-3', content: 'Olá, Maria! Bem-vinda ao Villa Jardim Imperial. Como posso ajudar?', readAt: '2026-06-26T14:00:00Z', createdAt: '2026-06-26T13:55:00Z' },
  { id: 'm2', conversationId: 'conv-1', senderId: 'user-1', content: 'Oi Roberto! Gostaria de saber se o espaço está livre no dia 04 de julho à noite.', readAt: '2026-06-26T14:10:00Z', createdAt: '2026-06-26T14:05:00Z' },
  { id: 'm3', conversationId: 'conv-1', senderId: 'user-3', content: 'Está disponível sim! Posso reservar uma visita para você conhecer.', readAt: null, createdAt: '2026-06-26T14:30:00Z' },
  { id: 'm4', conversationId: 'conv-1', senderId: 'user-3', content: 'Perfeito, podemos confirmar a visita então!', readAt: null, createdAt: '2026-06-26T14:35:00Z' },
  { id: 'm5', conversationId: 'conv-2', senderId: 'user-1', content: 'O loft está disponível para um workshop em agosto?', readAt: '2026-06-25T09:00:00Z', createdAt: '2026-06-25T08:55:00Z' },
  { id: 'm6', conversationId: 'conv-2', senderId: 'user-3', content: 'O loft está disponível nessa data sim.', readAt: '2026-06-25T09:15:00Z', createdAt: '2026-06-25T09:10:00Z' },
  { id: 'm7', conversationId: 'conv-3', senderId: 'user-3', content: 'Enviei o contrato para sua assinatura.', readAt: '2026-06-20T18:05:00Z', createdAt: '2026-06-20T18:00:00Z' },
]

// ----------------------------------------------------------------------------
// Transações (financeiro do anfitrião)
// ----------------------------------------------------------------------------

export const transactions: Transaction[] = [
  { id: 'tx-1', bookingId: 'bk-1', type: 'PAYMENT', description: 'Casamento — Ana Santos', amount: 8568, platformFee: 428, netAmount: 8140, status: 'COMPLETED', createdAt: '2026-05-02T12:00:00Z' },
  { id: 'tx-2', bookingId: 'bk-4', type: 'PAYMENT', description: 'Workshop — Maria Silva', amount: 1417, platformFee: 71, netAmount: 1346, status: 'COMPLETED', createdAt: '2026-02-02T09:00:00Z' },
  { id: 'tx-3', bookingId: 'bk-3', type: 'PAYMENT', description: 'Casamento — Ana Santos (Fazenda)', amount: 15750, platformFee: 788, netAmount: 14962, status: 'PENDING', createdAt: '2026-06-01T10:05:00Z' },
  { id: 'tx-4', bookingId: null, type: 'PAYOUT', description: 'Saque para conta bancária', amount: 8000, platformFee: 0, netAmount: 8000, status: 'COMPLETED', createdAt: '2026-05-20T10:00:00Z' },
  { id: 'tx-5', bookingId: 'bk-5', type: 'REFUND', description: 'Reembolso — cancelamento (Casa Beira-Mar)', amount: 5670, platformFee: 0, netAmount: -5670, status: 'COMPLETED', createdAt: '2026-04-15T10:00:00Z' },
]

// ----------------------------------------------------------------------------
// Datas bloqueadas
// ----------------------------------------------------------------------------

export const blockedDates: BlockedDate[] = [
  { id: 'bd-1', spaceId: 'sp-1', date: '2026-07-04' },
  { id: 'bd-2', spaceId: 'sp-1', date: '2026-07-12' },
  { id: 'bd-3', spaceId: 'sp-1', date: '2026-07-18' },
  { id: 'bd-4', spaceId: 'sp-1', date: '2026-07-25' },
  { id: 'bd-5', spaceId: 'sp-3', date: '2026-09-20' },
]

// ----------------------------------------------------------------------------
// Favoritos
// ----------------------------------------------------------------------------

export const favorites: { userId: string; spaceId: string }[] = [
  { userId: 'user-1', spaceId: 'sp-2' },
]
