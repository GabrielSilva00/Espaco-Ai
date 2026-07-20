import { useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { CalendarX, Camera, Heart, KeyRound, LayoutDashboard, LogOut, ShieldCheck, Sparkles, UserRound } from 'lucide-react'
import type { Booking, CancellationPolicy, Space } from '@/types'
import { Avatar, Button, Input, Modal, Tabs } from '@/components/ui'
import { deleteAccount } from '@/lib/account'
import { EmptyState } from '@/components/shared/EmptyState'
import { BookingCard } from '@/components/cards/BookingCard'
import { BookingDetailsModal } from '@/components/host/BookingDetailsModal'
import { SpaceCard } from '@/components/cards/SpaceCard'
import { useAuth } from '@/hooks/useAuth'
import { useAsync } from '@/hooks/useAsync'
import { useFavoritesStore } from '@/stores/favoritesStore'
import { api } from '@/services'
import { computeRefund, refundExplanation } from '@/utils/cancellation'
import { formatBRL, formatLongDate, isValidCPF, maskCPF, maskPhone } from '@/utils/format'

const TABS = [
  { value: 'reservas', label: 'Minhas reservas' },
  { value: 'favoritos', label: 'Favoritos' },
  { value: 'dados', label: 'Meus dados' },
  { value: 'seguranca', label: 'Segurança' },
]

export default function Profile() {
  const { user, isHost, isAdmin, updateProfile, logout } = useAuth()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const avatarInputRef = useRef<HTMLInputElement>(null)
  const tab = params.get('tab') ?? 'reservas'

  if (!user) return null

  const [avatarBusy, setAvatarBusy] = useState(false)
  const changeAvatar = async (file: File | undefined) => {
    if (!file) return
    setAvatarBusy(true)
    try {
      // Sobe a imagem para o Storage e salva a URL pública (persiste após recarregar).
      const url = await api.spaces.uploadPhoto(file)
      await updateProfile({ avatar: url })
    } finally {
      setAvatarBusy(false)
    }
  }

  return (
    <div className="container-page py-8">
      <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
        <div className="relative">
          <Avatar name={user.name} src={user.avatar} size="xl" />
          <button
            type="button"
            onClick={() => avatarInputRef.current?.click()}
            disabled={avatarBusy}
            aria-label="Alterar foto de perfil"
            className="absolute -bottom-1 -right-1 flex h-8 w-8 items-center justify-center rounded-full border border-line bg-white text-content shadow-lift hover:bg-surface-alt disabled:opacity-60"
          >
            {avatarBusy ? <Sparkles className="h-4 w-4 animate-pulse" /> : <Camera className="h-4 w-4" />}
          </button>
          <input
            ref={avatarInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              void changeAvatar(e.target.files?.[0])
              e.target.value = ''
            }}
          />
        </div>
        <div className="flex-1">
          <h1 className="text-2xl">{user.name}</h1>
          <p className="text-content-muted">
            {user.email} · {user.city}, {user.state}
          </p>
        </div>
        {isAdmin ? (
          <div className="flex gap-2">
            <Link to="/admin/contato">
              <Button variant="secondary">
                <ShieldCheck className="h-4 w-4" /> Painel do desenvolvedor
              </Button>
            </Link>
            <Button
              variant="ghost"
              onClick={async () => { await logout(); navigate('/') }}
            >
              <LogOut className="h-4 w-4" /> Sair
            </Button>
          </div>
        ) : isHost ? (
          <div className="flex gap-2">
            <Link to="/anfitriao/painel">
              <Button variant="secondary">
                <LayoutDashboard className="h-4 w-4" /> Painel do anfitrião
              </Button>
            </Link>
            <Button
              variant="ghost"
              onClick={async () => { await logout(); navigate('/') }}
            >
              <LogOut className="h-4 w-4" /> Sair
            </Button>
          </div>
        ) : (
          <div className="flex gap-2">
            <Link to="/seja-anfitriao">
              <Button>
                <Sparkles className="h-4 w-4" /> Torne-se anfitrião
              </Button>
            </Link>
            <Button
              variant="ghost"
              onClick={async () => { await logout(); navigate('/') }}
            >
              <LogOut className="h-4 w-4" /> Sair
            </Button>
          </div>
        )}
      </div>

      <Tabs tabs={TABS} active={tab} onChange={(v) => setParams({ tab: v })} className="mt-6" />

      <div className="mt-6">
        {tab === 'reservas' && <ReservasTab userId={user.id} />}
        {tab === 'favoritos' && <FavoritosTab />}
        {tab === 'dados' && <DadosTab />}
        {tab === 'seguranca' && <SegurancaTab />}
      </div>
    </div>
  )
}

function ReservasTab({ userId }: { userId: string }) {
  const { user } = useAuth()
  const [selected, setSelected] = useState<{ booking: Booking; space: Space } | null>(null)
  const [cancelTarget, setCancelTarget] = useState<{
    booking: Booking
    space: Space
    policy: CancellationPolicy
  } | null>(null)
  const [cancelling, setCancelling] = useState(false)
  const [cancelDone, setCancelDone] = useState<string | null>(null)
  const { data, loading, reload } = useAsync(async () => {
    const bookings = await api.bookings.byUser(userId)
    const spaces = await Promise.all(bookings.map((b) => api.spaces.getById(b.spaceId)))
    return bookings.map((b, i) => ({ booking: b, space: spaces[i]! })).filter((x) => x.space)
  }, [userId])

  const openCancel = async (x: { booking: Booking; space: Space }) => {
    setCancelDone(null)
    let policy: CancellationPolicy = 'MODERATE'
    if (x.booking.contractId) {
      const contract = await api.contracts.getById(x.booking.contractId)
      if (contract) policy = contract.cancellationPolicy
    }
    setCancelTarget({ ...x, policy })
  }

  const confirmCancel = async () => {
    if (!cancelTarget) return
    setCancelling(true)
    try {
      const { refund } = await api.bookings.cancel(cancelTarget.booking.id)
      setCancelTarget(null)
      setCancelDone(
        refund > 0
          ? `Reserva cancelada. Reembolso de ${formatBRL(refund)} será processado.`
          : 'Reserva cancelada.',
      )
      reload()
    } finally {
      setCancelling(false)
    }
  }

  if (loading) return <p className="text-content-muted">Carregando reservas…</p>
  if (!data?.length) {
    return (
      <EmptyState
        icon={CalendarX}
        title="Você ainda não tem reservas"
        description="Encontre o espaço perfeito para o seu próximo evento."
        action={
          <Link to="/buscar">
            <Button>Buscar espaços</Button>
          </Link>
        }
      />
    )
  }

  const upcoming = data.filter((x) => ['PENDING', 'CONFIRMED'].includes(x.booking.status))
  const past = data.filter((x) => ['COMPLETED', 'CANCELLED'].includes(x.booking.status))

  return (
    <div className="space-y-8">
      {cancelDone && (
        <p className="rounded-input bg-success/10 px-3 py-2 text-sm text-success">{cancelDone}</p>
      )}
      {upcoming.length > 0 && (
        <div>
          <h2 className="mb-3 text-lg">Próximas</h2>
          <div className="space-y-4">
            {upcoming.map((x) => (
              <BookingCard
                key={x.booking.id}
                booking={x.booking}
                space={x.space}
                onDetails={() => setSelected(x)}
                onCancel={() => void openCancel(x)}
              />
            ))}
          </div>
        </div>
      )}
      {past.length > 0 && (
        <div>
          <h2 className="mb-3 text-lg">Anteriores</h2>
          <div className="space-y-4">
            {past.map((x) => (
              <BookingCard key={x.booking.id} booking={x.booking} space={x.space} onDetails={() => setSelected(x)} />
            ))}
          </div>
        </div>
      )}

      <BookingDetailsModal
        open={!!selected}
        onClose={() => setSelected(null)}
        booking={selected?.booking ?? null}
        spaceName={selected?.space.name}
        space={selected?.space}
        clientName={user?.name}
      />

      <Modal open={!!cancelTarget} onClose={() => setCancelTarget(null)} title="Cancelar reserva">
        {cancelTarget && (
          <div className="space-y-4 text-sm">
            <p className="text-content-muted">
              Você está cancelando a reserva em <strong className="text-content">{cancelTarget.space.name}</strong>{' '}
              para {formatLongDate(cancelTarget.booking.date)}.
            </p>
            {(() => {
              const refund = computeRefund(
                cancelTarget.booking.date,
                cancelTarget.booking.totalPrice,
                cancelTarget.policy,
              )
              return (
                <div className="rounded-input border border-line p-3">
                  <p className="text-xs text-content-muted">{refundExplanation(cancelTarget.policy)}</p>
                  <div className="mt-2 flex items-center justify-between font-medium">
                    <span>Reembolso estimado ({Math.round(refund.percent * 100)}%)</span>
                    <span className={refund.amount > 0 ? 'text-success' : 'text-content-muted'}>
                      {formatBRL(refund.amount)}
                    </span>
                  </div>
                  {!cancelTarget.booking.isPaid && (
                    <p className="mt-1 text-xs text-content-muted">
                      Como o pagamento ainda não foi confirmado, não há valor a reembolsar.
                    </p>
                  )}
                </div>
              )
            })()}
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button variant="ghost" onClick={() => setCancelTarget(null)} disabled={cancelling}>
                Manter reserva
              </Button>
              <Button className="text-white" loading={cancelling} onClick={() => void confirmCancel()}>
                Confirmar cancelamento
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}

function FavoritosTab() {
  const { user } = useAuth()
  const favoriteIds = useFavoritesStore((s) => s.ids)
  const { data, loading } = useAsync(
    () => (user ? api.favorites.list(user.id) : Promise.resolve([])),
    // Recarrega quando o usuário favorita/desfavorita em outro lugar da página.
    [user?.id, favoriteIds.length],
  )
  if (loading) return <p className="text-content-muted">Carregando…</p>
  if (!data?.length) {
    return <EmptyState icon={Heart} title="Nenhum favorito ainda" description="Toque no coração de um espaço para salvá-lo aqui." />
  }
  return (
    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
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
  const [saved, setSaved] = useState(false)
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
      setSaved(true)
      setTimeout(() => setSaved(false), 2500)
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={save} className="max-w-2xl">
      <section className="rounded-card border border-line bg-white p-5 sm:p-6">
        <div className="mb-5 flex items-center gap-3">
          <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-input bg-surface-alt text-accent">
            <UserRound className="h-5 w-5" />
          </span>
          <div>
            <h2 className="text-lg">Informações pessoais</h2>
            <p className="text-sm text-content-muted">Usadas nas suas reservas e nos contratos.</p>
          </div>
        </div>

        <div className="space-y-4">
          <Input label="Nome completo" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="E-mail" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            <Input
              label="CPF"
              placeholder="000.000.000-00"
              error={cpfError ?? undefined}
              value={form.cpf}
              onChange={(e) => setForm({ ...form, cpf: maskCPF(e.target.value) })}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Telefone" placeholder="(00) 00000-0000" value={form.phone} onChange={(e) => setForm({ ...form, phone: maskPhone(e.target.value) })} />
            <div className="grid grid-cols-[1fr_96px] gap-3">
              <Input label="Cidade" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
              <Input label="Estado" maxLength={2} value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} />
            </div>
          </div>
        </div>

        <div className="mt-6 flex items-center gap-3 border-t border-line pt-4">
          <Button type="submit" loading={saving}>Salvar alterações</Button>
          {saved && <span className="text-sm text-success">Dados atualizados!</span>}
        </div>
      </section>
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
      setPwdMsg({ tone: 'success', text: 'Senha alterada com sucesso!' })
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
      <form onSubmit={changePassword}>
        <section className="rounded-card border border-line bg-white p-5 sm:p-6">
          <div className="mb-5 flex items-center gap-3">
            <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-input bg-surface-alt text-accent">
              <KeyRound className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-lg">Alterar senha</h2>
              <p className="text-sm text-content-muted">Use ao menos 8 caracteres.</p>
            </div>
          </div>
          <div className="space-y-4">
            <Input label="Senha atual" type="password" value={current} onChange={(e) => setCurrent(e.target.value)} />
            <div className="grid gap-4 sm:grid-cols-2">
              <Input label="Nova senha" type="password" value={next} onChange={(e) => setNext(e.target.value)} />
              <Input label="Confirmar nova senha" type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
            </div>
            {pwdMsg && (
              <p className={`text-sm ${pwdMsg.tone === 'success' ? 'text-success' : 'text-error'}`}>{pwdMsg.text}</p>
            )}
          </div>
          <div className="mt-6 border-t border-line pt-4">
            <Button type="submit" loading={savingPwd}>Atualizar senha</Button>
          </div>
        </section>
      </form>

      {/* Zona de perigo — exclusão de conta (LGPD) */}
      <section className="rounded-card border border-error/30 bg-error/5 p-5 sm:p-6">
        <h2 className="mb-1 text-lg text-error">Excluir minha conta</h2>
        <p className="mb-3 text-sm text-content-muted">
          Seus dados pessoais serão anonimizados e o acesso será bloqueado. Registros exigidos por
          lei (contratos e transações) são mantidos de forma anonimizada. Esta ação é irreversível.
        </p>
        <Button variant="danger" onClick={() => setConfirmOpen(true)}>
          Excluir conta
        </Button>
      </section>

      <Modal open={confirmOpen} onClose={() => setConfirmOpen(false)} title="Excluir conta">
        <p className="text-sm text-content-muted">
          Tem certeza? Esta ação é irreversível: seus dados pessoais serão anonimizados e você não
          poderá mais acessar esta conta.
        </p>
        {error && <p className="mt-3 rounded-input bg-error/10 px-3 py-2 text-sm text-error">{error}</p>}
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setConfirmOpen(false)} disabled={deleting}>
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
