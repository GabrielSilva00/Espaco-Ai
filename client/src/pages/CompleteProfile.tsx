import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { AuthLayout } from '@/components/layout/AuthLayout'
import { Button, Checkbox, Input, Modal, Select } from '@/components/ui'
import { completeProfileSchema, type CompleteProfileValues } from '@/schemas/auth'
import { useAuth } from '@/hooks/useAuth'
import { maskCPF, maskPhone } from '@/utils/format'

const roleOptions = [
  { value: 'CLIENT', label: 'Quero reservar espaços' },
  { value: 'HOST', label: 'Quero anunciar meu espaço' },
  { value: 'BOTH', label: 'Ambos' },
]

export default function CompleteProfile() {
  const navigate = useNavigate()
  const { completeProfile, logout } = useAuth()
  const [termsOpen, setTermsOpen] = useState(false)
  const [serverError, setServerError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<CompleteProfileValues>({
    resolver: zodResolver(completeProfileSchema),
    mode: 'onBlur',
    defaultValues: { role: 'CLIENT' },
  })

  const onSubmit = async (values: CompleteProfileValues) => {
    setServerError(null)
    try {
      await completeProfile({
        cpf: values.cpf,
        phone: values.phone,
        city: values.city,
        state: values.state,
        role: values.role,
      })
      navigate(values.role === 'CLIENT' ? '/' : '/seja-anfitriao', { replace: true })
    } catch (e) {
      // Mostra o motivo real (ex.: CPF já cadastrado); genérico só sem mensagem
      setServerError(e instanceof Error && e.message ? e.message : 'Não foi possível concluir o cadastro. Tente novamente.')
    }
  }

  // Sessão do Google errada (ou de um login anterior): sai e volta ao login.
  const useAnotherAccount = async () => {
    await logout()
    navigate('/entrar', { replace: true })
  }

  return (
    <AuthLayout quote="“Falta pouco para você aproveitar a GFespaço por completo.”">
      <h1 className="text-3xl font-semibold">Completar cadastro</h1>
      <p className="mt-2 text-content-muted">
        Sua conta do Google foi conectada. Precisamos de mais alguns dados para finalizar.
      </p>

      <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4" noValidate>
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
        <div className="grid grid-cols-[1fr_120px] gap-3">
          <Input label="Cidade" error={errors.city?.message} {...register('city')} />
          <Input
            label="Estado"
            placeholder="SP"
            maxLength={2}
            error={errors.state?.message}
            {...register('state')}
          />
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
                <button
                  type="button"
                  onClick={() => setTermsOpen(true)}
                  className="font-medium text-accent underline underline-offset-4 hover:text-accent-hover"
                >
                  Termos de Uso e a Política de Privacidade
                </button>
              </span>
            }
            {...register('acceptTerms')}
          />
          {errors.acceptTerms && <p role="alert" className="mt-1 text-sm font-medium text-error">{errors.acceptTerms.message}</p>}
        </div>

        {serverError && (
          <p role="alert" className="rounded-input bg-error-soft px-4 py-3 text-sm font-medium text-error">{serverError}</p>
        )}

        <Button type="submit" fullWidth size="lg" loading={isSubmitting}>
          Concluir cadastro
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-content-muted">
        Não é a conta certa?{' '}
        <button
          type="button"
          onClick={useAnotherAccount}
          className="font-semibold text-accent underline-offset-4 hover:underline"
        >
          Entrar com outra conta
        </button>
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
