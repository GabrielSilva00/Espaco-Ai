import { format, parseISO } from 'date-fns'
import { ptBR } from 'date-fns/locale'

/** Formata número como moeda brasileira: 4500 -> "R$ 4.500,00". */
export function formatBRL(value: number): string {
  return value.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  })
}

/** Versão compacta sem centavos: 4500 -> "R$ 4.500". */
export function formatBRLShort(value: number): string {
  return value.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  })
}

/** "2026-07-04" -> "4 de julho de 2026". */
export function formatLongDate(iso: string): string {
  return format(parseISO(iso), "d 'de' MMMM 'de' yyyy", { locale: ptBR })
}

/** "2026-07-04" -> "04/jul". */
export function formatShortDate(iso: string): string {
  return format(parseISO(iso), 'dd/MMM', { locale: ptBR })
}

/** Relógio relativo simples para timestamps de chat. */
export function formatTime(iso: string): string {
  return format(parseISO(iso), 'HH:mm')
}

// ----------------------------------------------------------------------------
// Máscaras de input (CPF / telefone)
// ----------------------------------------------------------------------------

export function maskCPF(value: string): string {
  return value
    .replace(/\D/g, '')
    .slice(0, 11)
    .replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d{1,2})$/, '$1-$2')
}

export function maskPhone(value: string): string {
  return value
    .replace(/\D/g, '')
    .slice(0, 11)
    .replace(/(\d{2})(\d)/, '($1) $2')
    .replace(/(\d{5})(\d)/, '$1-$2')
}

export function maskCEP(value: string): string {
  return value
    .replace(/\D/g, '')
    .slice(0, 8)
    .replace(/(\d{5})(\d)/, '$1-$2')
}

export function maskCNPJ(value: string): string {
  return value
    .replace(/\D/g, '')
    .slice(0, 14)
    .replace(/(\d{2})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d)/, '$1/$2')
    .replace(/(\d{4})(\d{1,2})$/, '$1-$2')
}

// ----------------------------------------------------------------------------
// Validação de documentos (dígitos verificadores) — CPF e CNPJ
// ----------------------------------------------------------------------------

/** Valida um CPF pelos dígitos verificadores (aceita com ou sem máscara). */
export function isValidCPF(value: string): boolean {
  const cpf = value.replace(/\D/g, '')
  if (cpf.length !== 11 || /^(\d)\1{10}$/.test(cpf)) return false
  const digit = (len: number) => {
    let sum = 0
    for (let i = 0; i < len; i++) sum += Number(cpf[i]) * (len + 1 - i)
    const rest = 11 - (sum % 11)
    return rest >= 10 ? 0 : rest
  }
  return digit(9) === Number(cpf[9]) && digit(10) === Number(cpf[10])
}

/** Valida um CNPJ pelos dígitos verificadores (aceita com ou sem máscara). */
export function isValidCNPJ(value: string): boolean {
  const cnpj = value.replace(/\D/g, '')
  if (cnpj.length !== 14 || /^(\d)\1{13}$/.test(cnpj)) return false
  const digit = (len: number) => {
    const weights = len === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]
    let sum = 0
    for (let i = 0; i < len; i++) sum += Number(cnpj[i]) * weights[i]
    const rest = sum % 11
    return rest < 2 ? 0 : 11 - rest
  }
  return digit(12) === Number(cnpj[12]) && digit(13) === Number(cnpj[13])
}

/** Valida CPF (PF) ou CNPJ (PJ) conforme o tipo de pessoa. */
export function isValidDocument(value: string, personType: 'PF' | 'PJ'): boolean {
  return personType === 'PJ' ? isValidCNPJ(value) : isValidCPF(value)
}

/** Força de senha: 0 (vazia) a 4 (forte). */
export function passwordStrength(pw: string): number {
  let score = 0
  if (pw.length >= 8) score++
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) score++
  if (/\d/.test(pw)) score++
  if (/[^A-Za-z0-9]/.test(pw)) score++
  return score
}

/** Iniciais para avatar fallback. */
export function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('')
}
