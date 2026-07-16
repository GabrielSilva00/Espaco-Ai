import type { HostProfile } from '@/types'

/**
 * Um anfitrião é considerado "verificado" quando tem e-mail E telefone
 * confirmados. A verificação é independente do status de Superanfitrião.
 */
export function isHostVerified(host: HostProfile): boolean {
  return !!(host.emailVerified && host.phoneVerified)
}

/**
 * Retorna uma lista legível dos itens pendentes de verificação.
 */
export function pendingVerificationItems(host: HostProfile): string[] {
  const pending: string[] = []
  if (!host.emailVerified) pending.push('E-mail')
  if (!host.phoneVerified) pending.push('Telefone')
  return pending
}
