import { create } from 'zustand'

/** Evento do Chrome/Edge/Android que permite abrir o diálogo nativo de instalação. */
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

type Platform = 'ios' | 'android' | 'desktop'

function detectPlatform(): Platform {
  const ua = navigator.userAgent
  // iPadOS se apresenta como Mac; o toque denuncia
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'ios'
  if (/Android/.test(ua)) return 'android'
  return 'desktop'
}

const isStandalone = () =>
  window.matchMedia('(display-mode: standalone)').matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true

interface InstallState {
  /** Já está aberto como app instalado: some com os botões de "baixar". */
  installed: boolean
  platform: Platform
  /** Diálogo de instruções (iPhone ou navegador sem instalação automática). */
  helpOpen: boolean
  promptEvent: BeforeInstallPromptEvent | null
  /** Instala direto quando o navegador permite; senão abre as instruções. */
  install: () => Promise<void>
  closeHelp: () => void
}

export const useInstallStore = create<InstallState>((set, get) => ({
  installed: false,
  platform: 'desktop',
  helpOpen: false,
  promptEvent: null,
  async install() {
    const event = get().promptEvent
    if (!event) {
      set({ helpOpen: true })
      return
    }
    await event.prompt()
    const { outcome } = await event.userChoice
    // O evento só vale uma vez; o navegador dispara outro se o usuário recusar
    set({ promptEvent: null, installed: outcome === 'accepted' })
  },
  closeHelp: () => set({ helpOpen: false }),
}))

/** Registra o service worker e escuta os eventos de instalação. Chamar uma vez no boot. */
export function setupInstallApp() {
  useInstallStore.setState({ installed: isStandalone(), platform: detectPlatform() })

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault() // usamos o nosso botão em vez do mini-banner do navegador
    useInstallStore.setState({ promptEvent: e as BeforeInstallPromptEvent })
  })
  window.addEventListener('appinstalled', () => useInstallStore.setState({ installed: true, promptEvent: null }))

  // Em dev o service worker atrapalharia o hot reload
  if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js').catch(() => {})
    })
  }
}
