import { useEffect } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { Navbar } from './Navbar'
import { Footer } from './Footer'
import { BottomTabBar } from './BottomTabBar'

/** Layout público padrão: navbar desktop + footer + bottom tab no mobile. */
export function RootLayout({ hideFooter = false }: { hideFooter?: boolean }) {
  const { pathname } = useLocation()

  // Volta ao topo a cada navegação
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])

  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <main className="flex flex-1 flex-col pb-16 md:pb-0">
        <Outlet />
      </main>
      {!hideFooter && <Footer className="pb-20 md:pb-0" />}
      <BottomTabBar />
    </div>
  )
}
