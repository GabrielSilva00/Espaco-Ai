import { PLATFORM_FEE_RATE } from './constants'

/**
 * Taxa de serviço da plataforma em tempo de execução.
 *
 * A constante `PLATFORM_FEE_RATE` é apenas o valor padrão inicial. O valor real
 * é configurável pelo desenvolvedor em `/admin/taxa` e carregado no bootstrap do
 * app (ver `authStore.init`) a partir de `api.settings.getPlatformSettings()`.
 * `utils/pricing.ts` lê a taxa por `getPlatformFeeRate()` em vez de importar a
 * constante fixa, garantindo que uma alteração passe a valer em todo o cálculo.
 */
let currentRate = PLATFORM_FEE_RATE

/** Taxa de serviço atual (fração, ex.: 0.05 = 5%). */
export function getPlatformFeeRate(): number {
  return currentRate
}

/** Atualiza a taxa de serviço em uso. Ignora valores inválidos. */
export function setPlatformFeeRate(rate: number): void {
  if (Number.isFinite(rate) && rate >= 0 && rate < 1) currentRate = rate
}
