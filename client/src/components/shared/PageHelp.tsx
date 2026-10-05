import { useMemo, useState } from 'react'
import { matchPath, useLocation } from 'react-router-dom'
import { Info } from 'lucide-react'
import { Modal } from '@/components/ui'
import { PAGE_HELP } from '@/content/pageHelp'
import { cn } from '@/utils/cn'

// Páginas com barra de ação fixa no rodapé do celular: o botão sobe para não cobri-la
const RAISED = ['/espaco/:id', '/checkout']

/**
 * Botão "i" flutuante com a explicação da página atual e um passo a passo com prints.
 * Montado nos layouts; some na Home e em rotas sem ajuda cadastrada.
 */
export function PageHelp({ hasTabBar = false }: { hasTabBar?: boolean }) {
  const { pathname } = useLocation()
  const [open, setOpen] = useState(false)

  const entry = useMemo(
    () => (pathname === '/' ? null : PAGE_HELP.find((e) => e.paths.some((p) => matchPath(p, pathname)))),
    [pathname],
  )
  if (!entry) return null
  const raised = hasTabBar && RAISED.some((p) => matchPath(p, pathname))

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`Como funciona: ${entry.title}`}
        title="Como funciona esta página"
        className={cn(
          'pressable fixed right-4 z-30 flex h-12 w-12 items-center justify-center rounded-full border border-line bg-white text-accent shadow-lift transition-colors duration-fast hover:bg-accent-soft md:bottom-6 md:right-6',
          hasTabBar
            ? raised
              ? 'bottom-[calc(57px+92px+env(safe-area-inset-bottom))]'
              : 'bottom-[calc(57px+16px+env(safe-area-inset-bottom))]'
            : 'bottom-5',
        )}
      >
        <Info className="h-5 w-5" aria-hidden />
      </button>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={`Como funciona: ${entry.title}`}
        description={entry.intro}
        className="max-w-2xl"
      >
        <ol className="space-y-8">
          {entry.steps.map((step, i) => (
            <li key={step.title} className="flex flex-col gap-3">
              <div className="flex items-start gap-3">
                <span className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-accent text-sm font-bold text-white">
                  {i + 1}
                </span>
                <div>
                  <h3 className="font-sans text-base font-semibold tracking-normal">{step.title}</h3>
                  <p className="mt-0.5 text-content-muted">{step.text}</p>
                </div>
              </div>
              <HelpShot src={`/help/${entry.id}-${i + 1}.webp`} alt={`Print: ${step.title}`} />
            </li>
          ))}
        </ol>
      </Modal>
    </>
  )
}

/** Print do passo; se ainda não existir, simplesmente não aparece. */
function HelpShot({ src, alt }: { src: string; alt: string }) {
  const [failed, setFailed] = useState(false)
  if (failed) return null
  return (
    <img
      src={src}
      alt={alt}
      onError={() => setFailed(true)}
      className="ml-11 w-[calc(100%-2.75rem)] rounded-card border border-line bg-surface-alt"
    />
  )
}
