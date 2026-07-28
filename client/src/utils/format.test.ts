import { describe, expect, it } from 'vitest'
import {
  formatBRL,
  formatBRLShort,
  initials,
  isValidCNPJ,
  isValidCPF,
  isValidDocument,
  maskCEP,
  maskCNPJ,
  maskCPF,
  maskPhone,
  passwordStrength,
} from './format'

describe('isValidCPF', () => {
  it('aceita CPF válido com e sem máscara', () => {
    expect(isValidCPF('268.806.510-62')).toBe(true)
    expect(isValidCPF('26880651062')).toBe(true)
  })

  it('rejeita dígito verificador errado', () => {
    expect(isValidCPF('268.806.510-63')).toBe(false)
  })

  it('rejeita todos os dígitos iguais', () => {
    expect(isValidCPF('111.111.111-11')).toBe(false)
    expect(isValidCPF('00000000000')).toBe(false)
  })

  it('rejeita tamanho errado e vazio', () => {
    expect(isValidCPF('123')).toBe(false)
    expect(isValidCPF('')).toBe(false)
    expect(isValidCPF('268806510621')).toBe(false)
  })
})

describe('isValidCNPJ', () => {
  it('aceita CNPJ válido', () => {
    expect(isValidCNPJ('11.222.333/0001-81')).toBe(true)
  })

  it('rejeita inválido e repetido', () => {
    expect(isValidCNPJ('11.222.333/0001-82')).toBe(false)
    expect(isValidCNPJ('11111111111111')).toBe(false)
  })
})

describe('isValidDocument', () => {
  it('escolhe o validador pelo tipo de pessoa', () => {
    expect(isValidDocument('268.806.510-62', 'PF')).toBe(true)
    expect(isValidDocument('268.806.510-62', 'PJ')).toBe(false)
    expect(isValidDocument('11.222.333/0001-81', 'PJ')).toBe(true)
  })
})

describe('máscaras', () => {
  it('maskCPF formata progressivamente e limita a 11 dígitos', () => {
    expect(maskCPF('268')).toBe('268')
    expect(maskCPF('268806')).toBe('268.806')
    expect(maskCPF('26880651062')).toBe('268.806.510-62')
    expect(maskCPF('2688065106299')).toBe('268.806.510-62')
  })

  it('maskCPF descarta caracteres não numéricos', () => {
    expect(maskCPF('abc268x806/510-62')).toBe('268.806.510-62')
  })

  it('maskPhone formata celular', () => {
    expect(maskPhone('62999998888')).toBe('(62) 99999-8888')
  })

  it('maskCEP e maskCNPJ formatam', () => {
    expect(maskCEP('74000000')).toBe('74000-000')
    expect(maskCNPJ('11222333000181')).toBe('11.222.333/0001-81')
  })
})

describe('moeda', () => {
  it('formata em reais com centavos', () => {
    // NBSP entre símbolo e número no locale pt-BR.
    expect(formatBRL(4500).replace(/ /g, ' ')).toBe('R$ 4.500,00')
  })

  it('versão curta omite centavos', () => {
    expect(formatBRLShort(4500).replace(/ /g, ' ')).toBe('R$ 4.500')
  })
})

describe('passwordStrength', () => {
  it('pontua de 0 a 4', () => {
    expect(passwordStrength('')).toBe(0)
    expect(passwordStrength('abcdefgh')).toBe(1)
    expect(passwordStrength('abcdefgH')).toBe(2)
    expect(passwordStrength('abcdefgH1')).toBe(3)
    expect(passwordStrength('abcdefgH1!')).toBe(4)
  })
})

describe('initials', () => {
  it('usa até duas palavras', () => {
    expect(initials('Gabriel Ferreira Silva')).toBe('GF')
    expect(initials('  roberto ')).toBe('R')
  })
})
