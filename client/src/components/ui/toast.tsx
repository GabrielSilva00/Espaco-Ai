import { Toaster as SonnerToaster, toast } from 'sonner'

/**
 * Feedback efêmero ("Salvo", "Link copiado", erros de ação). Use `toast.success/error`
 * em vez de `window.alert` ou flags "salvo" com setTimeout.
 */
export { toast }

export function Toaster() {
  return (
    <SonnerToaster
      position="top-center"
      offset={16}
      gap={8}
      toastOptions={{
        classNames: {
          toast:
            'group !rounded-card !border !border-line !bg-white !text-content !shadow-modal !font-sans !text-sm !px-4 !py-3',
          title: '!font-semibold',
          description: '!text-content-muted',
          success: '[&_[data-icon]]:!text-success',
          error: '[&_[data-icon]]:!text-error',
          actionButton: '!bg-accent !text-white !rounded-full !font-semibold',
        },
      }}
    />
  )
}
