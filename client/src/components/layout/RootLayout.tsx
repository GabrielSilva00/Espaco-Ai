import { useEffect } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { Navbar } from './Navbar'
import { Footer } from './Footer'
import { BottomTabBar } from './BottomTabBar'
import { PageHelp } from '@/components/shared/PageHelp'
import { InstallAppDialog } from '@/components/shared/InstallAppDialog'

/** Layout público padrão: barra superior fixa + footer + tab bar no mobile. */
export function RootLayout({ hideFooter = false }: { hideFooter?: boolean }) {
  const { pathname } = useLocation()
  // Na Home o hero (vídeo) começa atrás da barra transparente
  const isHome = pathname === '/'

  // Volta ao topo a cada navegação
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])

  return (
    <div className="flex min-h-screen flex-col">
      <a
        href="#conteudo"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-full focus:bg-primary focus:px-4 focus:py-2 focus:text-white"
      >
        Pular para o conteúdo
      </a>
      <Navbar />
      <main id="conteudo" tabIndex={-1} className={`flex flex-1 flex-col outline-none ${isHome ? '' : 'pt-16'} ${hideFooter ? 'pb-tabbar md:pb-0' : ''}`}>
        <Outlet />
      </main>
      {!hideFooter && <Footer className="pb-tabbar md:pb-0" />}
      <BottomTabBar />
      <PageHelp hasTabBar />
      <InstallAppDialog />
    </div>
  )
}
