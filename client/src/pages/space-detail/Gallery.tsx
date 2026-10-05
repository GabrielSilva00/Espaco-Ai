import { Swiper, SwiperSlide } from 'swiper/react'
import { Pagination } from 'swiper/modules'
import { Grid3x3 } from 'lucide-react'
import type { Space } from '@/types'
import { Img } from '@/components/ui'
import { cn } from '@/utils/cn'
import 'swiper/css'
import 'swiper/css/pagination'

interface GalleryProps {
  space: Space
  onOpen: (index: number) => void
}

/** Carrossel no mobile; mosaico 1 + 4 no desktop (altura proporcional à largura, não fixa). */
export function Gallery({ space, onOpen }: GalleryProps) {
  const photos = space.photos
  const extra = photos.slice(1, 5)
  return (
    <div className="relative">
      <div className="-mx-5 sm:mx-0 md:hidden">
        <Swiper modules={[Pagination]} pagination={{ clickable: true }} className="aspect-[4/3] w-full sm:rounded-card">
          {photos.map((p, i) => (
            <SwiperSlide key={p.id}>
              <button type="button" onClick={() => onOpen(i)} className="block h-full w-full" aria-label={`Ampliar foto ${i + 1}`}>
                <Img src={p.url} alt={`${space.name}, foto ${i + 1}`} fallbackSeed={p.id} className="h-full w-full" />
              </button>
            </SwiperSlide>
          ))}
        </Swiper>
      </div>

      <div
        className={cn(
          'hidden aspect-[2.4/1] max-h-[520px] w-full gap-2 overflow-hidden rounded-modal md:grid',
          extra.length >= 4 ? 'grid-cols-4 grid-rows-2' : extra.length > 0 ? 'grid-cols-3 grid-rows-2' : 'grid-cols-1',
        )}
      >
        <button
          type="button"
          onClick={() => onOpen(0)}
          className={cn('group overflow-hidden', extra.length > 0 && 'col-span-2 row-span-2')}
          aria-label="Ampliar foto principal"
        >
          <Img
            src={photos[0]?.url}
            alt={space.name}
            fallbackSeed={space.id}
            className="h-full w-full transition-transform duration-slow ease-soft group-hover:scale-[1.02]"
          />
        </button>
        {extra.map((p, i) => (
          <button
            key={p.id}
            type="button"
            onClick={() => onOpen(i + 1)}
            className={cn('group overflow-hidden', extra.length < 4 && extra.length === 1 && 'row-span-2')}
            aria-label={`Ampliar foto ${i + 2}`}
          >
            <Img
              src={p.url}
              alt={`${space.name}, foto ${i + 2}`}
              fallbackSeed={p.id}
              className="h-full w-full transition-transform duration-slow ease-soft group-hover:scale-[1.02]"
            />
          </button>
        ))}
      </div>

      {photos.length > 1 && (
        <button
          type="button"
          onClick={() => onOpen(0)}
          className="pressable absolute bottom-4 right-4 hidden h-10 items-center gap-2 rounded-full bg-white px-4 text-sm font-semibold text-content shadow-lift md:inline-flex"
        >
          <Grid3x3 className="h-4 w-4" aria-hidden /> Ver as {photos.length} fotos
        </button>
      )}
    </div>
  )
}
