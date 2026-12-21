'use client'

import { cn } from '@/lib/utils'
import type { ProductVariant } from '@/lib/products'

interface Props {
  variants:          ProductVariant[]
  selectedVariantId: string
  onSelect:          (v: ProductVariant) => void
}

export function VariantPicker({ variants, selectedVariantId, onSelect }: Props) {
  // If every variant label is empty, or there is only one variant, don't render
  const labelled = variants.filter(v => v.variant.trim())
  if (variants.length <= 1 && !labelled.length) return null
  if (variants.length <= 1) return null

  // Deduplicate labels — keep the first variant per unique normalised label.
  // Multiple POS docs can share the same variant string (e.g. two "black" SKUs
  // for different sizes entered inconsistently). We surface each label once and
  // point it at the first matching variant.
  const seen  = new Map<string, ProductVariant>()
  for (const v of variants) {
    const key = v.variant.trim().toLowerCase()
    if (!seen.has(key)) seen.set(key, v)
  }

  // Also include any variants with no label as a single "Standard" pill
  const hasBlank = variants.some(v => !v.variant.trim())
  if (hasBlank) {
    const blankKey = '__blank__'
    if (!seen.has(blankKey)) {
      seen.set(blankKey, variants.find(v => !v.variant.trim())!)
    }
  }

  // Determine which key is currently selected
  const selectedLabel = variants
    .find(v => v._id === selectedVariantId)
    ?.variant.trim().toLowerCase() ?? ''

  return (
    <div className="space-y-2">
      <p className="text-xs font-black uppercase tracking-widest text-gray-500">
        Variant
      </p>
      <div className="flex flex-wrap gap-2">
        {Array.from(seen.entries()).map(([key, v]) => {
          const label   = key === '__blank__' ? 'Standard' : v.variant.trim()
          const isActive = key === '__blank__'
            ? !selectedLabel
            : selectedLabel === key
          const totalStock = v.branches.length
            ? v.branches.reduce((s, b) => s + b.stock, 0)
            : v.stock
          const outOfStock = totalStock === 0

          return (
            <button
              key={key}
              type="button"
              onClick={() => !outOfStock && onSelect(v)}
              disabled={outOfStock}
              className={cn(
                'px-3 py-1.5 text-xs font-semibold border transition-colors',
                outOfStock
                  ? 'border-gray-100 text-gray-300 bg-gray-50 cursor-not-allowed line-through'
                  : isActive
                    ? 'bg-black text-white border-black'
                    : 'bg-white text-gray-700 border-gray-300 hover:border-black hover:text-black'
              )}
              aria-pressed={isActive}
              aria-label={`${label}${outOfStock ? ' — out of stock' : ''}`}
            >
              {label}
            </button>
          )
        })}
      </div>
    </div>
  )
}
