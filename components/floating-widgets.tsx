'use client'

import { usePathname } from 'next/navigation'
import { Tag, MessageCircle } from 'lucide-react'

interface Props {
  whatsappNumber?: string
}

export function FloatingWidgets({ whatsappNumber }: Props) {
  const pathname = usePathname()

  const waHref = whatsappNumber
    ? `https://wa.me/${whatsappNumber.replace(/\D/g, '')}`
    : 'https://wa.me/'

  // Product pages pin a sticky add-to-cart bar to the mobile viewport bottom —
  // lift the FAB clear of it there; every other page keeps the default inset.
  const onProductRoute = pathname?.startsWith('/product/') ?? false
  const fabBottom = onProductRoute
    ? 'bottom-24 md:bottom-6'
    : 'bottom-6'

  return (
    <>
      {/* Right-edge Offers tab — desktop only; declutters phone viewports */}
      <div className="hidden md:block fixed right-0 top-1/2 -translate-y-1/2 z-50">
        <button
          className="flex flex-col items-center justify-center gap-1.5 bg-red-500 hover:bg-red-600 text-white px-2 py-4 rounded-l-lg shadow-lg transition-colors"
          aria-label="Offers"
        >
          <Tag size={14} className="-rotate-90" />
          <span
            className="text-[10px] font-bold tracking-widest uppercase"
            style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}
          >
            Offers
          </span>
        </button>
      </div>

      {/* Bottom-right WhatsApp FAB */}
      <a
        href={waHref}
        target="_blank"
        rel="noopener noreferrer"
        className={`fixed right-6 ${fabBottom} z-50 rounded-full flex items-center justify-center shadow-xl transition-transform hover:scale-110`}
        style={{ backgroundColor: '#25D366', width: '52px', height: '52px' }}
        aria-label="Chat on WhatsApp"
      >
        <MessageCircle size={26} className="text-white fill-white" strokeWidth={1.5} />
      </a>
    </>
  )
}
