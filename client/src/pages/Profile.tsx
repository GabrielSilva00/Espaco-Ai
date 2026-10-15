import { useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Camera, Heart, KeyRound, LayoutDashboard, Loader2, LogOut, ShieldCheck, Sparkles, UserRound } from 'lucide-react'
import { Alert, Avatar, Button, Card, ErrorState, Input, LinkButton, Modal, PasswordField, SpaceCardSkeleton, Tabs, toast } from '@/components/ui'
import { deleteAccount } from '@/lib/account'
import { EmptyState } from '@/components/shared/EmptyState'
import { EmailVerificationCard } from '@/components/shared/EmailVerificationCard'
import { SpaceCard } from '@/components/cards/SpaceCard'
import { useAuth } from '@/hooks/useAuth'
import { useAsync } from '@/hooks/useAsync'
import { useFavoritesStore } from '@/stores/favoritesStore'
import { api } from '@/services'
import { IconGoogle } from '@/components/shared/BrandIcons'
import { isValidCPF, maskCPF, maskPhone } from '@/utils/format'

const TABS = [
  { value: 'favoritos', label: 'Favoritos' },
  { value: 'dados', label: 'Meus dados' },
  { value: 'seguranca', label: 'Segurança' },
]

export default function Profile() {
  const { user, isHost, isAdmin, updateProfile, logout } = useAuth()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const avatarInputRef = useRef<HTMLInputElement>(null)
  const tab = params.get('tab') ?? 'favoritos'
  const [avatarBusy, setAvatarBusy] = useState(false)

  if (!user) return null

  const changeAvatar = async (file: File | undefined) => {
    if (!file) return
    setAvatarBusy(true)
    try {
      // Sobe a imagem para o Storage e salva a URL pública (persiste após recarregar).
      const url = await api.spaces.uploadPhoto(file)
      await updateProfile({ avatar: url })
      toast.success('Foto atualizada')
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Não foi possível enviar a foto.')
    } finally {
      setAvatarBusy(false)
    }
  }

  return (
    <div className="container-page py-6 sm:py-8">
      <div className="flex flex-col items-start gap-5 sm:flex-row sm:items-center">
        <div className="relative">
          <Avatar name={user.name} src={user.avatar} size="xl" />
          <button
            type="button"
            onClick={() => avatarInputRef.current?.click()}
            disabled={avatarBusy}
            aria-label="Alterar foto de perfil"
            className="pressable absolute -bottom-1 -right-1 flex h-9 w-9 items-center justify-center rounded-full border border-line bg-white text-content hover:bg-surface-alt disabled:text-disabled-fg"
          >
            {avatarBusy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Camera className="h-4 w-4" aria-hidden />}
          </button>
          <input
            ref={avatarInputRef}
            type="file"
            accept="image/*"
            aria-label="Enviar nova foto de perfil"
            className="hidden"
            onChange={(e) => {
              void changeAvatar(e.target.files?.[0])
              e.target.value = ''
            }}
          />
        </div>
        <div className="flex-1">
          <h1 className="text-2xl font-semibold sm:text-3xl">{user.name}</h1>
          <p className="text-content-muted">
            {user.email}
            {user.city ? ` · ${user.city}, ${user.state}` : ''}
          </p>
        </div>
        {isAdmin ? (
          <div className="flex flex-wrap gap-2">
            <LinkButton to="/admin/contato" variant="secondary">
                <ShieldCheck className="h-4 w-4" /> Painel do desenvolvedor
              </LinkButton>
            <Button
              variant="ghost"
              onClick={async () => { await logout(); navigate('/') }}
            >
              <LogOut className="h-4 w-4" /> Sair
            </Button>
          </div>
        ) : isHost ? (
          <div className="flex flex-wrap gap-2">
            <LinkButton to="/anfitriao/painel" variant="secondary">
                <LayoutDashboard className="h-4 w-4" /> Painel do anfitrião
              </LinkButton>
            <Button
              variant="ghost"
              onClick={async () => { await logout(); navigate('/') }}
            >
              <LogOut className="h-4 w-4" /> Sair
            </Button>
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            <LinkButton to="/seja-anfitriao">
                <Sparkles className="h-4 w-4" /> Torne-se anfitrião
              </LinkButton>
            <Button
              variant="ghost"
              onClick={async () => { await logout(); navigate('/') }}
            >
              <LogOut className="h-4 w-4" /> Sair
            </Button>
          </div>
        )}
      </div>

      {!user.emailVerified && (
        <div className="mt-6">
          <EmailVerificationCard reason="Seu e-mail ainda não foi confirmado. Confirme para poder reservar espaços." />
        </div>
      )}

      <Tabs label="Seções do perfil" tabs={TABS} active={tab} onChange={(v) => setParams({ tab: v })} className="mt-8" />

      <div className="mt-6">
        {tab === 'favoritos' && <FavoritosTab />}
        {tab === 'dados' && <DadosTab />}
        {tab === 'seguranca' && <SegurancaTab />}
      </div>
    </div>
  )
}

function FavoritosTab() {
  const { user } = useAuth()
  const favoriteIds = useFavoritesStore((s) => s.ids)
  const { data, loading, error, reload } = useAsync(
    () => (user ? api.favorites.list(user.id) : Promise.resolve([])),
    // Recarrega quando o usuário favorita/desfavorita em outro lugar da página.
    [user?.id, favoriteIds.length],
  )
  if (loading && !data)
    return (
      <div className="grid gap-x-6 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
        <SpaceCardSkeleton />
        <SpaceCardSkeleton />
        <SpaceCardSkeleton />
      </div>
    )
  if (error) return <ErrorState onRetry={reload} />
  if (!data?.length) {
    return (
      <EmptyState
        icon={Heart}
        title="Nenhum favorito ainda"
        description="Toque no coração de um espaço para guardá-lo aqui."
        action={<LinkButton to="/buscar" variant="secondary">Explorar espaços</LinkButton>}
      />
    )
  }
  return (
    <div className="grid gap-x-6 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
      {data.map((s) => (
        <SpaceCard key={s.id} space={s} />
      ))}
    </div>
  )
}

function DadosTab() {
  const { user, updateProfile } = useAuth()
  const [form, setForm] = useState({
    name: user?.name ?? '',
    email: user?.email ?? '',
    cpf: user?.cpf ?? '',
    phone: user?.phone ?? '',
    city: user?.city ?? '',
    state: user?.state ?? '',
  })
  const [saving, setSaving] = useState(false)

  const [cpfError, setCpfError] = useState<string | null>(null)

  const save = async (e: React.FormEvent) => {
    e.preventDefault()
    setCpfError(null)
    if (form.cpf && !isValidCPF(form.cpf)) {
      setCpfError('CPF inválido')
      return
    }
    setSaving(true)
    try {
      await updateProfile(form)
      toast.success('Dados atualizados')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Não foi possível salvar.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={save} className="max-w-2xl">
      <Card
        title={
          <span className="flex items-center gap-2">
            <UserRound className="h-5 w-5 text-content-muted" aria-hidden /> Informações pessoais
          </span>
        }
        description="Usadas nas suas reservas e nos contratos."
      >

        <div className="space-y-4">
          <Input label="Nome completo" autoComplete="name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="E-mail" type="email" autoComplete="email" inputMode="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            <Input
              label="CPF"
              placeholder="000.000.000-00"
              inputMode="numeric"
              autoComplete="off"
              error={cpfError ?? undefined}
              value={form.cpf}
              onChange={(e) => setForm({ ...form, cpf: maskCPF(e.target.value) })}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Telefone" type="tel" autoComplete="tel" inputMode="numeric" placeholder="(00) 00000-0000" value={form.phone} onChange={(e) => setForm({ ...form, phone: maskPhone(e.target.value) })} />
            <div className="grid grid-cols-[1fr_96px] gap-3">
              <Input label="Cidade" autoComplete="address-level2" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
              <Input label="Estado" autoComplete="address-level1" maxLength={2} value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} />
            </div>
          </div>
        </div>

        <div className="mt-6 border-t border-line pt-5">
          <Button type="submit" loading={saving}>Salvar alterações</Button>
        </div>
      </Card>
    </form>
  )
}

function SegurancaTab() {
  const navigate = useNavigate()
  const { logout } = useAuth()
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Alterar senha
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [confirm, setConfirm] = useState('')
  const [savingPwd, setSavingPwd] = useState(false)
  const [pwdMsg, setPwdMsg] = useState<{ tone: 'success' | 'error'; text: string } | null>(null)
  // Conta criada pelo Google não tem senha própria: no lugar do formulário, um aviso
  const { data: hasPassword } = useAsync(() => api.auth.hasPassword(), [])

  const handleDelete = async () => {
    setDeleting(true)
    setError(null)
    try {
      await deleteAccount()
      await logout()
      navigate('/', { replace: true })
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível excluir a conta')
      setDeleting(false)
    }
  }

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    setPwdMsg(null)
    if (next.length < 8) {
      setPwdMsg({ tone: 'error', text: 'A nova senha deve ter ao menos 8 caracteres.' })
      return
    }
    if (next !== confirm) {
      setPwdMsg({ tone: 'error', text: 'A confirmação não corresponde à nova senha.' })
      return
    }
    setSavingPwd(true)
    try {
      await api.auth.changePassword(current, next)
      toast.success('Senha alterada com sucesso')
      setCurrent('')
      setNext('')
      setConfirm('')
    } catch (err) {
      setPwdMsg({ tone: 'error', text: err instanceof Error ? err.message : 'Não foi possível alterar a senha.' })
    } finally {
      setSavingPwd(false)
    }
  }

  return (
    <div className="max-w-2xl space-y-6">
      {hasPassword === false ? (
        <Card
          title={
            <span className="flex items-center gap-2">
              <IconGoogle className="h-5 w-5" /> Acesso pelo Google
            </span>
          }
          description="Sua conta entra com o Google, então não há senha da GFespaço para trocar. Para mudar a senha, altere a da sua conta Google."
        />
      ) : hasPassword && (
      <form onSubmit={changePassword}>
        <Card
          title={
            <span className="flex items-center gap-2">
              <KeyRound className="h-5 w-5 text-content-muted" aria-hidden /> Alterar senha
            </span>
          }
          description="Use ao menos 8 caracteres."
        >
          <div className="space-y-4">
            <PasswordField label="Senha atual" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} />
            <div className="grid gap-4 sm:grid-cols-2">
              <PasswordField label="Nova senha" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} />
              <PasswordField label="Confirmar nova senha" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
            </div>
            {pwdMsg && <Alert tone={pwdMsg.tone}>{pwdMsg.text}</Alert>}
          </div>
          <div className="mt-6 border-t border-line pt-5">
            <Button type="submit" loading={savingPwd}>Atualizar senha</Button>
          </div>
        </Card>
      </form>
      )}

      {/* Zona de perigo — exclusão de conta (LGPD) */}
      <section className="rounded-card border border-error/30 bg-error-soft p-5 sm:p-6">
        <h2 className="mb-1 text-lg font-semibold text-error">Excluir minha conta</h2>
        <p className="mb-3 text-sm text-content-muted">
          Seus dados pessoais serão anonimizados e o acesso será bloqueado. Registros exigidos por
          lei (contratos e transações) são mantidos de forma anonimizada. Esta ação é irreversível.
        </p>
        <Button variant="danger" onClick={() => setConfirmOpen(true)}>
          Excluir conta
        </Button>
      </section>

      <Modal open={confirmOpen} onClose={() => setConfirmOpen(false)} title="Excluir conta">
        <p className="text-content-muted">
          Tem certeza? Esta ação é irreversível: seus dados pessoais serão anonimizados e você não
          poderá mais acessar esta conta.
        </p>
        {error && <Alert tone="error" className="mt-4">{error}</Alert>}
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="ghost" onClick={() => setConfirmOpen(false)} disabled={deleting}>
            Cancelar
          </Button>
          <Button variant="danger" loading={deleting} onClick={handleDelete}>
            Excluir definitivamente
          </Button>
        </div>
      </Modal>
    </div>
  )
}
