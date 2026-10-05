import { useCallback, useEffect, useState } from 'react'

/**
 * `top` para um elemento `position: sticky` que pode ser mais alto que a tela.
 * Se cabe, gruda a `offset` px do topo; se não cabe, o `top` fica negativo: o
 * elemento rola junto com a página até a parte de baixo aparecer e então gruda —
 * assim ele sempre pode ser visto por inteiro (nada fica cortado embaixo).
 */
export function useStickyTop(offset = 96, bottomGap = 16) {
  const [el, setEl] = useState<HTMLElement | null>(null)
  const [top, setTop] = useState(offset)
  const ref = useCallback((node: HTMLElement | null) => setEl(node), [])

  useEffect(() => {
    if (!el) return
    const update = () => setTop(Math.min(offset, window.innerHeight - el.offsetHeight - bottomGap))
    update()
    const ro = new ResizeObserver(update)
    ro.observe(el)
    window.addEventListener('resize', update)
    return () => {
      ro.disconnect()
      window.removeEventListener('resize', update)
    }
  }, [el, offset, bottomGap])

  return { ref, top }
}
