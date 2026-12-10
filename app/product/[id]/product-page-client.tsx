'use client'

// Product display rule: show productName, brand, model, variant, price always.
// Never show category. See .kiro/steering/product-display-rules.md

import { useState, useCallback } from 'react'
import { ShoppingCart, Package, Check, Plus, Minus, ChevronLeft, ChevronRight } from 'lucide-react'
import { useCart } from '@/context/cart-context'
import { resolveImage, type Product, type BranchStock } from '@/lib/products'
import { formatPrice, cn } from '@/lib/utils'

interface Props {
  product: Product
}

export function ProductPageClient({ product }: Props) {
  const { addItem, updateQty, items } = useCart()

  // Image gallery
  const images = product.images.filter(Boolean)
  const [activeImg, setActiveImg] = useState(0)

  function prevImg() { setActiveImg(i => (i - 1 + images.length) % images.length) }
  function nextImg() { setActiveImg(i => (i + 1) % images.length) }

  // Branch + qty
  const branches: BranchStock[] = product.branches.length > 0
    ? product.branches
    : product.stock > 0
      ? [{ branchId: 'default', branchName: 'In Store', stock: product.stock }]
      : []

  const [selectedBranchId, setSelectedBranchId] = useState(branches[0]?.branchId ?? '')
  const [qty,              setQty]              = useState(1)
  const [added,            setAdded]            = useState(false)

  const selectedBranch      = branches.find(b => b.branchId === selectedBranchId) ?? branches[0] ?? null
  const hasMultipleBranches = branches.length > 1
  const maxQty              = selectedBranch?.stock ?? 0
  const inStock             = maxQty > 0

  const stockLabel = !inStock
    ? 'Out of stock'
    : maxQty <= 3  ? `Only ${maxQty} left`
    : maxQty <= 10 ? 'Low stock'
    : 'In stock'

  const stockColor = !inStock
    ? 'text-red-500'
    : maxQty <= 3  ? 'text-orange-500'
    : maxQty <= 10 ? 'text-amber-600'
    : 'text-green-600'

  const handleAdd = useCallback(() => {
    if (!selectedBranch || !inStock) return
    const existing = items.find(
      i => i.productId === product._id && i.branchId === selectedBranch.branchId
    )
    if (existing) {
      updateQty(product._id, selectedBranch.branchId, existing.quantity + qty)
    } else {
      for (let i = 0; i < qty; i++) addItem(product, selectedBranch)
    }
    setAdded(true)
    setTimeout(() => setAdded(false), 2000)
  }, [product, selectedBranch, qty, inStock, items, addItem, updateQty])

  // Product display rule: brand · model · variant
  const identity = [product.brand, product.model, product.variant].filter(Boolean).join(' · ')

  const activeImageUrl = images.length > 0
    ? resolveImage(images[activeImg])
    : null
  const isBase64 = images[activeImg]?.startsWith('data:')

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-8 lg:gap-12">

      {/* ── Image gallery ─────────────────────────────────────────────── */}
      <div className="space-y-3">
        {/* Main image */}
        <div className="relative aspect-square bg-white border border-gray-200 overflow-hidden group">
          {activeImageUrl && !isBase64 ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={activeImageUrl}
              alt={product.productName}
              className="w-full h-full object-contain p-6"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center">
              <Package size={64} className="text-gray-200" />
            </div>
          )}

          {/* Gallery arrows — only if multiple images */}
          {images.length > 1 && (
            <>
              <button
                onClick={prevImg}
                className="absolute left-2 top-1/2 -translate-y-1/2 w-8 h-8 bg-white border border-gray-200 shadow flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity hover:bg-black hover:text-white hover:border-black"
                aria-label="Previous image"
              >
                <ChevronLeft size={16} />
              </button>
              <button
                onClick={nextImg}
                className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 bg-white border border-gray-200 shadow flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity hover:bg-black hover:text-white hover:border-black"
                aria-label="Next image"
              >
                <ChevronRight size={16} />
              </button>
            </>
          )}
        </div>

        {/* Thumbnails */}
        {images.length > 1 && (
          <div className="flex gap-2 overflow-x-auto scrollbar-hide">
            {images.map((img, i) => {
              const url = resolveImage(img)
              const b64 = img.startsWith('data:')
              return (
                <button
                  key={i}
                  onClick={() => setActiveImg(i)}
                  className={cn(
                    'w-16 h-16 shrink-0 border overflow-hidden bg-white flex items-center justify-center transition-colors',
                    i === activeImg ? 'border-black' : 'border-gray-200 hover:border-gray-400'
                  )}
                >
                  {url && !b64 ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={url} alt="" className="w-full h-full object-contain p-1" />
                  ) : (
                    <Package size={16} className="text-gray-200" />
                  )}
                </button>
              )
            })}
          </div>
        )}
      </div>

      {/* ── Product info ──────────────────────────────────────────────── */}
      <div className="flex flex-col gap-5">

        {/* Identity — brand · model · variant then productName */}
        <div>
          {identity && (
            <p className="text-sm text-gray-400 mb-1">{identity}</p>
          )}
          <h1 className="text-2xl font-black text-gray-900 leading-tight">
            {product.productName}
          </h1>
          <p className="text-2xl font-black text-black mt-2">
            {formatPrice(product.sellingPrice)}
          </p>
          <p className={cn('text-sm font-semibold mt-1', stockColor)}>
            {stockLabel}
          </p>
        </div>

        {/* Description */}
        {product.description && (
          <p className="text-sm text-gray-600 leading-relaxed border-t border-gray-100 pt-4">
            {product.description}
          </p>
        )}

        {/* Branch selector */}
        {hasMultipleBranches && (
          <div className="border-t border-gray-100 pt-4 space-y-2">
            <p className="text-xs font-bold tracking-widest uppercase text-gray-500">
              Select Branch
            </p>
            <div className="flex flex-wrap gap-2">
              {branches.map(b => {
                const out = b.stock === 0
                return (
                  <button
                    key={b.branchId}
                    onClick={() => !out && setSelectedBranchId(b.branchId)}
                    disabled={out}
                    className={cn(
                      'px-3 py-2 text-xs font-semibold border transition-colors',
                      out
                        ? 'border-gray-100 text-gray-300 cursor-not-allowed bg-gray-50'
                        : selectedBranchId === b.branchId
                          ? 'bg-black text-white border-black'
                          : 'bg-white text-gray-700 border-gray-300 hover:border-black'
                    )}
                  >
                    <span className="block font-bold">{b.branchName}</span>
                    <span className={cn('text-[10px]', out ? 'text-gray-300' : stockColor)}>
                      {out ? 'Out of stock' : `${b.stock} in stock`}
                    </span>
                  </button>
                )
              })}
            </div>
            <p className="text-[10px] text-gray-400 italic">Prices may vary per branch</p>
          </div>
        )}

        {/* Quantity + Add */}
        <div className="border-t border-gray-100 pt-4 flex flex-col gap-3">
          <div className="flex items-center gap-4">
            <p className="text-xs font-bold tracking-widest uppercase text-gray-500">Qty</p>
            <div className="flex items-center border border-gray-200">
              <button
                onClick={() => setQty(q => Math.max(1, q - 1))}
                disabled={qty <= 1}
                className="w-9 h-9 flex items-center justify-center text-gray-500 hover:bg-gray-100 disabled:opacity-30 transition-colors"
              >
                <Minus size={13} />
              </button>
              <span className="w-10 text-center text-sm font-bold text-gray-900">{qty}</span>
              <button
                onClick={() => setQty(q => Math.min(maxQty, q + 1))}
                disabled={qty >= maxQty}
                className="w-9 h-9 flex items-center justify-center text-gray-500 hover:bg-gray-100 disabled:opacity-30 transition-colors"
              >
                <Plus size={13} />
              </button>
            </div>
          </div>

          <button
            onClick={handleAdd}
            disabled={!inStock || added}
            className={cn(
              'w-full flex items-center justify-center gap-2 py-4 text-sm font-bold uppercase tracking-widest transition-all',
              added
                ? 'bg-green-600 text-white'
                : !inStock
                  ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                  : 'bg-black hover:bg-gray-900 text-white'
            )}
          >
            {added
              ? <><Check size={16} /> Added to Cart</>
              : <><ShoppingCart size={16} /> Add to Cart</>
            }
          </button>
        </div>

      </div>
    </div>
  )
}
