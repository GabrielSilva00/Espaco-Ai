import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ArrowLeft, MessageSquare, Send } from 'lucide-react'
import type { Conversation, Space, User } from '@/types'
import { Avatar, ErrorState, LinkButton, Skeleton } from '@/components/ui'
import { ChatBubble } from '@/components/shared/ChatBubble'
import { EmptyState } from '@/components/shared/EmptyState'
import { useAuth } from '@/hooks/useAuth'
import { useAsync } from '@/hooks/useAsync'
import { useChat } from '@/hooks/useChat'
import { api } from '@/services'
import { cn } from '@/utils/cn'

interface ConvView {
  conversation: Conversation
  other: User
  space: Space | null
}

export default function Messages() {
  const { user } = useAuth()
  // Deep-link: /mensagens?conversa=<id> abre a conversa direto (ex.: botão
  // "Entrar em contato" do perfil do anfitrião).
  const [params, setParams] = useSearchParams()
  const [activeId, setActiveId] = useState<string | null>(params.get('conversa'))

  const { data: convs, loading, error, reload } = useAsync(async () => {
    if (!user) return []
    const list = await api.messages.conversations(user.id)
    const views = await Promise.all(
      list.map(async (c): Promise<ConvView> => {
        const otherId = c.participantIds.find((id) => id !== user.id) ?? c.participantIds[0]
        const [other, space] = await Promise.all([
          api.users.getById(otherId),
          c.spaceId ? api.spaces.getById(c.spaceId) : Promise.resolve(null),
        ])
        return { conversation: c, other: other!, space }
      }),
    )
    return views.sort((a, b) =>
      b.conversation.lastMessageAt.localeCompare(a.conversation.lastMessageAt),
    )
  }, [user?.id])

  const active = convs?.find((c) => c.conversation.id === activeId) ?? null

  const openConversation = (id: string) => {
    setActiveId(id)
    if (params.get('conversa')) setParams({}, { replace: true })
  }

  // Abrir a conversa zera o contador de não lidas dela.
  useEffect(() => {
    if (active && user && active.conversation.unreadCount > 0) {
      void api.messages.markRead(active.conversation.id, user.id)
    }
  }, [active, user])

  if (!user) return null

  return (
    <div className="container-page py-4 sm:py-6">
      {/* Altura = viewport − barra superior − tab bar (mobile) − respiro; dvh evita salto com a barra do navegador */}
      <div className="flex h-[calc(100dvh-4rem-57px-2rem-env(safe-area-inset-bottom))] overflow-hidden rounded-card border border-line bg-white md:h-[calc(100dvh-4rem-3rem)]">
        {/* Lista */}
        <aside
          className={cn(
            'w-full flex-shrink-0 border-r border-line md:w-80',
            active ? 'hidden md:block' : 'block',
          )}
        >
          <div className="border-b border-line px-5 py-4">
            <h1 className="text-xl font-semibold">Mensagens</h1>
          </div>
          {loading && !convs ? (
            <div className="space-y-3 p-4" role="status" aria-label="Carregando conversas">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="flex items-center gap-3">
                  <Skeleton className="h-10 w-10 rounded-full" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-3.5 w-1/2 rounded-full" />
                    <Skeleton className="h-3 w-3/4 rounded-full" />
                  </div>
                </div>
              ))}
            </div>
          ) : error ? (
            <ErrorState onRetry={reload} />
          ) : !convs?.length ? (
            <EmptyState
              icon={MessageSquare}
              title="Nenhuma conversa ainda"
              description="Fale com um anfitrião pela página do espaço para tirar dúvidas antes de reservar."
              action={<LinkButton to="/buscar" variant="secondary">Buscar espaços</LinkButton>}
            />
          ) : (
            <ul className="h-[calc(100%-61px)] overflow-y-auto">
              {convs.map((c) => (
                <li key={c.conversation.id}>
                  <button
                    onClick={() => openConversation(c.conversation.id)}
                    className={cn(
                      'flex w-full items-center gap-3 border-b border-line px-5 py-3.5 text-left transition-colors duration-fast hover:bg-surface-alt',
                      activeId === c.conversation.id && 'bg-accent-soft hover:bg-accent-soft',
                    )}
                  >
                    <Avatar name={c.other.name} src={c.other.avatar} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className={cn('truncate text-content', c.conversation.unreadCount > 0 ? 'font-bold' : 'font-semibold')}>
                          {c.other.name}
                        </span>
                        {c.conversation.unreadCount > 0 && (
                          <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1.5 text-xs font-bold text-white">
                            {c.conversation.unreadCount}
                            <span className="sr-only"> não lidas</span>
                          </span>
                        )}
                      </div>
                      <p className="truncate text-sm text-content-muted">
                        {c.conversation.lastMessagePreview}
                      </p>
                      {c.space && <p className="truncate text-xs font-semibold text-accent">{c.space.name}</p>}
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </aside>

        {/* Chat */}
        <section className={cn('flex-1 flex-col', active ? 'flex' : 'hidden md:flex')}>
          {active ? (
            <ChatPanel
              key={active.conversation.id}
              view={active}
              currentUserId={user.id}
              onBack={() => setActiveId(null)}
            />
          ) : (
            <div className="hidden flex-1 items-center justify-center md:flex">
              <EmptyState icon={MessageSquare} title="Selecione uma conversa" description="Suas mensagens com anfitriões aparecem aqui." />
            </div>
          )}
        </section>
      </div>
    </div>
  )
}

function ChatPanel({
  view,
  currentUserId,
  onBack,
}: {
  view: ConvView
  currentUserId: string
  onBack: () => void
}) {
  const { messages, send } = useChat(view.conversation.id, currentUserId)
  const [text, setText] = useState('')
  const endRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!text.trim()) return
    send(text)
    setText('')
  }

  return (
    <>
      <header className="flex items-center gap-3 border-b border-line px-3 py-3 sm:px-5">
        <button
          type="button"
          onClick={onBack}
          className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-surface-alt md:hidden"
          aria-label="Voltar para as conversas"
        >
          <ArrowLeft className="h-5 w-5" aria-hidden />
        </button>
        <Avatar name={view.other.name} src={view.other.avatar} />
        <div>
          <h2 className="text-base font-semibold text-content">{view.other.name}</h2>
          {view.space && <p className="text-xs text-content-muted">{view.space.name}</p>}
        </div>
      </header>

      <div className="flex-1 space-y-2 overflow-y-auto bg-surface p-4" role="log" aria-live="polite" aria-label="Mensagens da conversa">
        {messages.map((m) => (
          <ChatBubble key={m.id} content={m.content} createdAt={m.createdAt} mine={m.senderId === currentUserId} />
        ))}
        <div ref={endRef} />
      </div>

      <form onSubmit={submit} className="flex items-center gap-2 border-t border-line p-3">
        <label htmlFor="chat-composer" className="sr-only">
          Escreva uma mensagem
        </label>
        <input
          id="chat-composer"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Escreva uma mensagem…"
          autoComplete="off"
          className="h-11 flex-1 rounded-full border-[1.5px] border-line-strong bg-white px-4 text-base transition-[border-color,box-shadow] duration-fast focus:border-accent focus:outline-none focus:ring-4 focus:ring-accent/15"
        />
        <button
          type="submit"
          className="pressable flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full bg-accent text-white transition-colors duration-fast hover:bg-accent-hover disabled:bg-disabled-bg disabled:text-disabled-fg"
          disabled={!text.trim()}
          aria-label="Enviar"
        >
          <Send className="h-4 w-4" aria-hidden />
        </button>
      </form>
    </>
  )
}
