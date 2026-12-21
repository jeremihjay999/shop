'use client'

// Product display rule: always show productName, brand, model, variant, sellingPrice.
// Never show category on product surfaces.

import Link from 'next/link'
import { Package } from 'lucide-react'
import { resolveImage, productUrl, type ProductGroup } from '@/lib/products'
import { formatPrice, cn } from '@/lib/utils'

interface Props {
  group: ProductGroup
}

export function ProductCard({ group }: Props) {
  const image    = resolveImage(group.primaryImage)
  const isBase64 = group.primaryImage?.startsWith('data:')

  const inStock = group.variants.some(
    v => v.stock > 0 || v.branches.some(b => b.stock > 0)
  )

  const variantLabels = [...new Set(
    group.variants.map(v => v.variant.trim()).filter(Boolean)
  )]
  const hasVariants = variantLabels.length > 1

  const identity = [group.brand, group.model].filter(Boolean).join(' · ')

  const priceDisplay = group.priceMin === group.priceMax
    ? formatPrice(group.priceMin)
    : `${formatPrice(group.priceMin)} – ${formatPrice(group.priceMax)}`

  return (
    <Link
      href={productUrl(group.brand, group.model, group.variants[0]?._id)}
      className={cn(
        'bg-white border border-gray-200 flex flex-col text-left w-full',
        'hover:border-gray-400 hover:shadow-md transition-all group',
        'focus:outline-none focus-visible:ring-2 focus-visible:ring-black',
        !inStock && 'opacity-60'
      )}
      aria-label={`View ${group.productName}`}
    >
      <div className="relative w-full aspect-square bg-gray-50 overflow-hidden">
        {image && !isBase64
          ? <img src={image} alt={group.productName} className="w-full h-full object-contain p-4 group-hover:scale-105 transition-transform duration-300" /> // eslint-disable-line @next/next/no-img-element
          : <div className="w-full h-full flex items-center justify-center"><Package size={36} className="text-gray-200" /></div>
        }
        {!inStock && (
          <div className="absolute inset-0 flex items-center justify-center bg-white/70">
            <span className="bg-black text-white text-[10px] font-bold tracking-widest uppercase px-3 py-1">Out of Stock</span>
          </div>
        )}
        {hasVariants && inStock && (
          <div className="absolute bottom-2 left-2 bg-black/70 text-white text-[9px] font-bold tracking-widest uppercase px-2 py-0.5">
            {variantLabels.length} options
          </div>
        )}
      </div>

      <div className="flex flex-col flex-1 p-3 gap-1.5 border-t border-gray-100">
        {identity && <p className="text-[10px] text-gray-400 truncate leading-snug">{identity}</p>}
        <h3 className="text-xs font-semibold text-gray-900 leading-snug line-clamp-2 flex-1">{group.productName}</h3>
        <div className="flex items-center justify-between gap-2 mt-auto pt-1">
          <span className="text-sm font-bold text-black leading-tight">{priceDisplay}</span>
          <span className={cn(
            'shrink-0 px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-widest transition-colors',
            inStock ? 'bg-black text-white group-hover:bg-gray-800' : 'bg-gray-100 text-gray-400'
          )}>View</span>
        </div>
      </div>
    </Link>
  )
}
