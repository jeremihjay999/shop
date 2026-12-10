'use client'

import { useState, useEffect, useRef } from 'react'
import Link from 'next/link'
import { ChevronDown, ChevronUp } from 'lucide-react'
import type { CategoryMenuItem } from '@/lib/products'

interface Props {
  items:   CategoryMenuItem[]
  onClose: () => void
}

const VISIBLE_COUNT = 4

function slugify(str: string) {
  return encodeURIComponent(str.trim())
}

function CategoryColumn({ item }: { item: CategoryMenuItem }) {
  const [expanded, setExpanded] = useState(false)
  const hasMore = item.productNames.length > VISIBLE_COUNT
  const visible = expanded ? item.productNames : item.productNames.slice(0, VISIBLE_COUNT)

  return (
    <div className="flex flex-col gap-2">
      {/* Category heading */}
      <Link
        href={`/products?category=${slugify(item.category)}`}
        className="text-base font-bold tracking-wide uppercase text-white border-b border-white/10 pb-2 mb-1 hover:text-gray-300 transition-colors"
      >
        {item.category}
      </Link>

      {/* Product names */}
      <ul className="flex flex-col gap-1.5">
        {visible.map(name => (
          <li key={name}>
            <Link
              href={`/products?category=${slugify(item.category)}&search=${slugify(name)}`}
              className="text-base font-medium text-neutral-300 hover:text-white transition-colors leading-snug"
            >
              {name}
            </Link>
          </li>
        ))}
      </ul>

      {/* Expand / collapse */}
      {hasMore && (
        <button
          onClick={() => setExpanded(v => !v)}
          className="flex items-center gap-1 text-xs font-semibold text-neutral-400 hover:text-white transition-colors mt-1 self-start"
        >
          {expanded ? (
            <><ChevronUp size={12} /> LESS</>
          ) : (
            <><ChevronDown size={12} /> {item.productNames.length - VISIBLE_COUNT} MORE</>
          )}
        </button>
      )}
    </div>
  )
}

export function ShopMegaMenu({ items, onClose }: Props) {
  const ref = useRef<HTMLDivElement>(null)

  // Close on outside click
  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        onClose()
      }
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [onClose])

  // Close on Escape
  useEffect(() => {
    function handleKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', handleKey)
    return () => document.removeEventListener('keydown', handleKey)
  }, [onClose])

  if (items.length === 0) return null

  return (
    <div
      ref={ref}
      className="absolute left-0 right-0 top-full z-40 bg-black border-t border-white/20 shadow-2xl"
    >
      {/* Scrollable inner */}
      <div className="max-h-[65vh] overflow-y-auto scrollbar-thin scrollbar-thumb-neutral-700 scrollbar-track-transparent">
        <div className="max-w-5xl mx-auto px-6 py-8">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-x-10 gap-y-10">
            {items.map(item => (
              <CategoryColumn key={item.category} item={item} />
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
