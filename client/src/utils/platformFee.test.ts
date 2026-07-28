import { afterEach, describe, expect, it } from 'vitest'
import { getPlatformFeeRate, setPlatformFeeRate } from './platformFee'
import { PLATFORM_FEE_RATE } from './constants'

afterEach(() => {
  setPlatformFeeRate(PLATFORM_FEE_RATE)
})

describe('platformFee', () => {
  it('começa na constante padrão de 12%', () => {
    expect(getPlatformFeeRate()).toBe(PLATFORM_FEE_RATE)
    expect(PLATFORM_FEE_RATE).toBe(0.12)
  })

  it('aceita taxa válida', () => {
    setPlatformFeeRate(0.07)
    expect(getPlatformFeeRate()).toBe(0.07)
  })

  it('aceita zero (plataforma sem comissão)', () => {
    setPlatformFeeRate(0)
    expect(getPlatformFeeRate()).toBe(0)
  })

  it('ignora valores inválidos e mantém o anterior', () => {
    setPlatformFeeRate(0.1)
    setPlatformFeeRate(Number.NaN)
    setPlatformFeeRate(-0.5)
    setPlatformFeeRate(1)
    setPlatformFeeRate(12) // 12 em vez de 0.12 — erro clássico de unidade
    setPlatformFeeRate(Number.POSITIVE_INFINITY)
    expect(getPlatformFeeRate()).toBe(0.1)
  })
})
