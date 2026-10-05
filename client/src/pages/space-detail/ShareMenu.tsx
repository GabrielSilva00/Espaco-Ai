import { Link2, Mail, MessageCircle, Share, Share2 } from 'lucide-react'
import type { Space } from '@/types'
import { Menu, MenuItem, toast } from '@/components/ui'

async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text)
  } catch {
    // Fallback para navegadores sem Clipboard API (ou sem permissão)
    const input = document.createElement('input')
    input.value = text
    document.body.appendChild(input)
    input.select()
    document.execCommand('copy')
    document.body.removeChild(input)
  }
}

/** Menu "Compartilhar": copiar link, WhatsApp, e-mail e compartilhamento nativo. */
export function ShareMenu({ space }: { space: Space }) {
  const url = `${window.location.origin}/espaco/${space.slug ?? space.id}`
  const text = `Confira este espaço para eventos: ${space.name}`
  return (
    <Menu
      trigger={
        <button
          type="button"
          className="pressable inline-flex h-10 items-center gap-2 rounded-full px-3.5 text-sm font-semibold text-content transition-colors duration-fast hover:bg-surface-alt"
        >
          <Share2 className="h-[18px] w-[18px]" aria-hidden />
          <span className="hidden sm:inline">Compartilhar</span>
          <span className="sr-only sm:hidden">Compartilhar espaço</span>
        </button>
      }
    >
      <MenuItem
        icon={Link2}
        onSelect={async () => {
          await copy(url)
          toast.success('Link copiado')
        }}
      >
        Copiar link
      </MenuItem>
      <MenuItem
        icon={MessageCircle}
        onSelect={() => window.open(`https://wa.me/?text=${encodeURIComponent(`${text}\n${url}`)}`, '_blank', 'noopener')}
      >
        Enviar por WhatsApp
      </MenuItem>
      <MenuItem
        icon={Mail}
        onSelect={() => {
          window.location.href = `mailto:?subject=${encodeURIComponent(`Espaço para eventos: ${space.name}`)}&body=${encodeURIComponent(`Olá!\n\n${text}\n${url}`)}`
        }}
      >
        Enviar por e-mail
      </MenuItem>
      {typeof navigator.share === 'function' && (
        <MenuItem icon={Share} onSelect={() => void navigator.share({ title: space.name, text, url }).catch(() => {})}>
          Mais opções…
        </MenuItem>
      )}
    </Menu>
  )
}
