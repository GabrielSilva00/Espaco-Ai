import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Mail, Lock } from 'lucide-react'
import { AuthLayout } from '@/components/layout/AuthLayout'
import { Button, Checkbox, Input } from '@/components/ui'
import { loginSchema, type LoginValues } from '@/schemas/auth'
import { useAuth } from '@/hooks/useAuth'
import { useAsync } from '@/hooks/useAsync'
import { api } from '@/services'
import { isHostRole, useAuthStore } from '@/stores/authStore'

interface LocationState {
  from?: { pathname: string }
}

export default function Login() {
  const navigate = useNavigate()
  const location = useLocation()
  const { login, loginWithGoogle } = useAuth()
  const { data: flags } = useAsync(() => api.settings.getFeatureFlags(), [])
  const [serverError, setServerError] = useState<string | null>(null)

  // O retorno do OAuth cai nesta página; quando falha, o Supabase devolve o erro
  // na query ou no fragmento da URL. Sem ler isso, a falha some sem explicação.
  useEffect(() => {
    const query = new URLSearchParams(location.search)
    const hash = new URLSearchParams(location.hash.replace(/^#/, ''))
    const description = query.get('error_description') ?? hash.get('error_description')
    const code = query.get('error') ?? hash.get('error')
    if (!description && !code) return
    setServerError(description ?? `Falha no login social (${code}).`)
    // Limpa a URL para o erro não ressurgir em navegações seguintes.
    navigate('/entrar', { replace: true })
  }, [location.search, location.hash, navigate])

  const handleGoogle = async () => {
    setServerError(null)
    try {
      await loginWithGoogle() // redireciona para o Google; o retorno é tratado em /auth/callback
      // No modo mock não há redirect externo: encaminha o cadastro pendente aqui.
      if (useAuthStore.getState().status === 'incomplete') {
        navigate('/completar-cadastro', { replace: true })
      }
    } catch {
      setServerError('Não foi possível iniciar o login com Google.')
    }
  }

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({ resolver: zodResolver(loginSchema), mode: 'onBlur' })

  const onSubmit = async (values: LoginValues) => {
    setServerError(null)
    try {
      await login({ email: values.email, password: values.password })
      const dest = (location.state as LocationState | null)?.from?.pathname ?? '/'
      // Não leva um cliente para a área do anfitrião (o guard `requireHost`
      // rebateria para /seja-anfitriao). Nesse caso, cai na home.
      const u = useAuthStore.getState().user
      const safeDest = !isHostRole(u) && dest.startsWith('/anfitriao') ? '/' : dest
      navigate(safeDest, { replace: true })
    } catch {
      setServerError('Não foi possível entrar. Verifique suas credenciais.')
    }
  }

  return (
    <AuthLayout>
      <h1 className="text-3xl">Bem-vindo de volta</h1>
      <p className="mt-2 text-content-muted">Entre para gerenciar suas reservas e mensagens.</p>

      <form onSubmit={handleSubmit(onSubmit)} className="mt-8 space-y-4" noValidate>
        <Input
          label="E-mail"
          type="email"
          placeholder="voce@email.com"
          leftIcon={<Mail className="h-4 w-4" />}
          error={errors.email?.message}
          {...register('email')}
        />
        <Input
          label="Senha"
          type="password"
          placeholder="••••••••"
          leftIcon={<Lock className="h-4 w-4" />}
          error={errors.password?.message}
          {...register('password')}
        />
        <div className="flex items-center justify-between">
          <Checkbox label="Lembrar-me" {...register('remember')} />
          <Link to="/esqueci-senha" className="text-sm font-medium text-primary hover:text-accent">
            Esqueci a senha
          </Link>
        </div>

        {serverError && (
          <p className="rounded-input bg-error/10 px-3 py-2 text-sm text-error">{serverError}</p>
        )}

        <Button type="submit" fullWidth size="lg" loading={isSubmitting}>
          Entrar
        </Button>
      </form>

      {(flags?.googleLoginEnabled || flags?.appleLoginEnabled) && (
        <>
          <Divider />
          <div className={`grid gap-3 ${flags?.googleLoginEnabled && flags?.appleLoginEnabled ? 'grid-cols-2' : 'grid-cols-1'}`}>
            {flags?.googleLoginEnabled && (
              <Button variant="secondary" type="button" onClick={handleGoogle}>
                Google
              </Button>
            )}
            {flags?.appleLoginEnabled && (
              <Button variant="secondary" type="button" disabled>
                Apple
              </Button>
            )}
          </div>
        </>
      )}

      <p className="mt-6 text-center text-sm text-content-muted">
        Não tem conta?{' '}
        <Link to="/cadastrar" className="font-medium text-primary hover:text-accent">
          Cadastre-se
        </Link>
      </p>
    </AuthLayout>
  )
}

function Divider() {
  return (
    <div className="my-6 flex items-center gap-3 text-xs text-content-muted">
      <span className="h-px flex-1 bg-line" />
      ou continue com
      <span className="h-px flex-1 bg-line" />
    </div>
  )
}
