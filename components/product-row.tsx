'use client'

import { useRef } from 'react'
import Link from 'next/link'
import { ChevronLeft, ChevronRight, ArrowRight, Package } from 'lucide-react'
import { resolveImage, productUrl, type ProductGroup } from '@/lib/products'
import { formatPrice, cn } from '@/lib/utils'

interface Props {
  title:        string
  groups:       ProductGroup[]
  viewAllHref?: string
}

const CARD_W   = 180
const CARD_GAP = 16

export function ProductRow({ title, groups, viewAllHref = '/#catalogue' }: Props) {
  const scrollRef = useRef<HTMLDivElement>(null)

  function scroll(dir: 'left' | 'right') {
    if (!scrollRef.current) return
    scrollRef.current.scrollBy({ left: (CARD_W + CARD_GAP) * 3 * (dir === 'right' ? 1 : -1), behavior: 'smooth' })
  }

  if (!groups.length) return null

  return (
    <section className="py-8 border-b border-gray-100">
      <div className="max-w-7xl mx-auto px-4 flex items-center justify-between mb-4">
        <h2 className="text-sm font-black uppercase tracking-widest text-gray-900">{title}</h2>
        <Link href={viewAllHref} className="flex items-center gap-1 text-xs font-semibold uppercase tracking-widest text-gray-500 hover:text-black transition-colors">
          View All <ArrowRight size={12} />
        </Link>
      </div>

      <div className="relative group/row">
        <button onClick={() => scroll('left')} aria-label="Scroll left"
          className="absolute left-0 top-1/2 -translate-y-1/2 z-10 w-8 h-8 bg-white border border-gray-200 shadow-md flex items-center justify-center opacity-0 group-hover/row:opacity-100 transition-opacity hover:bg-black hover:text-white hover:border-black">
          <ChevronLeft size={16} />
        </button>
        <button onClick={() => scroll('right')} aria-label="Scroll right"
          className="absolute right-0 top-1/2 -translate-y-1/2 z-10 w-8 h-8 bg-white border border-gray-200 shadow-md flex items-center justify-center opacity-0 group-hover/row:opacity-100 transition-opacity hover:bg-black hover:text-white hover:border-black">
          <ChevronRight size={16} />
        </button>

        <div ref={scrollRef} className="flex gap-4 overflow-x-auto scroll-smooth scrollbar-hide px-4 max-w-7xl mx-auto [&>*]:shrink-0" style={{ scrollSnapType: 'x mandatory' }}>
          {groups.map(g => (
            <RowCard key={`${g.brand}|||${g.model}|||${g.variants[0]?._id ?? ''}`} group={g} />
          ))}
          <div className="w-6 shrink-0" aria-hidden />
        </div>
      </div>
    </section>
  )
}

function RowCard({ group }: { group: ProductGroup }) {
  const image    = resolveImage(group.primaryImage)
  const isBase64 = group.primaryImage?.startsWith('data:')
  const inStock  = group.variants.some(v => v.stock > 0 || v.branches.some(b => b.stock > 0))

  const variantLabels = [...new Set(group.variants.map(v => v.variant.trim()).filter(Boolean))]
  const hasVariants   = variantLabels.length > 1
  const identity      = [group.brand, group.model].filter(Boolean).join(' · ')

  const priceDisplay = group.priceMin === group.priceMax
    ? formatPrice(group.priceMin)
    : `${formatPrice(group.priceMin)} – ${formatPrice(group.priceMax)}`

  return (
    <Link
      href={productUrl(group.brand, group.model, group.variants[0]?._id)}
      className="bg-white border border-gray-200 flex flex-col hover:border-gray-400 hover:shadow-md transition-all text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-black group"
      style={{ width: CARD_W, scrollSnapAlign: 'start' }}
      aria-label={`View ${group.productName}`}
    >
      <div className="relative bg-gray-50 overflow-hidden" style={{ height: CARD_W }}>
        {image && !isBase64
          ? <img src={image} alt={group.productName} className="w-full h-full object-contain p-3 group-hover:scale-105 transition-transform duration-300" /> // eslint-disable-line @next/next/no-img-element
          : <div className="w-full h-full flex items-center justify-center"><Package size={32} className="text-gray-200" /></div>
        }
        {!inStock && (
          <div className="absolute inset-0 bg-white/60 flex items-center justify-center">
            <span className="bg-black text-white text-[9px] font-bold tracking-widest uppercase px-2 py-0.5">Out of stock</span>
          </div>
        )}
        {hasVariants && inStock && (
          <div className="absolute bottom-1.5 left-1.5 bg-black/70 text-white text-[8px] font-bold tracking-widest uppercase px-1.5 py-0.5">
            {variantLabels.length} options
          </div>
        )}
      </div>

      <div className="flex flex-col flex-1 p-2.5 gap-1.5">
        {identity && <p className="text-[9px] text-gray-400 truncate leading-snug">{identity}</p>}
        <p className="text-xs font-semibold text-gray-900 leading-snug line-clamp-2 flex-1">{group.productName}</p>
        <div className="mt-auto flex items-center justify-between gap-1 pt-1">
          <span className="text-xs font-bold text-black leading-tight">{priceDisplay}</span>
          <span className={cn('text-[10px] font-bold uppercase tracking-widest px-2 py-1',
            inStock ? 'bg-black text-white group-hover:bg-gray-800' : 'bg-gray-100 text-gray-400')}>
            View
          </span>
        </div>
      </div>
    </Link>
  )
}
