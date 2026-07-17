import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { MessageCircle, Clock, BadgeCheck, ShieldCheck } from 'lucide-react'
import { Avatar, Badge, Button, Skeleton } from '@/components/ui'
import { SpaceCard } from '@/components/cards/SpaceCard'
import { ReviewCard } from '@/components/cards/ReviewCard'
import { useAsync } from '@/hooks/useAsync'
import { useAuth } from '@/hooks/useAuth'
import { api } from '@/services'
import { isHostVerified } from '@/utils/hostVerification'

export default function HostPublicProfile() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const { user: me } = useAuth()
  const [contacting, setContacting] = useState(false)

  const contact = async () => {
    if (!me) {
      navigate('/entrar', { state: { from: { pathname: `/anfitriao/${id}` } } })
      return
    }
    setContacting(true)
    try {
      // Abre (ou cria) a conversa com o anfitrião e cai direto nela.
      const conv = await api.messages.getOrCreate(me.id, id)
      navigate(`/mensagens?conversa=${conv.id}`)
    } finally {
      setContacting(false)
    }
  }
  const { data, loading } = useAsync(async () => {
    const profile = await api.host.profile(id)
    if (!profile) return null
    const [user, spaces] = await Promise.all([api.users.getById(id), api.spaces.byHost(id)])
    const reviewLists = await Promise.all(spaces.map((s) => api.reviews.bySpace(s.id)))
    const reviews = reviewLists.flat().slice(0, 6)
    return { profile, user: user!, spaces: spaces.filter((s) => s.status === 'ACTIVE'), reviews }
  }, [id])

  if (loading) {
    return (
      <div className="container-page py-10">
        <Skeleton className="h-40 w-full" />
      </div>
    )
  }
  if (!data?.user) {
    return (
      <div className="container-page py-24 text-center">
        <h1 className="text-2xl">Anfitrião não encontrado</h1>
      </div>
    )
  }

  const { profile, user, spaces, reviews } = data

  return (
    <div className="container-page py-8">
      <div className="flex flex-col items-start gap-6 rounded-card border border-line bg-white p-6 sm:flex-row sm:items-center">
        <Avatar name={user.name} src={user.avatar} size="xl" />
        <div className="flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl">{user.name}</h1>
            {isHostVerified(profile) && (
              <Badge tone="success">
                <ShieldCheck className="h-3.5 w-3.5" /> Verificado
              </Badge>
            )}
            {profile.isSuperHost && (
              <Badge tone="accent">
                <BadgeCheck className="h-3.5 w-3.5" /> Superanfitrião
              </Badge>
            )}
          </div>
          <p className="mt-1 text-content-muted">Anfitrião desde {profile.memberSince}</p>
          <p className="mt-2 max-w-2xl text-content-muted">{profile.bio}</p>
        </div>
        <Button loading={contacting} onClick={() => void contact()}>
          <MessageCircle className="h-4 w-4" /> Entrar em contato
        </Button>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Stat label="Eventos realizados" value={String(profile.eventCount)} />
        <Stat label="Taxa de resposta" value={`${profile.responseRate}%`} />
        <Stat label="Tempo de resposta" value={profile.responseTime} icon={<Clock className="h-4 w-4" />} />
        <Stat label="Espaços ativos" value={String(spaces.length)} />
      </div>

      <section className="mt-10">
        <h2 className="mb-4 text-xl">Espaços de {user.name.split(' ')[0]}</h2>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {spaces.map((s) => (
            <SpaceCard key={s.id} space={s} />
          ))}
        </div>
      </section>

      {reviews.length > 0 && (
        <section className="mt-10">
          <h2 className="mb-4 text-xl">Avaliações recebidas</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {reviews.map((r) => (
              <ReviewCard key={r.id} review={r} />
            ))}
          </div>
        </section>
      )}
    </div>
  )
}

function Stat({ label, value, icon }: { label: string; value: string; icon?: React.ReactNode }) {
  return (
    <div className="rounded-card border border-line bg-white p-4">
      <p className="flex items-center gap-1 font-display text-xl font-semibold">
        {icon}
        {value}
      </p>
      <p className="text-sm text-content-muted">{label}</p>
    </div>
  )
}
