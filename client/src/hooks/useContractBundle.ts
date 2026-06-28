import type { Booking, Contract, ContractTemplate, Space } from '@/types'
import { api } from '@/services'
import { useAsync } from './useAsync'

export interface ContractBundle {
  contract: Contract
  booking: Booking
  space: Space
  template: ContractTemplate | null
}

async function resolveFromContract(contract: Contract): Promise<ContractBundle | null> {
  const booking = await api.bookings.getById(contract.bookingId)
  if (!booking) return null
  const space = await api.spaces.getById(booking.spaceId)
  if (!space) return null
  const template = await api.contracts.getTemplate(space.hostId)
  return { contract, booking, space, template }
}

/** Carrega os dados para renderizar um contrato pelo seu id. */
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
