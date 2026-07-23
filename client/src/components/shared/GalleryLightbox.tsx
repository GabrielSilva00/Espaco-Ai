import { createPortal } from 'react-dom'
import { useEffect } from 'react'
import { Swiper, SwiperSlide } from 'swiper/react'
import { Keyboard, Navigation, Pagination } from 'swiper/modules'
import { X } from 'lucide-react'
import type { SpacePhoto } from '@/types'
import { Img } from '@/components/ui'
import 'swiper/css'
import 'swiper/css/navigation'
import 'swiper/css/pagination'

interface GalleryLightboxProps {
  photos: SpacePhoto[]
  open: boolean
  initialIndex?: number
  onClose: () => void
  alt: string
}

export function GalleryLightbox({ photos, open, initialIndex = 0, onClose, alt }: GalleryLightboxProps) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [open, onClose])

  if (!open) return null

  return createPortal(
    <div className="fixed inset-0 z-50 flex flex-col bg-primary/95">
      <div className="flex justify-end p-4">
        <button onClick={onClose} aria-label="Fechar galeria" className="rounded-input p-2 text-white hover:bg-white/10">
          <X className="h-6 w-6" />
        </button>
      </div>
      <Swiper
        modules={[Navigation, Pagination, Keyboard]}
        navigation
        pagination={{ type: 'fraction' }}
        keyboard
        initialSlide={initialIndex}
        className="w-full min-h-0 flex-1 [&_.swiper-slide]:flex [&_.swiper-slide]:items-center [&_.swiper-slide]:justify-center"
      >
        {photos.map((p, i) => (
          <SwiperSlide key={p.id} className="px-4 pb-10">
            <Img
              src={p.url}
              alt={`${alt} — foto ${i + 1}`}
              fallbackSeed={p.id}
              className="mx-auto max-h-full w-auto max-w-5xl rounded-card object-contain"
            />
          </SwiperSlide>
        ))}
      </Swiper>
    </div>,
    document.body,
  )
}
