import { describe, expect, it } from 'vitest'
import {
  completeProfileSchema,
  forgotSchema,
  loginSchema,
  registerStep1Schema,
  registerStep2Schema,
} from './auth'

const validStep1 = {
  name: 'Gabriel',
  lastName: 'Ferreira',
  cpf: '268.806.510-62',
  phone: '(62) 99999-8888',
  email: 'gabriel@example.com',
  password: 'senhaForte1',
  confirmPassword: 'senhaForte1',
}

describe('loginSchema', () => {
  it('aceita e-mail e senha', () => {
    expect(loginSchema.safeParse({ email: 'a@b.com', password: 'x' }).success).toBe(true)
  })

  it('rejeita e-mail inválido e senha vazia', () => {
    expect(loginSchema.safeParse({ email: 'a@b', password: 'x' }).success).toBe(false)
    expect(loginSchema.safeParse({ email: 'a@b.com', password: '' }).success).toBe(false)
  })
})

describe('forgotSchema', () => {
  it('exige e-mail válido', () => {
    expect(forgotSchema.safeParse({ email: '' }).success).toBe(false)
    expect(forgotSchema.safeParse({ email: 'a@b.com' }).success).toBe(true)
  })
})

describe('registerStep1Schema', () => {
  it('aceita dados válidos', () => {
    expect(registerStep1Schema.safeParse(validStep1).success).toBe(true)
  })

  it('rejeita CPF com dígito verificador errado', () => {
    const r = registerStep1Schema.safeParse({ ...validStep1, cpf: '268.806.510-63' })
    expect(r.success).toBe(false)
    if (!r.success) expect(r.error.issues.some((i) => i.message === 'CPF inválido')).toBe(true)
  })

  it('rejeita telefone fora da máscara', () => {
    expect(registerStep1Schema.safeParse({ ...validStep1, phone: '62999998888' }).success).toBe(false)
  })

  it('exige senha de 8+ caracteres', () => {
    expect(
      registerStep1Schema.safeParse({ ...validStep1, password: 'curta1', confirmPassword: 'curta1' })
        .success,
    ).toBe(false)
  })

  it('exige confirmação igual e aponta o erro no campo certo', () => {
    const r = registerStep1Schema.safeParse({ ...validStep1, confirmPassword: 'outra1234' })
    expect(r.success).toBe(false)
    if (!r.success) expect(r.error.issues[0].path).toEqual(['confirmPassword'])
  })
})

describe('registerStep2Schema', () => {
  const valid = { city: 'Goiânia', state: 'GO', role: 'CLIENT' as const, acceptTerms: true }

  it('aceita dados válidos', () => {
    expect(registerStep2Schema.safeParse(valid).success).toBe(true)
  })

  it('exige aceitar os termos', () => {
    expect(registerStep2Schema.safeParse({ ...valid, acceptTerms: false }).success).toBe(false)
  })

  it('não permite se cadastrar como ADMIN', () => {
    expect(registerStep2Schema.safeParse({ ...valid, role: 'ADMIN' }).success).toBe(false)
  })
})

describe('completeProfileSchema', () => {
  const valid = {
    cpf: '268.806.510-62',
    phone: '(62) 99999-8888',
    city: 'Goiânia',
    state: 'GO',
    role: 'CLIENT' as const,
    acceptTerms: true,
  }

  it('aceita dados do fluxo Google', () => {
    expect(completeProfileSchema.safeParse(valid).success).toBe(true)
  })

  it('valida o CPF também aqui', () => {
    expect(completeProfileSchema.safeParse({ ...valid, cpf: '111.111.111-11' }).success).toBe(false)
  })

  it('não permite escalar para ADMIN no onboarding', () => {
    expect(completeProfileSchema.safeParse({ ...valid, role: 'ADMIN' }).success).toBe(false)
  })
})
