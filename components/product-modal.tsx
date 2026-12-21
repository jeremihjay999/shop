'use client'

import { useState, useEffect, useCallback } from 'react'
import Link from 'next/link'
import { X, Plus, Minus, ShoppingCart, Package, ArrowRight, Check } from 'lucide-react'
import { useProductModal } from '@/context/product-modal-context'
import { useCart } from '@/context/cart-context'
import { resolveImage, productUrl, type ProductVariant, type BranchStock } from '@/lib/products'
import { formatPrice, cn } from '@/lib/utils'

export function ProductModal() {
  const { group, closeModal } = useProductModal()
  const { addItem, updateQty, items } = useCart()

  const [selectedVariant,  setSelectedVariant]  = useState<ProductVariant | null>(null)
  const [selectedBranchId, setSelectedBranchId] = useState<string>('')
  const [qty,              setQty]              = useState(1)
  const [added,            setAdded]            = useState(false)

  // Reset state when group changes
  useEffect(() => {
    if (!group) return
    const first = group.variants[0] ?? null
    setSelectedVariant(first)
    const branches = resolveBranches(first)
    setSelectedBranchId(branches[0]?.branchId ?? '')
    setQty(1)
    setAdded(false)
  }, [group?.brand, group?.model]) // eslint-disable-line react-hooks/exhaustive-deps

  // Also reset branch when variant changes
  useEffect(() => {
    if (!selectedVariant) return
    const branches = resolveBranches(selectedVariant)
    setSelectedBranchId(branches[0]?.branchId ?? '')
    setQty(1)
  }, [selectedVariant?._id]) // eslint-disable-line react-hooks/exhaustive-deps

  function resolveBranches(v: ProductVariant | null): BranchStock[] {
    if (!v) return []
    if (v.branches.length > 0) return v.branches
    if (v.stock > 0) return [{ branchId: 'default', branchName: 'In Store', stock: v.stock }]
    return []
  }

  // Close on Escape
  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') closeModal() }
    document.addEventListener('keydown', handler)
    return () => document.removeEventListener('keydown', handler)
  }, [closeModal])

  // Lock body scroll
  useEffect(() => {
    document.body.style.overflow = group ? 'hidden' : ''
    return () => { document.body.style.overflow = '' }
  }, [!!group]) // eslint-disable-line react-hooks/exhaustive-deps

  const handleAdd = useCallback(() => {
    if (!group || !selectedVariant) return
    const branches = resolveBranches(selectedVariant)
    const branch   = branches.find(b => b.branchId === selectedBranchId) ?? branches[0]
    if (!branch || branch.stock === 0) return

    const flatProduct = {
      _id:          selectedVariant._id,
      productName:  group.productName,
      brand:        group.brand,
      model:        group.model,
      variant:      selectedVariant.variant,
      category:     group.category,
      description:  '',
      sellingPrice: selectedVariant.sellingPrice,
      stock:        selectedVariant.stock,
      images:       selectedVariant.images,
      branches:     selectedVariant.branches,
    }

    const existing = items.find(
      i => i.productId === selectedVariant._id && i.branchId === branch.branchId
    )
    if (existing) {
      updateQty(selectedVariant._id, branch.branchId, existing.quantity + qty)
    } else {
      for (let n = 0; n < qty; n++) addItem(flatProduct, branch)
    }
    setAdded(true)
    setTimeout(() => { setAdded(false); closeModal() }, 1200)
  }, [group, selectedVariant, selectedBranchId, qty, items, addItem, updateQty, closeModal])

  if (!group || !selectedVariant) return null

  const branches      = resolveBranches(selectedVariant)
  const selectedBranch = branches.find(b => b.branchId === selectedBranchId) ?? branches[0] ?? null
  const maxQty         = selectedBranch?.stock ?? 0
  const inStock        = maxQty > 0

  const image    = resolveImage(selectedVariant.images[0] ?? group.primaryImage)
  const isBase64 = (selectedVariant.images[0] ?? group.primaryImage)?.startsWith('data:')
  const identity = [group.brand, group.model, selectedVariant.variant].filter(Boolean).join(' · ')

  const hasMultipleBranches  = branches.length > 1
  const hasMultipleVariants  = group.variants.length > 1

  const variantLabels = [...new Map(
    group.variants.map(v => [v.variant.trim().toLowerCase(), v])
  ).entries()]

  const stockLabel =
    !inStock     ? 'Out of stock'
    : maxQty <= 3  ? `Only ${maxQty} left`
    : maxQty <= 10 ? 'Low stock'
    : 'In stock'

  const stockColor =
    !inStock     ? 'text-red-500'
    : maxQty <= 3  ? 'text-orange-500'
    : maxQty <= 10 ? 'text-amber-600'
    : 'text-green-600'

  return (
    <>
      <div className="fixed inset-0 z-[200] bg-black/50 backdrop-blur-sm" onClick={closeModal} aria-hidden />

      <div role="dialog" aria-modal className="fixed inset-0 z-[201] flex items-center justify-center p-4">
        <div className="bg-white w-full max-w-md shadow-2xl flex flex-col max-h-[90vh] overflow-y-auto">

          {/* Header */}
          <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
            <p className="text-xs font-bold tracking-widest uppercase text-gray-400">Quick Add</p>
            <button onClick={closeModal} className="text-gray-400 hover:text-black transition-colors" aria-label="Close">
              <X size={18} />
            </button>
          </div>

          {/* Identity */}
          <div className="flex gap-4 px-5 py-4 border-b border-gray-100">
            <div className="w-20 h-20 shrink-0 bg-gray-50 border border-gray-100 overflow-hidden flex items-center justify-center">
              {image && !isBase64 ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={image} alt={group.productName} className="w-full h-full object-contain p-2" />
              ) : (
                <Package size={28} className="text-gray-200" />
              )}
            </div>
            <div className="flex-1 min-w-0">
              {identity && <p className="text-xs text-gray-400 truncate mb-0.5">{identity}</p>}
              <h2 className="text-sm font-bold text-gray-900 leading-snug">{group.productName}</h2>
              <p className="text-base font-black text-black mt-1">{formatPrice(selectedVariant.sellingPrice)}</p>
              <p className={cn('text-xs font-semibold mt-0.5', stockColor)}>{stockLabel}</p>
            </div>
          </div>

          {/* Variant selector */}
          {hasMultipleVariants && (
            <div className="px-5 py-4 border-b border-gray-100 space-y-2">
              <p className="text-xs font-bold tracking-widest uppercase text-gray-500">Variant</p>
              <div className="flex flex-wrap gap-2">
                {variantLabels.map(([key, v]) => {
                  const label   = key || 'Standard'
                  const isActive = selectedVariant._id === v._id ||
                    selectedVariant.variant.trim().toLowerCase() === key
                  const vStock  = v.branches.length
                    ? v.branches.reduce((s, b) => s + b.stock, 0)
                    : v.stock
                  const out = vStock === 0
                  return (
                    <button
                      key={key}
                      onClick={() => !out && setSelectedVariant(v)}
                      disabled={out}
                      className={cn(
                        'px-3 py-1.5 text-xs font-semibold border transition-colors',
                        out
                          ? 'border-gray-100 text-gray-300 bg-gray-50 cursor-not-allowed line-through'
                          : isActive
                            ? 'bg-black text-white border-black'
                            : 'bg-white text-gray-700 border-gray-300 hover:border-black'
                      )}
                    >
                      {v.variant.trim() || 'Standard'}
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          {/* Branch selector */}
          {hasMultipleBranches && (
            <div className="px-5 py-4 border-b border-gray-100 space-y-2">
              <p className="text-xs font-bold tracking-widest uppercase text-gray-500">Select Branch</p>
              <div className="flex flex-wrap gap-2">
                {branches.map(b => {
                  const out = b.stock === 0
                  return (
                    <button
                      key={b.branchId}
                      onClick={() => !out && setSelectedBranchId(b.branchId)}
                      disabled={out}
                      className={cn(
                        'px-3 py-1.5 text-xs font-semibold border transition-colors',
                        out
                          ? 'border-gray-100 text-gray-300 cursor-not-allowed bg-gray-50'
                          : selectedBranchId === b.branchId
                            ? 'bg-black text-white border-black'
                            : 'bg-white text-gray-700 border-gray-300 hover:border-black'
                      )}
                    >
                      {b.branchName}
                      {!out && b.stock <= 3 && (
                        <span className="ml-1.5 text-[10px] opacity-60">({b.stock} left)</span>
                      )}
                    </button>
                  )
                })}
              </div>
              <p className="text-[10px] text-gray-400 italic">Prices may vary per branch</p>
            </div>
          )}

          {/* Quantity */}
          <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
            <p className="text-xs font-bold tracking-widest uppercase text-gray-500">Quantity</p>
            <div className="flex items-center border border-gray-200">
              <button onClick={() => setQty(q => Math.max(1, q - 1))} disabled={qty <= 1}
                className="w-8 h-8 flex items-center justify-center text-gray-500 hover:bg-gray-100 disabled:opacity-30 transition-colors">
                <Minus size={13} />
              </button>
              <span className="w-10 text-center text-sm font-bold text-gray-900">{qty}</span>
              <button onClick={() => setQty(q => Math.min(maxQty, q + 1))} disabled={qty >= maxQty}
                className="w-8 h-8 flex items-center justify-center text-gray-500 hover:bg-gray-100 disabled:opacity-30 transition-colors">
                <Plus size={13} />
              </button>
            </div>
          </div>

          {/* Actions */}
          <div className="px-5 py-4 flex flex-col gap-2">
            <button
              onClick={handleAdd}
              disabled={!inStock || added}
              className={cn(
                'w-full flex items-center justify-center gap-2 py-3 text-sm font-bold uppercase tracking-widest transition-all',
                added      ? 'bg-green-600 text-white'
                  : !inStock ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                  : 'bg-black hover:bg-gray-900 text-white'
              )}
            >
              {added ? <><Check size={16} /> Added to Cart</> : <><ShoppingCart size={16} /> Add to Cart</>}
            </button>

            <Link
              href={productUrl(group.brand, group.model, selectedVariant._id)}
              onClick={closeModal}
              className="w-full flex items-center justify-center gap-1.5 py-2.5 text-xs font-semibold uppercase tracking-widest text-gray-500 hover:text-black border border-gray-200 hover:border-black transition-colors"
            >
              View Full Details <ArrowRight size={12} />
            </Link>
          </div>

        </div>
      </div>
    </>
  )
}
