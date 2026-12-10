'use client'

// Product display rule (see .kiro/steering/product-display-rules.md):
// Always show: productName, brand, model, variant, sellingPrice
// Never show:  category on product surfaces

import { ShoppingCart, Package } from 'lucide-react'
import { useProductModal } from '@/context/product-modal-context'
import { useCart } from '@/context/cart-context'
import { resolveImage, type Product } from '@/lib/products'
import { formatPrice, cn } from '@/lib/utils'

interface Props {
  product: Product
}

export function ProductCard({ product }: Props) {
  const { openModal } = useProductModal()
  const { items }     = useCart()

  const image    = resolveImage(product.images?.[0])
  const isBase64 = product.images?.[0]?.startsWith('data:')
  const inStock  = product.branches.some(b => b.stock > 0) || product.stock > 0

  const cartQty = items
    .filter(i => i.productId === product._id)
    .reduce((s, i) => s + i.quantity, 0)

  // Product display rule: brand · model · variant — all shown if available
  const identity = [product.brand, product.model, product.variant]
    .filter(Boolean).join(' · ')

  return (
    <button
      type="button"
      onClick={() => openModal(product)}
      className={cn(
        'bg-white border border-gray-200 flex flex-col text-left w-full',
        'hover:border-gray-400 hover:shadow-md transition-all group',
        'focus:outline-none focus-visible:ring-2 focus-visible:ring-black',
        !inStock && 'opacity-60'
      )}
      aria-label={`View ${product.productName}`}
    >
      {/* ── Image ──────────────────────────────────────────────────────── */}
      <div className="relative w-full aspect-square bg-gray-50 overflow-hidden">
        {image && !isBase64 ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={image}
            alt={product.productName}
            className="w-full h-full object-contain p-4 group-hover:scale-105 transition-transform duration-300"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <Package size={36} className="text-gray-200" />
          </div>
        )}

        {/* Out of stock overlay */}
        {!inStock && (
          <div className="absolute inset-0 flex items-center justify-center bg-white/70">
            <span className="bg-black text-white text-[10px] font-bold tracking-widest uppercase px-3 py-1">
              Out of Stock
            </span>
          </div>
        )}

        {/* Cart badge */}
        {cartQty > 0 && (
          <div className="absolute top-2 right-2 min-w-[20px] h-5 flex items-center justify-center bg-black text-white text-[10px] font-bold px-1">
            {cartQty}
          </div>
        )}
      </div>

      {/* ── Info ───────────────────────────────────────────────────────── */}
      <div className="flex flex-col flex-1 p-3 gap-1.5 border-t border-gray-100">
        {/* brand · model · variant */}
        {identity && (
          <p className="text-[10px] text-gray-400 truncate leading-snug">
            {identity}
          </p>
        )}

        {/* productName */}
        <h3 className="text-xs font-semibold text-gray-900 leading-snug line-clamp-2 flex-1">
          {product.productName}
        </h3>

        {/* Price + Add to Cart */}
        <div className="flex items-center justify-between gap-2 mt-auto pt-1">
          <span className="text-sm font-bold text-black">
            {formatPrice(product.sellingPrice)}
          </span>
          <span className={cn(
            'shrink-0 flex items-center gap-1 px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-widest transition-colors',
            inStock
              ? 'bg-black text-white group-hover:bg-gray-800'
              : 'bg-gray-100 text-gray-400'
          )}>
            <ShoppingCart size={10} />
            Add
          </span>
        </div>
      </div>
    </button>
  )
}
