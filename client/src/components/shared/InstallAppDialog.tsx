import { MoreVertical, Share, SquarePlus } from 'lucide-react'
import { Modal } from '@/components/ui'
import { useInstallStore } from '@/stores/installStore'

/**
 * Instruções de instalação quando o navegador não oferece o diálogo nativo
 * (Safari no iPhone/iPad, Firefox, ou o Chrome ainda não liberou o evento).
 */
export function InstallAppDialog() {
  const { helpOpen, platform, closeHelp } = useInstallStore()

  const steps =
    platform === 'ios'
      ? [
          { icon: Share, text: 'No Safari, toque em Compartilhar (o quadrado com a seta para cima).' },
          { icon: SquarePlus, text: 'Role as opções e toque em "Adicionar à Tela de Início".' },
          { icon: null, text: 'Confirme em "Adicionar". O ícone da GFespaço aparece junto aos seus apps.' },
        ]
      : [
          { icon: MoreVertical, text: 'Abra o menu do navegador (os três pontinhos).' },
          {
            icon: SquarePlus,
            text:
              platform === 'android'
                ? 'Toque em "Instalar app" ou "Adicionar à tela inicial".'
                : 'Clique em "Instalar GFespaço" (ou "Salvar e compartilhar → Instalar").',
          },
          { icon: null, text: 'Confirme. O app abre em janela própria, sem a barra do navegador.' },
        ]

  return (
    <Modal
      open={helpOpen}
      onClose={closeHelp}
      title="Baixar o app GFespaço"
      description="Instale direto do site, sem loja de aplicativos e sem ocupar espaço."
    >
      <ol className="space-y-4">
        {steps.map((s, i) => (
          <li key={s.text} className="flex items-start gap-3">
            <span className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-accent text-sm font-bold text-white">
              {i + 1}
            </span>
            <p className="pt-1 text-content">
              {s.text}
              {s.icon && <s.icon className="ml-1.5 inline h-4 w-4 align-[-2px] text-accent" aria-hidden />}
            </p>
          </li>
        ))}
      </ol>
      {platform === 'ios' && (
        <p className="mt-5 text-sm text-content-muted">No iPhone a instalação só funciona pelo Safari.</p>
      )}
    </Modal>
  )
}
