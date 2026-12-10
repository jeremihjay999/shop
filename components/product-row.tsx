'use client'

import { useRef } from 'react'
import Link from 'next/link'
import { ChevronLeft, ChevronRight, ArrowRight, Package } from 'lucide-react'
import { useCart } from '@/context/cart-context'
import { useProductModal } from '@/context/product-modal-context'
import { resolveImage, type Product } from '@/lib/products'
import { formatPrice } from '@/lib/utils'

interface Props {
  title:    string
  products: Product[]
  viewAllHref?: string
}

// Card width + gap in px — must match the CSS below
const CARD_W  = 180
const CARD_GAP = 16

export function ProductRow({ title, products, viewAllHref = '/#catalogue' }: Props) {
  const scrollRef = useRef<HTMLDivElement>(null)

  function scroll(dir: 'left' | 'right') {
    if (!scrollRef.current) return
    // Scroll exactly 3 cards at a time
    const delta = (CARD_W + CARD_GAP) * 3 * (dir === 'right' ? 1 : -1)
    scrollRef.current.scrollBy({ left: delta, behavior: 'smooth' })
  }

  if (!products.length) return null

  return (
    <section className="py-8 border-b border-gray-100">
      {/* ── Header ───────────────────────────────────────────────────────── */}
      <div className="max-w-7xl mx-auto px-4 flex items-center justify-between mb-4">
        <h2 className="text-sm font-black uppercase tracking-widest text-gray-900">
          {title}
        </h2>
        <Link
          href={viewAllHref}
          className="flex items-center gap-1 text-xs font-semibold uppercase tracking-widest text-gray-500 hover:text-black transition-colors"
        >
          View All <ArrowRight size={12} />
        </Link>
      </div>

      {/* ── Scroll container + arrows ─────────────────────────────────────── */}
      <div className="relative group/row">
        {/* Left arrow */}
        <button
          onClick={() => scroll('left')}
          aria-label="Scroll left"
          className="absolute left-0 top-1/2 -translate-y-1/2 z-10
            w-8 h-8 bg-white border border-gray-200 shadow-md
            flex items-center justify-center
            opacity-0 group-hover/row:opacity-100 transition-opacity
            hover:bg-black hover:text-white hover:border-black"
        >
          <ChevronLeft size={16} />
        </button>

        {/* Right arrow */}
        <button
          onClick={() => scroll('right')}
          aria-label="Scroll right"
          className="absolute right-0 top-1/2 -translate-y-1/2 z-10
            w-8 h-8 bg-white border border-gray-200 shadow-md
            flex items-center justify-center
            opacity-0 group-hover/row:opacity-100 transition-opacity
            hover:bg-black hover:text-white hover:border-black"
        >
          <ChevronRight size={16} />
        </button>

        {/* Cards */}
        <div
          ref={scrollRef}
          className="flex gap-4 overflow-x-auto scroll-smooth
            scrollbar-hide px-4 max-w-7xl mx-auto
            [&>*]:shrink-0"
          style={{ scrollSnapType: 'x mandatory' }}
        >
          {products.map(p => (
            <RowCard key={p._id} product={p} />
          ))}

          {/* Ghost card — partial peek to signal more content */}
          <div className="w-6 shrink-0" aria-hidden />
        </div>
      </div>
    </section>
  )
}

// ── Individual card ───────────────────────────────────────────────────────────
function RowCard({ product }: { product: Product }) {
  const { openModal } = useProductModal()
  const { items }     = useCart()

  const image    = resolveImage(product.images?.[0])
  const isBase64 = product.images?.[0]?.startsWith('data:')
  const inStock  = product.branches.some(b => b.stock > 0) || product.stock > 0
  const cartQty  = items.filter(i => i.productId === product._id).reduce((s, i) => s + i.quantity, 0)

  // Product display rule: brand · model · variant — no category
  const identity = [product.brand, product.model, product.variant]
    .filter(Boolean).join(' · ')

  return (
    <button
      type="button"
      onClick={() => openModal(product)}
      className="bg-white border border-gray-200 flex flex-col hover:border-gray-400 hover:shadow-md transition-all text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-black group"
      style={{ width: CARD_W, scrollSnapAlign: 'start' }}
      aria-label={`View ${product.productName}`}
    >
      {/* Image */}
      <div className="relative bg-gray-50 overflow-hidden" style={{ height: CARD_W }}>
        {image && !isBase64 ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={image}
            alt={product.productName}
            className="w-full h-full object-contain p-3 group-hover:scale-105 transition-transform duration-300"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <Package size={32} className="text-gray-200" />
          </div>
        )}

        {!inStock && (
          <div className="absolute inset-0 bg-white/60 flex items-center justify-center">
            <span className="bg-black text-white text-[9px] font-bold tracking-widest uppercase px-2 py-0.5">
              Out of stock
            </span>
          </div>
        )}

        {cartQty > 0 && (
          <div className="absolute top-1.5 right-1.5 min-w-[18px] h-[18px] flex items-center justify-center bg-black text-white text-[9px] font-bold px-1">
            {cartQty}
          </div>
        )}
      </div>

      {/* Info */}
      <div className="flex flex-col flex-1 p-2.5 gap-1.5">
        {identity && (
          <p className="text-[9px] text-gray-400 truncate leading-snug">{identity}</p>
        )}
        <p className="text-xs font-semibold text-gray-900 leading-snug line-clamp-2 flex-1">
          {product.productName}
        </p>
        <div className="mt-auto flex items-center justify-between gap-1 pt-1">
          <span className="text-xs font-bold text-black">{formatPrice(product.sellingPrice)}</span>
          <span className={`text-[10px] font-bold uppercase tracking-widest px-2 py-1 ${
            inStock ? 'bg-black text-white group-hover:bg-gray-800' : 'bg-gray-100 text-gray-400'
          }`}>
            Add
          </span>
        </div>
      </div>
    </button>
  )
}
