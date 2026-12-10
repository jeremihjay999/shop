'use client'

import { useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'

const MESSAGES = [
  'Free Shipping On All Orders above Ksh. 41,499/-',
  'New arrivals every week — browse the latest collection',
  'Pay on delivery available within Nairobi',
]

export function AnnouncementBar() {
  const [index, setIndex] = useState(0)

  const prev = () => setIndex(i => (i - 1 + MESSAGES.length) % MESSAGES.length)
  const next = () => setIndex(i => (i + 1) % MESSAGES.length)

  return (
    <div className="w-full bg-white border-b border-gray-200 py-2 px-4 flex items-center justify-between">
      <button
        onClick={prev}
        className="text-gray-500 hover:text-gray-900 transition-colors shrink-0 p-1"
        aria-label="Previous announcement"
      >
        <ChevronLeft size={15} />
      </button>

      <p className="text-xs text-center text-[#111111] italic flex-1 px-3 select-none">
        {MESSAGES[index]}
      </p>

      <button
        onClick={next}
        className="text-gray-500 hover:text-gray-900 transition-colors shrink-0 p-1"
        aria-label="Next announcement"
      >
        <ChevronRight size={15} />
      </button>
    </div>
  )
}
