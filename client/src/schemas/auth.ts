import { z } from 'zod'

export const loginSchema = z.object({
  email: z.string().min(1, 'Informe seu e-mail').email('E-mail inválido'),
  password: z.string().min(1, 'Informe sua senha'),
  remember: z.boolean().optional(),
})
export type LoginValues = z.infer<typeof loginSchema>

export const forgotSchema = z.object({
  email: z.string().min(1, 'Informe seu e-mail').email('E-mail inválido'),
})
export type ForgotValues = z.infer<typeof forgotSchema>

const cpfRegex = /^\d{3}\.\d{3}\.\d{3}-\d{2}$/
const phoneRegex = /^\(\d{2}\) \d{5}-\d{4}$/

export const registerStep1Schema = z
  .object({
    name: z.string().min(2, 'Informe seu nome'),
    lastName: z.string().min(2, 'Informe seu sobrenome'),
    cpf: z.string().regex(cpfRegex, 'CPF inválido'),
    phone: z.string().regex(phoneRegex, 'Telefone inválido'),
    email: z.string().min(1, 'Informe seu e-mail').email('E-mail inválido'),
    password: z.string().min(8, 'Mínimo de 8 caracteres'),
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: 'As senhas não coincidem',
    path: ['confirmPassword'],
  })
export type RegisterStep1Values = z.infer<typeof registerStep1Schema>

export const registerStep2Schema = z.object({
  city: z.string().min(2, 'Informe sua cidade'),
  state: z.string().min(2, 'Informe seu estado'),
  role: z.enum(['CLIENT', 'HOST', 'BOTH']),
  acceptTerms: z.boolean().refine((v) => v === true, {
    message: 'É necessário aceitar os termos',
  }),
})
export type RegisterStep2Values = z.infer<typeof registerStep2Schema>

// Dados que o login social (Google) não traz — coletados em "completar cadastro".
export const completeProfileSchema = z.object({
  cpf: z.string().regex(cpfRegex, 'CPF inválido'),
  phone: z.string().regex(phoneRegex, 'Telefone inválido'),
  city: z.string().min(2, 'Informe sua cidade'),
  state: z.string().min(2, 'Informe seu estado'),
  role: z.enum(['CLIENT', 'HOST', 'BOTH']),
  acceptTerms: z.boolean().refine((v) => v === true, {
    message: 'É necessário aceitar os termos',
  }),
})
export type CompleteProfileValues = z.infer<typeof completeProfileSchema>
