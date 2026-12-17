'use client'

import { useState, useEffect, useCallback } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'

const SLIDES = [
  {
    id:         1,
    image:      '/hero1.jpeg',
    heading:    'New Season',
    subheading: 'Arrivals',
    body:       'Discover the latest collection — built for performance and style.',
    cta:        'Shop Now',
    ctaHref:    '/products',
    align:      'left' as const,
  },
  {
    id:         2,
    image:      '/hero2.jpeg',
    heading:    'Exclusive',
    subheading: 'Deals',
    body:       'Up to 40% off selected items. Limited time only.',
    cta:        'View Sale',
    ctaHref:    '/products',
    align:      'center' as const,
  },
  {
    id:         3,
    image:      '/hero3.jpeg',
    heading:    'Free Shipping',
    subheading: 'Orders over Ksh 41,499',
    body:       'All orders above Ksh 41,499 ship free across Kenya.',
    cta:        'Browse Products',
    ctaHref:    '/products',
    align:      'right' as const,
  },
  {
    id:         4,
    image:      '/hero4.jpeg',
    heading:    'Pay On',
    subheading: 'Delivery',
    body:       'Order now and pay when it arrives at your door.',
    cta:        'Order Now',
    ctaHref:    '/products',
    align:      'left' as const,
  },
]

type Align = 'left' | 'center' | 'right'

function alignClass(align: Align) {
  if (align === 'center') return 'items-center text-center'
  if (align === 'right')  return 'items-end text-right'
  return 'items-start text-left'
}

export function Hero() {
  const [current, setCurrent] = useState(0)
  const [paused,  setPaused]  = useState(false)

  const prev = useCallback(() => setCurrent(i => (i - 1 + SLIDES.length) % SLIDES.length), [])
  const next = useCallback(() => setCurrent(i => (i + 1) % SLIDES.length), [])

  useEffect(() => {
    if (paused) return
    const t = setInterval(next, 5000)
    return () => clearInterval(t)
  }, [paused, next])

  return (
    <div
      className="relative w-full overflow-hidden"
      style={{ height: 'clamp(400px, calc(100vh - 200px), 680px)' }}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >

      {/* ── Slides ──────────────────────────────────────────────────────── */}
      {SLIDES.map((s, i) => (
        <div
          key={s.id}
          className={[
            'absolute inset-0 transition-opacity duration-700',
            i === current ? 'opacity-100 z-10' : 'opacity-0 z-0',
          ].join(' ')}
        >
          {/* Background image */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={s.image}
            alt={s.subheading}
            className="absolute inset-0 w-full h-full object-cover"
          />

          {/* Overlay — ensures text is readable over any photo */}
          <div className="absolute inset-0 bg-black/50" />

          {/* Text content */}
          <div className={`absolute inset-0 flex flex-col justify-center px-8 sm:px-16 gap-4 ${alignClass(s.align)}`}>
            <p className="text-xs font-semibold tracking-[0.3em] uppercase text-gray-300">
              {s.heading}
            </p>
            <h2 className="text-3xl sm:text-5xl font-black uppercase text-white leading-none tracking-tight drop-shadow">
              {s.subheading}
            </h2>
            <p className="text-sm text-gray-200 max-w-xs drop-shadow">
              {s.body}
            </p>
            <a
              href={s.ctaHref}
              className="mt-1 inline-flex items-center gap-2 px-5 py-2.5 bg-white text-black text-xs font-bold uppercase tracking-widest hover:bg-gray-100 transition-colors"
              style={
                s.align === 'center' ? { alignSelf: 'center' } :
                s.align === 'right'  ? { alignSelf: 'flex-end' } :
                {}
              }
            >
              {s.cta}
            </a>
          </div>
        </div>
      ))}

      {/* ── Left arrow ──────────────────────────────────────────────────── */}
      <button
        onClick={prev}
        className="absolute left-2 sm:left-3 top-1/2 -translate-y-1/2 z-20 w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-white/40 hover:bg-white/70 backdrop-blur-sm flex items-center justify-center text-black transition-colors"
        aria-label="Previous slide"
      >
        <ChevronLeft size={20} />
      </button>

      {/* ── Right arrow ─────────────────────────────────────────────────── */}
      <button
        onClick={next}
        className="absolute right-2 sm:right-3 top-1/2 -translate-y-1/2 z-20 w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-white/40 hover:bg-white/70 backdrop-blur-sm flex items-center justify-center text-black transition-colors"
        aria-label="Next slide"
      >
        <ChevronRight size={20} />
      </button>

      {/* ── Pagination dots ─────────────────────────────────────────────── */}
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2">
        {SLIDES.map((_, i) => (
          <button
            key={i}
            onClick={() => setCurrent(i)}
            aria-label={`Go to slide ${i + 1}`}
            className={[
              'rounded-full transition-all duration-300',
              i === current
                ? 'w-5 h-2 bg-white'
                : 'w-2 h-2 bg-white/40 hover:bg-white/70',
            ].join(' ')}
          />
        ))}
      </div>

    </div>
  )
}
