import { beforeEach, describe, expect, it } from 'vitest'
import { addDays, format } from 'date-fns'
import { mockApi } from './index'
import { getPlatformFeeRate } from '@/utils/platformFee'

/**
 * Fluxo de reserva ponta a ponta na implementação mock: cria, checa conflito de
 * período, cancela com reembolso. Roda contra `services/mock`, que é a mesma
 * interface consumida pelas páginas — pega quebras de contrato sem depender de rede.
 */
const day = (n: number) => format(addDays(new Date(), n), 'yyyy-MM-dd')

let spaceId: string

beforeEach(async () => {
  localStorage.clear()
  await mockApi.auth.login({ email: 'maria.silva@email.com', password: 'x' })
  const page = await mockApi.spaces.search({})
  spaceId = page.data[0].id
})

describe('reserva (mock)', () => {
  it('cria reserva com detalhamento de preço coerente e comissão de 12%', async () => {
    // Sem a oferta de boas-vindas, para medir a comissão cheia
    const settings = await mockApi.settings.getPlatformSettings()
    await mockApi.settings.savePlatformSettings({ ...settings, welcomeFreeBookings: 0 })
    const space = await mockApi.spaces.getById(spaceId)
    expect(space).not.toBeNull()
    const period = space!.pricing.find((p) => p.price > 0 && p.period !== 'HOURLY')!.period

    const booking = await mockApi.bookings.create({
      spaceId,
      eventType: 'PARTY',
      date: day(40),
      period,
      guestsCount: 10,
    })

    expect(booking.status).toBeDefined()
    expect(booking.totalPrice).toBe(booking.breakdown.total)
    // A comissão não é somada ao cliente.
    expect(booking.breakdown.total).toBe(
      booking.breakdown.base +
        booking.breakdown.weekendAdjustment +
        booking.breakdown.cleaningFee +
        booking.breakdown.addonsTotal +
        (booking.breakdown.previousEveningBase ?? 0),
    )
    expect(booking.breakdown.serviceFee).toBe(
      Math.round(booking.breakdown.total * getPlatformFeeRate()),
    )
    // Arredondada para reais inteiros.
    expect(Number.isInteger(booking.breakdown.serviceFee)).toBe(true)
  })

  it('boas-vindas: as primeiras reservas do anfitrião saem sem taxa, sem prazo', async () => {
    const settings = await mockApi.settings.getPlatformSettings()
    await mockApi.settings.savePlatformSettings({ ...settings, welcomeFreeBookings: 5, welcomeMonths: 0 })
    const space = await mockApi.spaces.getById(spaceId)
    const period = space!.pricing.find((p) => p.price > 0 && p.period !== 'HOURLY')!.period

    const booking = await mockApi.bookings.create({ spaceId, eventType: 'PARTY', date: day(70), period, guestsCount: 10 })

    expect(booking.feeWaived).toBe(true)
    expect(booking.breakdown.serviceFee).toBe(0)
    expect(booking.totalPrice).toBe(booking.breakdown.total) // o cliente paga o mesmo
  })

  it('recusa segunda reserva no mesmo dia/período', async () => {
    const space = await mockApi.spaces.getById(spaceId)
    const period = space!.pricing.find((p) => p.price > 0 && p.period !== 'HOURLY')!.period
    const date = day(55)

    await mockApi.bookings.create({ spaceId, eventType: 'PARTY', date, period, guestsCount: 5 })
    await expect(
      mockApi.bookings.create({ spaceId, eventType: 'PARTY', date, period, guestsCount: 5 }),
    ).rejects.toThrow(/reservado ou bloqueado/i)
  })

  it('recusa reserva em data bloqueada pelo anfitrião', async () => {
    const date = day(70)
    await mockApi.spaces.blockDates(spaceId, [date])
    const space = await mockApi.spaces.getById(spaceId)
    const period = space!.pricing.find((p) => p.price > 0 && p.period !== 'HOURLY')!.period
    await expect(
      mockApi.bookings.create({ spaceId, eventType: 'PARTY', date, period, guestsCount: 5 }),
    ).rejects.toThrow()
  })

  it('cancelamento marca CANCELLED e não reembolsa o que não foi pago', async () => {
    const space = await mockApi.spaces.getById(spaceId)
    const period = space!.pricing.find((p) => p.price > 0 && p.period !== 'HOURLY')!.period
    const booking = await mockApi.bookings.create({
      spaceId,
      eventType: 'PARTY',
      date: day(90),
      period,
      guestsCount: 5,
    })

    const { booking: cancelled, refund } = await mockApi.bookings.cancel(booking.id)
    expect(cancelled.status).toBe('CANCELLED')
    // Sem transação de pagamento concluída, o reembolso é 0 (reembolso honesto).
    expect(refund).toBe(0)
  })

  it('cancelamento pelo anfitrião exige motivo com pelo menos 10 caracteres', async () => {
    const space = await mockApi.spaces.getById(spaceId)
    const period = space!.pricing.find((p) => p.price > 0 && p.period !== 'HOURLY')!.period
    const booking = await mockApi.bookings.create({
      spaceId,
      eventType: 'PARTY',
      date: day(95),
      period,
      guestsCount: 5,
    })

    await expect(mockApi.bookings.hostCancel(booking.id, '   ')).rejects.toThrow(/mínimo 10/i)
    await expect(mockApi.bookings.hostCancel(booking.id, 'curto')).rejects.toThrow(/mínimo 10/i)
    // A reserva não pode ter sido cancelada pela tentativa inválida.
    expect((await mockApi.bookings.getById(booking.id))?.status).not.toBe('CANCELLED')
  })

  it('cancelamento pelo anfitrião registra o motivo e cancela a reserva', async () => {
    const space = await mockApi.spaces.getById(spaceId)
    const period = space!.pricing.find((p) => p.price > 0 && p.period !== 'HOURLY')!.period
    const booking = await mockApi.bookings.create({
      spaceId,
      eventType: 'PARTY',
      date: day(96),
      period,
      guestsCount: 5,
    })

    const motivo = 'Obra emergencial no telhado do salão nesta data.'
    const { booking: cancelled, refund } = await mockApi.bookings.hostCancel(booking.id, motivo)
    expect(cancelled.status).toBe('CANCELLED')
    expect(cancelled.cancellationReason).toBe(motivo)
    // Sem pagamento concluído não há o que devolver — mesmo critério do reembolso honesto.
    expect(refund).toBe(0)
  })

  it('cada reserva nova recebe um numero sequencial, sem repetir', async () => {
    const space = await mockApi.spaces.getById(spaceId)
    const period = space!.pricing.find((p) => p.price > 0 && p.period !== 'HOURLY')!.period

    const a = await mockApi.bookings.create({
      spaceId,
      eventType: 'PARTY',
      date: day(120),
      period,
      guestsCount: 5,
    })
    const b = await mockApi.bookings.create({
      spaceId,
      eventType: 'PARTY',
      date: day(121),
      period,
      guestsCount: 5,
    })

    expect(a.numero).toBeGreaterThan(0)
    expect(Number.isInteger(a.numero)).toBe(true)
    expect(b.numero).toBe(a.numero! + 1)
  })

  it('espaço inexistente falha com mensagem clara', async () => {
    await expect(
      mockApi.bookings.create({
        spaceId: 'nao-existe',
        eventType: 'PARTY',
        date: day(30),
        period: 'FULL_DAY',
        guestsCount: 2,
      }),
    ).rejects.toThrow(/não encontrado/i)
  })
})

describe('busca (mock)', () => {
  it('pagina os resultados', async () => {
    const page = await mockApi.spaces.search({ page: 1, limit: 2 })
    expect(page.data.length).toBeLessThanOrEqual(2)
    expect(page.meta.page).toBe(1)
    expect(page.meta.totalPages).toBeGreaterThanOrEqual(1)
  })

  it('filtra por cidade', async () => {
    const all = await mockApi.spaces.search({})
    const city = all.data[0].city
    const filtered = await mockApi.spaces.search({ city })
    expect(filtered.data.length).toBeGreaterThan(0)
    for (const s of filtered.data) expect(s.city).toBe(city)
  })

  it('só devolve espaços ativos', async () => {
    const all = await mockApi.spaces.search({})
    for (const s of all.data) expect(s.status).toBe('ACTIVE')
  })

  it('destaques não passam de 3', async () => {
    expect((await mockApi.spaces.featured()).length).toBeLessThanOrEqual(3)
  })
})

describe('cadastro (mock)', () => {
  it('bloqueia CPF já cadastrado', async () => {
    const all = await mockApi.spaces.search({})
    void all
    const existing = await mockApi.auth.login({ email: 'maria.silva@email.com', password: 'x' })
    await expect(
      mockApi.auth.register({
        name: 'Outro',
        email: 'outro@example.com',
        password: 'senhaForte1',
        cpf: existing.cpf,
        phone: '(62) 99999-0000',
        city: 'Goiânia',
        state: 'GO',
        role: 'CLIENT',
      }),
    ).rejects.toThrow(/já está cadastrado/i)
  })

  it('bloqueia trocar o CPF para um que já é de outra conta', async () => {
    const outro = await mockApi.auth.login({ email: 'roberto.lima@email.com', password: 'x' })
    await mockApi.auth.login({ email: 'maria.silva@email.com', password: 'x' })
    await expect(mockApi.auth.updateProfile({ cpf: outro.cpf })).rejects.toThrow(
      /já está cadastrado em outra conta/i,
    )
  })

  it('permite salvar o perfil mantendo o próprio CPF (não acusa conflito consigo mesmo)', async () => {
    const eu = await mockApi.auth.login({ email: 'maria.silva@email.com', password: 'x' })
    const salvo = await mockApi.auth.updateProfile({ cpf: eu.cpf, phone: '(62) 98888-7777' })
    expect(salvo.phone).toBe('(62) 98888-7777')
    expect(salvo.cpf).toBe(eu.cpf)
  })

  it('permite editar outros campos sem tocar no CPF', async () => {
    await mockApi.auth.login({ email: 'maria.silva@email.com', password: 'x' })
    const salvo = await mockApi.auth.updateProfile({ city: 'Anápolis' })
    expect(salvo.city).toBe('Anápolis')
  })

  it('aceita trocar para um CPF livre', async () => {
    await mockApi.auth.login({ email: 'maria.silva@email.com', password: 'x' })
    // CPF diferente do usado no teste de cadastro abaixo: o banco mock é
    // compartilhado entre os testes do arquivo.
    const salvo = await mockApi.auth.updateProfile({ cpf: '529.982.247-25' })
    expect(salvo.cpf).toBe('529.982.247-25')
  })

  it('novo cadastro nasce sem e-mail confirmado', async () => {
    const user = await mockApi.auth.register({
      name: 'Novo',
      email: `novo${Date.now()}@example.com`,
      password: 'senhaForte1',
      cpf: '268.806.510-62',
      phone: '(62) 99999-0001',
      city: 'Goiânia',
      state: 'GO',
      role: 'CLIENT',
    })
    expect(user.emailVerified).toBe(false)
    expect(user.isVerified).toBe(false)
    expect(user.role).not.toBe('ADMIN')
  })
})
