import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { MotionConfig } from 'framer-motion'
import { Toaster } from '@/components/ui/toast'
import './index.css'
import App from './App.tsx'
import { setupInstallApp } from '@/stores/installStore'

setupInstallApp()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {/* reducedMotion="user": framer-motion respeita prefers-reduced-motion (o CSS global cobre o resto) */}
    <MotionConfig reducedMotion="user">
      <BrowserRouter>
        <App />
        <Toaster />
      </BrowserRouter>
    </MotionConfig>
  </StrictMode>,
)
