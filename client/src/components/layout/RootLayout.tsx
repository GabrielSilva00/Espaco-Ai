import { useEffect } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { Navbar } from './Navbar'
import { Footer } from './Footer'
import { BottomTabBar } from './BottomTabBar'

/** Layout público padrão: navbar desktop + footer + bottom tab no mobile. */
export function RootLayout({ hideFooter = false }: { hideFooter?: boolean }) {
  const { pathname } = useLocation()
  const isHome = pathname === '/'

  // Volta ao topo a cada navegação
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])

  return (
    <div className="flex min-h-screen flex-col">
      <a
        href="#conteudo"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-input focus:bg-primary focus:px-4 focus:py-2 focus:text-white"
      >
        Pular para o conteúdo
      </a>
      <Navbar />
      <main id="conteudo" className={`flex flex-1 flex-col pb-16 md:pb-0 ${isHome ? '' : 'pt-16'}`}>
        <Outlet />
      </main>
      {!hideFooter && <Footer className="pb-20 md:pb-0" />}
      <BottomTabBar />
    </div>
  )
}
