import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { AuthLayout } from '@/components/layout/AuthLayout'
import { Button, Checkbox, Input, Modal, Select } from '@/components/ui'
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
const strengthColors = ['bg-error', 'bg-error', 'bg-accent', 'bg-success', 'bg-success']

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
      <div className="mb-6 flex items-center gap-2 text-sm">
        <StepDot active={step >= 1} label="Dados pessoais" n={1} />
        <span className="h-px flex-1 bg-line" />
        <StepDot active={step >= 2} label="Perfil" n={2} />
      </div>

      <h1 className="text-3xl">Criar conta</h1>
      <p className="mt-2 text-content-muted">
        {step === 1 ? 'Comece com seus dados pessoais.' : 'Quase lá! Conte-nos um pouco sobre você.'}
      </p>

      {step === 1 && flags?.googleLoginEnabled && (
        <>
          <Button variant="secondary" type="button" fullWidth className="mt-6" onClick={handleGoogle}>
            Cadastrar com Google
          </Button>
          {googleError && <p className="mt-2 text-xs text-error">{googleError}</p>}
          <div className="my-6 flex items-center gap-3 text-xs text-content-muted">
            <span className="h-px flex-1 bg-line" />
            ou preencha seus dados
            <span className="h-px flex-1 bg-line" />
          </div>
        </>
      )}

      {serverMsg && (
        <p className="mt-4 rounded-input border border-line bg-surface-alt px-3 py-2 text-sm text-content">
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

      <p className="mt-6 text-center text-sm text-content-muted">
        Já tem conta?{' '}
        <Link to="/entrar" className="font-medium text-primary hover:text-accent">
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
            <a href="/termos" target="_blank" rel="noopener" className="font-medium text-primary underline">
              Termos de Uso
            </a>{' '}
            ·{' '}
            <a href="/privacidade" target="_blank" rel="noopener" className="font-medium text-primary underline">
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
        <Input label="Nome" error={errors.name?.message} {...register('name')} />
        <Input label="Sobrenome" error={errors.lastName?.message} {...register('lastName')} />
      </div>
      <Input
        label="CPF"
        placeholder="000.000.000-00"
        error={errors.cpf?.message}
        {...register('cpf', { onChange: (e) => setValue('cpf', maskCPF(e.target.value)) })}
      />
      <Input
        label="Telefone"
        placeholder="(11) 99999-9999"
        error={errors.phone?.message}
        {...register('phone', { onChange: (e) => setValue('phone', maskPhone(e.target.value)) })}
      />
      <Input label="E-mail" type="email" error={errors.email?.message} {...register('email')} />
      <div>
        <Input label="Senha" type="password" error={errors.password?.message} {...register('password')} />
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
            <span className="text-xs text-content-muted">{strengthLabels[score]}</span>
          </div>
        )}
      </div>
      <Input
        label="Confirmar senha"
        type="password"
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
        <Input label="Cidade" error={errors.city?.message} {...register('city')} />
        <Input label="Estado" placeholder="SP" maxLength={2} error={errors.state?.message} {...register('state')} />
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
              <button type="button" onClick={onOpenTerms} className="font-medium text-primary underline">
                Termos de Uso e a Política de Privacidade
              </button>
            </span>
          }
          {...register('acceptTerms')}
        />
        {errors.acceptTerms && <p className="mt-1 text-xs text-error">{errors.acceptTerms.message}</p>}
      </div>
      <div className="flex gap-3">
        <Button type="button" variant="secondary" onClick={onBack} className="flex-1">
          Voltar
        </Button>
        <Button type="submit" loading={isSubmitting} className="flex-1">
          Criar conta
        </Button>
      </div>
    </form>
  )
}

function StepDot({ active, label, n }: { active: boolean; label: string; n: number }) {
  return (
    <span className="flex items-center gap-2">
      <span
        className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-medium ${
          active ? 'bg-primary text-white' : 'bg-surface-alt text-content-muted'
        }`}
      >
        {n}
      </span>
      <span className={active ? 'font-medium text-content' : 'text-content-muted'}>{label}</span>
    </span>
  )
}
