import * as Dialog from '@radix-ui/react-dialog'
import { motion, AnimatePresence } from 'framer-motion'
import { X } from 'lucide-react'

interface SheetProps {
  open: boolean
  onClose: () => void
  title?: string
  children: React.ReactNode
  /** Rodapé fixo (ex.: "Ver N espaços") — sempre visível, sem precisar rolar. */
  footer?: React.ReactNode
}

// Curva estilo iOS para gavetas
const DRAWER = [0.32, 0.72, 0, 1] as const

/** Bottom-sheet para mobile (filtros, ações) — acessível via Radix Dialog. */
export function Sheet({ open, onClose, title, children, footer }: SheetProps) {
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
                transition={{ duration: 0.2 }}
              />
            </Dialog.Overlay>
            <Dialog.Content asChild forceMount aria-describedby={undefined}>
              <motion.div
                initial={{ transform: 'translateY(100%)' }}
                animate={{ transform: 'translateY(0%)' }}
                exit={{ transform: 'translateY(100%)', transition: { duration: 0.2, ease: DRAWER } }}
                transition={{ duration: 0.32, ease: DRAWER }}
                className="fixed inset-x-0 bottom-0 z-50 flex max-h-[88vh] flex-col rounded-t-modal bg-white shadow-modal"
              >
                <div className="mx-auto mt-2 h-1.5 w-10 rounded-full bg-line" aria-hidden />
                <div className="flex items-center justify-between px-5 pb-3 pt-2">
                  <Dialog.Title className="font-display text-lg font-semibold">{title ?? 'Opções'}</Dialog.Title>
                  <Dialog.Close
                    aria-label="Fechar"
                    className="-mr-2 flex h-10 w-10 items-center justify-center rounded-full text-content-muted hover:bg-surface-alt"
                  >
                    <X className="h-5 w-5" aria-hidden />
                  </Dialog.Close>
                </div>
                <div className="flex-1 overflow-y-auto border-t border-line px-5 py-4">{children}</div>
                {footer && (
                  <div className="border-t border-line bg-white px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
                    {footer}
                  </div>
                )}
              </motion.div>
            </Dialog.Content>
          </Dialog.Portal>
        )}
      </AnimatePresence>
    </Dialog.Root>
  )
}
