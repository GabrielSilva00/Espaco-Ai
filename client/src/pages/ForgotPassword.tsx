import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Mail, MailCheck } from 'lucide-react'
import { AuthLayout } from '@/components/layout/AuthLayout'
import { Button, Input, LinkButton } from '@/components/ui'
import { forgotSchema, type ForgotValues } from '@/schemas/auth'
import { api } from '@/services'

export default function ForgotPassword() {
  const [sent, setSent] = useState(false)
  const {
    register,
    handleSubmit,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm<ForgotValues>({ resolver: zodResolver(forgotSchema), mode: 'onBlur' })

  const [error, setError] = useState<string | null>(null)
  const onSubmit = async (values: ForgotValues) => {
    setError(null)
    try {
      await api.auth.requestPasswordReset(values.email)
      setSent(true)
    } catch {
      setError('Não foi possível enviar o link agora. Tente novamente em instantes.')
    }
  }

  if (sent) {
    return (
      <AuthLayout>
        <div className="flex flex-col items-center text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-success-soft text-success">
            <MailCheck className="h-6 w-6" />
          </span>
          <h1 className="mt-4 text-2xl font-semibold">Verifique seu e-mail</h1>
          <p className="mt-2 text-content-muted">
            Enviamos um link de recuperação para <strong>{getValues('email')}</strong>. O link expira
            em 30 minutos.
          </p>
          <LinkButton to="/entrar" className="mt-6">Voltar para o login</LinkButton>
        </div>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout>
      <h1 className="text-3xl font-semibold">Recuperar senha</h1>
      <p className="mt-2 text-content-muted">
        Informe o e-mail cadastrado e enviaremos um link para redefinir sua senha.
      </p>
      <form onSubmit={handleSubmit(onSubmit)} className="mt-8 space-y-4" noValidate>
        <Input
          label="E-mail"
          type="email"
          placeholder="voce@email.com"
          leftIcon={<Mail className="h-4 w-4" />}
          error={errors.email?.message}
          inputMode="email"
          autoComplete="email"
          {...register('email')}
        />
        {error && (
          <p role="alert" className="rounded-input bg-error-soft px-4 py-3 text-sm font-medium text-error">
            {error}
          </p>
        )}
        <Button type="submit" fullWidth size="lg" loading={isSubmitting}>
          Enviar link de recuperação
        </Button>
      </form>
      <p className="mt-6 text-center text-sm text-content-muted">
        Lembrou a senha?{' '}
        <Link to="/entrar" className="font-medium text-accent underline-offset-4 hover:text-accent-hover hover:underline">
          Entrar
        </Link>
      </p>
    </AuthLayout>
  )
}
