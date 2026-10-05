import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Mail } from 'lucide-react'
import { Button, Checkbox, Input, PasswordField } from '@/components/ui'
import { IconGoogle } from '@/components/shared/BrandIcons'
import { AuthSwitch } from '@/components/shared/AuthSwitch'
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
  const { login, loginWithGoogle, needsProfile } = useAuth()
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
    <>
      <AuthSwitch active="entrar" />

      <h1 className="sr-only">Entrar na GFespaço</h1>

      {/* Login social anterior sem cadastro concluído: só um atalho, não um desvio forçado */}
      {needsProfile && (
        <p className="mt-6 rounded-input bg-accent-soft px-4 py-3 text-sm text-content">
          Você tem um cadastro com Google pendente.{' '}
          <Link to="/completar-cadastro" className="font-semibold text-accent underline-offset-4 hover:underline">
            Continuar cadastro
          </Link>{' '}
          ou entre com outra conta abaixo.
        </p>
      )}

      {flags?.googleLoginEnabled && (
        <>
          <Button variant="secondary" type="button" fullWidth size="lg" className="mt-7" onClick={handleGoogle}>
            <IconGoogle className="h-5 w-5" /> Continuar com Google
          </Button>
          <Divider />
        </>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className={flags?.googleLoginEnabled ? 'space-y-4' : 'mt-7 space-y-4'} noValidate>
        <Input
          label="E-mail"
          type="email"
          inputMode="email"
          autoComplete="email"
          placeholder="voce@email.com"
          leftIcon={<Mail className="h-4 w-4" />}
          error={errors.email?.message}
          {...register('email')}
        />
        <div>
          <PasswordField
            label="Senha"
            autoComplete="current-password"
            error={errors.password?.message}
            {...register('password')}
          />
          <div className="mt-2 flex items-center justify-between">
            <Checkbox label="Manter conectado" {...register('remember')} />
            <Link to="/esqueci-senha" className="text-sm font-semibold text-accent underline-offset-4 hover:underline">
              Esqueci a senha
            </Link>
          </div>
        </div>

        {serverError && (
          <p role="alert" className="rounded-input bg-error-soft px-4 py-3 text-sm font-medium text-error">
            {serverError}
          </p>
        )}

        <Button type="submit" fullWidth size="lg" loading={isSubmitting}>
          Entrar
        </Button>
      </form>

      <p className="mt-6 text-center text-xs leading-relaxed text-content-muted">
        Ao continuar, você concorda com os{' '}
        <Link to="/termos" className="font-semibold underline underline-offset-2 hover:text-content">
          Termos de uso
        </Link>{' '}
        e a{' '}
        <Link to="/privacidade" className="font-semibold underline underline-offset-2 hover:text-content">
          Política de privacidade
        </Link>
        .
      </p>
    </>
  )
}

function Divider() {
  return (
    <div className="my-6 flex items-center gap-3 text-sm text-content-muted">
      <span className="h-px flex-1 bg-line" />
      ou com e-mail
      <span className="h-px flex-1 bg-line" />
    </div>
  )
}
