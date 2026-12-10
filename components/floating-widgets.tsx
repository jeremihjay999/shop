'use client'

import { Tag, MessageCircle } from 'lucide-react'

interface Props {
  whatsappNumber?: string
}

export function FloatingWidgets({ whatsappNumber }: Props) {
  const waHref = whatsappNumber
    ? `https://wa.me/${whatsappNumber.replace(/\D/g, '')}`
    : 'https://wa.me/'

  return (
    <>
      {/* Right-edge Offers tab */}
      <div className="fixed right-0 top-1/2 -translate-y-1/2 z-50">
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
        className="fixed bottom-6 right-6 z-50 w-13 h-13 rounded-full flex items-center justify-center shadow-xl transition-transform hover:scale-110"
        style={{ backgroundColor: '#25D366', width: '52px', height: '52px' }}
        aria-label="Chat on WhatsApp"
      >
        <MessageCircle size={26} className="text-white fill-white" strokeWidth={1.5} />
      </a>
    </>
  )
}
