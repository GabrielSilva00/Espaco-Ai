import * as Dialog from '@radix-ui/react-dialog'
import { motion, AnimatePresence } from 'framer-motion'
import { X } from 'lucide-react'
import { cn } from '@/utils/cn'

interface ModalProps {
  open: boolean
  onClose: () => void
  title?: string
  /** Texto de apoio abaixo do título (também vira a descrição acessível). */
  description?: string
  children?: React.ReactNode
  /** Rodapé fixo (ações). Fica visível mesmo com conteúdo longo. */
  footer?: React.ReactNode
  className?: string
}

// ease-out forte; modal surge do centro (origin center é o correto para modais)
const EASE = [0.23, 1, 0.32, 1] as const

/**
 * Modal acessível (Radix Dialog): prende o foco, fecha com Esc/clique fora,
 * devolve o foco ao gatilho e trava a rolagem do fundo. No mobile vira folha inferior.
 */
export function Modal({ open, onClose, title, description, children, footer, className }: ModalProps) {
  return (
    <Dialog.Root open={open} onOpenChange={(o) => !o && onClose()}>
      <AnimatePresence>
        {open && (
          <Dialog.Portal forceMount>
            <Dialog.Overlay asChild forceMount>
              <motion.div
                className="fixed inset-0 z-50 bg-primary/40"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2, ease: EASE }}
              />
            </Dialog.Overlay>
            <div className="pointer-events-none fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4">
              <Dialog.Content
                asChild
                forceMount
                {...(description ? {} : { 'aria-describedby': undefined })}
                onOpenAutoFocus={(e) => {
                  // Foca o primeiro campo do formulário, não o botão de fechar
                  const el = (e.currentTarget as HTMLElement | null)?.querySelector<HTMLElement>(
                    'input:not([type=hidden]), select, textarea, [data-autofocus]',
                  )
                  if (el) {
                    e.preventDefault()
                    el.focus()
                  }
                }}
              >
                <motion.div
                  initial={{ opacity: 0, transform: 'translateY(12px) scale(0.98)' }}
                  animate={{ opacity: 1, transform: 'translateY(0px) scale(1)' }}
                  exit={{ opacity: 0, transform: 'translateY(8px) scale(0.98)', transition: { duration: 0.15 } }}
                  transition={{ duration: 0.22, ease: EASE }}
                  className={cn(
                    'pointer-events-auto flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-t-modal bg-white shadow-modal sm:max-h-[85vh] sm:rounded-modal',
                    className,
                  )}
                >
                  <div className="flex items-start justify-between gap-4 px-6 pb-2 pt-5">
                    <div className="min-w-0">
                      <Dialog.Title className={cn('font-display text-xl font-semibold', !title && 'sr-only')}>
                        {title ?? 'Janela'}
                      </Dialog.Title>
                      {description && (
                        <Dialog.Description className="mt-1 text-sm text-content-muted">{description}</Dialog.Description>
                      )}
                    </div>
                    <Dialog.Close
                      aria-label="Fechar"
                      className="-mr-2 -mt-1 flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full text-content-muted transition-colors duration-fast hover:bg-surface-alt hover:text-content"
                    >
                      <X className="h-5 w-5" aria-hidden />
                    </Dialog.Close>
                  </div>
                  {children != null ? (
                    <div className="flex-1 overflow-y-auto px-6 pb-6 pt-3">{children}</div>
                  ) : (
                    <div className="pb-3" />
                  )}
                  {footer && (
                    <div className="flex flex-col-reverse gap-2 border-t border-line px-6 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:flex-row sm:justify-end">
                      {footer}
                    </div>
                  )}
                </motion.div>
              </Dialog.Content>
            </div>
          </Dialog.Portal>
        )}
      </AnimatePresence>
    </Dialog.Root>
  )
}
