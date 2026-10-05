import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { AuthLayout } from '@/components/layout/AuthLayout'
import { Button, Checkbox, Input, Modal, PasswordField, Select, Stepper } from '@/components/ui'
import { IconGoogle } from '@/components/shared/BrandIcons'
import {
  registerStep1Schema,
  registerStep2Schema,
  type RegisterStep1Values,
  type RegisterStep2Values,
} from '@/schemas/auth'
import { useAuth } from '@/hooks/useAuth'
import { useAsync } from '@/hooks/useAsync'
import { api } from '@/services'
import { maskCPF, maskPhone, passwordStrength } from '@/utils/format'
import { useAuthStore } from '@/stores/authStore'

const strengthLabels = ['Muito fraca', 'Fraca', 'Média', 'Boa', 'Forte']
const strengthColors = ['bg-error', 'bg-error', 'bg-warning', 'bg-success', 'bg-success']

const roleOptions = [
  { value: 'CLIENT', label: 'Quero reservar espaços' },
  { value: 'HOST', label: 'Quero anunciar meu espaço' },
  { value: 'BOTH', label: 'Ambos' },
]

export default function Register() {
  const navigate = useNavigate()
  const { register: registerUser, loginWithGoogle } = useAuth()
  const { data: flags } = useAsync(() => api.settings.getFeatureFlags(), [])
  const [step, setStep] = useState<1 | 2>(1)
  const [step1, setStep1] = useState<RegisterStep1Values | null>(null)
  const [termsOpen, setTermsOpen] = useState(false)
  const [googleError, setGoogleError] = useState<string | null>(null)
  const [serverMsg, setServerMsg] = useState<string | null>(null)

  const handleGoogle = async () => {
    setGoogleError(null)
    try {
      await loginWithGoogle() // OAuth: cria a conta se não existir; retorno tratado em /auth/callback
      // No modo mock não há redirect externo: encaminha o cadastro pendente aqui.
      if (useAuthStore.getState().status === 'incomplete') {
        navigate('/completar-cadastro', { replace: true })
      }
    } catch {
      setGoogleError('Não foi possível iniciar o cadastro com Google.')
    }
  }

  return (
    <AuthLayout quote="“Anuncie seu espaço ou encontre o lugar ideal — tudo em um só lugar.”">
      <Stepper className="mb-8" steps={['Seus dados', 'Seu perfil']} current={step - 1} />

      <h1 className="text-3xl font-semibold">Criar conta</h1>
      <p className="mt-2 text-content-muted">
        {step === 1 ? 'Comece com seus dados pessoais.' : 'Quase lá! Conte-nos um pouco sobre você.'}
      </p>

      {step === 1 && flags?.googleLoginEnabled && (
        <>
          <Button variant="secondary" type="button" fullWidth size="lg" className="mt-8" onClick={handleGoogle}>
            <IconGoogle className="h-5 w-5" /> Cadastrar com Google
          </Button>
          {googleError && (
            <p role="alert" className="mt-2 text-sm font-medium text-error">
              {googleError}
            </p>
          )}
          <div className="my-6 flex items-center gap-3 text-sm text-content-muted">
            <span className="h-px flex-1 bg-line" />
            ou preencha seus dados
            <span className="h-px flex-1 bg-line" />
          </div>
        </>
      )}

      {serverMsg && (
        <p role="status" className="mt-4 rounded-input bg-accent-soft px-4 py-3 text-sm font-medium text-accent-strong">
          {serverMsg}
        </p>
      )}

      {step === 1 ? (
        <Step1
          defaults={step1}
          onNext={(values) => {
            setStep1(values)
            setStep(2)
          }}
        />
      ) : (
        <Step2
          onBack={() => setStep(1)}
          onOpenTerms={() => setTermsOpen(true)}
          onSubmit={async (values) => {
            if (!step1) return
            setServerMsg(null)
            try {
              await registerUser({
                name: `${step1.name} ${step1.lastName}`,
                email: step1.email,
                password: step1.password,
                cpf: step1.cpf,
                phone: step1.phone,
                city: values.city,
                state: values.state,
                role: values.role,
              })
              navigate(values.role === 'CLIENT' ? '/' : '/seja-anfitriao', { replace: true })
            } catch (e) {
              // Cobre tanto erros reais quanto o aviso de "confirme seu e-mail"
              // (quando a confirmação de e-mail está ligada no Supabase).
              setServerMsg(e instanceof Error ? e.message : 'Não foi possível criar a conta.')
            }
          }}
        />
      )}

      <p className="mt-8 text-center text-content-muted">
        Já tem conta?{' '}
        <Link to="/entrar" className="font-semibold text-accent underline-offset-4 hover:text-accent-hover hover:underline">
          Entrar
        </Link>
      </p>

      <Modal open={termsOpen} onClose={() => setTermsOpen(false)} title="Termos de Uso e Privacidade">
        <div className="space-y-3 text-sm text-content-muted">
          <p>
            Ao utilizar a plataforma GFespaço, você concorda em fornecer informações verídicas e em
            respeitar as regras de cada espaço reservado. A GFespaço atua como intermediária entre
            locadores e locatários, gerando contratos e processando pagamentos.
          </p>
          <p>
            Seus dados pessoais são tratados conforme a LGPD e utilizados exclusivamente para a
            operação do serviço. Você pode solicitar a exclusão dos seus dados a qualquer momento.
          </p>
          <p className="pt-2">
            Leia os documentos completos:{' '}
            <a href="/termos" target="_blank" rel="noopener" className="font-medium text-accent underline underline-offset-4 hover:text-accent-hover">
              Termos de Uso
            </a>{' '}
            ·{' '}
            <a href="/privacidade" target="_blank" rel="noopener" className="font-medium text-accent underline underline-offset-4 hover:text-accent-hover">
              Política de Privacidade
            </a>
            .
          </p>
        </div>
      </Modal>
    </AuthLayout>
  )
}

function Step1({
  defaults,
  onNext,
}: {
  defaults: RegisterStep1Values | null
  onNext: (v: RegisterStep1Values) => void
}) {
  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<RegisterStep1Values>({
    resolver: zodResolver(registerStep1Schema),
    mode: 'onBlur',
    defaultValues: defaults ?? undefined,
  })

  const pw = watch('password') ?? ''
  const score = passwordStrength(pw)

  return (
    <form onSubmit={handleSubmit(onNext)} className="mt-6 space-y-4" noValidate>
      <div className="grid grid-cols-2 gap-3">
        <Input label="Nome" autoComplete="given-name" error={errors.name?.message} {...register('name')} />
        <Input label="Sobrenome" autoComplete="family-name" error={errors.lastName?.message} {...register('lastName')} />
      </div>
      <Input
        label="CPF"
        placeholder="000.000.000-00"
        inputMode="numeric"
        hint="Usado no contrato de locação."
        error={errors.cpf?.message}
        {...register('cpf', { onChange: (e) => setValue('cpf', maskCPF(e.target.value)) })}
      />
      <Input
        label="Telefone"
        placeholder="(11) 99999-9999"
        type="tel"
        inputMode="numeric"
        autoComplete="tel"
        error={errors.phone?.message}
        {...register('phone', { onChange: (e) => setValue('phone', maskPhone(e.target.value)) })}
      />
      <Input label="E-mail" type="email" inputMode="email" autoComplete="email" error={errors.email?.message} {...register('email')} />
      <div>
        <PasswordField label="Senha" autoComplete="new-password" hint="Mínimo de 8 caracteres." error={errors.password?.message} {...register('password')} />
        {pw && (
          <div className="mt-1.5 flex items-center gap-2">
            <div className="flex flex-1 gap-1">
              {[0, 1, 2, 3].map((i) => (
                <span
                  key={i}
                  className={`h-1 flex-1 rounded-full ${i < score ? strengthColors[score] : 'bg-line'}`}
                />
              ))}
            </div>
            <span className="text-xs font-semibold text-content-muted" aria-live="polite">
              Força: {strengthLabels[score]}
            </span>
          </div>
        )}
      </div>
      <PasswordField
        label="Confirmar senha"
        autoComplete="new-password"
        error={errors.confirmPassword?.message}
        {...register('confirmPassword')}
      />
      <Button type="submit" fullWidth size="lg">
        Continuar
      </Button>
    </form>
  )
}

function Step2({
  onBack,
  onSubmit,
  onOpenTerms,
}: {
  onBack: () => void
  onSubmit: (v: RegisterStep2Values) => Promise<void>
  onOpenTerms: () => void
}) {
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterStep2Values>({
    resolver: zodResolver(registerStep2Schema),
    mode: 'onBlur',
    defaultValues: { role: 'CLIENT' },
  })

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4" noValidate>
      <div className="grid grid-cols-[1fr_120px] gap-3">
        <Input label="Cidade" autoComplete="address-level2" error={errors.city?.message} {...register('city')} />
        <Input label="Estado" placeholder="SP" maxLength={2} autoComplete="address-level1" error={errors.state?.message} {...register('state')} />
      </div>
      <Select
        label="Como você quer usar a GFespaço?"
        options={roleOptions}
        error={errors.role?.message}
        {...register('role')}
      />
      <div>
        <Checkbox
          label={
            <span>
              Li e aceito os{' '}
              <button type="button" onClick={onOpenTerms} className="font-medium text-accent underline underline-offset-4 hover:text-accent-hover">
                Termos de Uso e a Política de Privacidade
              </button>
            </span>
          }
          {...register('acceptTerms')}
        />
        {errors.acceptTerms && (
          <p role="alert" className="ml-[30px] mt-1 text-sm font-medium text-error">
            {errors.acceptTerms.message}
          </p>
        )}
      </div>
      <div className="flex gap-3">
        <Button type="button" variant="ghost" onClick={onBack} className="flex-1">
          Voltar
        </Button>
        <Button type="submit" loading={isSubmitting} className="flex-1">
          Criar conta
        </Button>
      </div>
    </form>
  )
}
