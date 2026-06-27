import type { Booking, Contract, ContractTemplate, HostProfile, Space, User } from '@/types'
import { api } from '@/services'
import { useAsync } from './useAsync'

export interface ContractBundle {
  contract: Contract
  booking: Booking
  space: Space
  host: { profile: HostProfile; user: User }
  client: User
  template: ContractTemplate | null
}

async function resolveFromContract(contract: Contract): Promise<ContractBundle | null> {
  const booking = await api.bookings.getById(contract.bookingId)
  if (!booking) return null
  const space = await api.spaces.getById(booking.spaceId)
  if (!space) return null
  const [hostProfile, client] = await Promise.all([
    api.host.profile(space.hostId),
    api.users.getById(booking.clientId),
  ])
  if (!hostProfile || !client) return null
  const [hostUser, template] = await Promise.all([
    api.users.getById(hostProfile.userId),
    api.contracts.getTemplate(space.hostId),
  ])
  if (!hostUser) return null
  return { contract, booking, space, host: { profile: hostProfile, user: hostUser }, client, template }
}

/** Carrega todos os dados necessários para renderizar um contrato pelo seu id. */
export function useContractById(contractId: string) {
  return useAsync(async () => {
    const contract = await api.contracts.getById(contractId)
    if (!contract) return null
    return resolveFromContract(contract)
  }, [contractId])
}

/** Idem, mas a partir do id da reserva (usado na confirmação). */
export function useContractByBooking(bookingId: string) {
  return useAsync(async () => {
    const booking = await api.bookings.getById(bookingId)
    if (!booking?.contractId) return null
    const contract = await api.contracts.getById(booking.contractId)
    if (!contract) return null
    return resolveFromContract(contract)
  }, [bookingId])
}
