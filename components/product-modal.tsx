'use client'

import { useState, useEffect, useCallback } from 'react'
import Link from 'next/link'
import { X, Plus, Minus, ShoppingCart, Package, ArrowRight, Check } from 'lucide-react'
import { useProductModal } from '@/context/product-modal-context'
import { useCart } from '@/context/cart-context'
import { resolveImage, type BranchStock } from '@/lib/products'
import { formatPrice, cn } from '@/lib/utils'

export function ProductModal() {
  const { product, closeModal } = useProductModal()
  const { addItem, updateQty, items } = useCart()

  const [selectedBranchId, setSelectedBranchId] = useState<string>('')
  const [qty,              setQty]              = useState(1)
  const [added,            setAdded]            = useState(false)

  // Resolve branches — fall back to flat stock if no branch data
  const branches: BranchStock[] = product
    ? product.branches.length > 0
      ? product.branches
      : product.stock > 0
        ? [{ branchId: 'default', branchName: 'In Store', stock: product.stock }]
        : []
    : []

  const hasMultipleBranches = branches.length > 1
  const selectedBranch      = branches.find(b => b.branchId === selectedBranchId) ?? branches[0] ?? null
  const maxQty              = selectedBranch?.stock ?? 0
  const inStock             = maxQty > 0

  // Reset state when product changes
  useEffect(() => {
    if (!product) return
    setSelectedBranchId(branches[0]?.branchId ?? '')
    setQty(1)
    setAdded(false)
  }, [product?._id]) // eslint-disable-line react-hooks/exhaustive-deps

  // Close on Escape
  useEffect(() => {
    function handler(e: KeyboardEvent) {
      if (e.key === 'Escape') closeModal()
    }
    document.addEventListener('keydown', handler)
    return () => document.removeEventListener('keydown', handler)
  }, [closeModal])

  // Lock body scroll while open
  useEffect(() => {
    if (product) {
      document.body.style.overflow = 'hidden'
    } else {
      document.body.style.overflow = ''
    }
    return () => { document.body.style.overflow = '' }
  }, [!!product]) // eslint-disable-line react-hooks/exhaustive-deps

  const handleAdd = useCallback(() => {
    if (!product || !selectedBranch || !inStock) return
    // Add once then sync quantity if already in cart
    const existing = items.find(
      i => i.productId === product._id && i.branchId === selectedBranch.branchId
    )
    if (existing) {
      updateQty(product._id, selectedBranch.branchId, existing.quantity + qty)
    } else {
      for (let i = 0; i < qty; i++) addItem(product, selectedBranch)
    }
    setAdded(true)
    setTimeout(() => { setAdded(false); closeModal() }, 1200)
  }, [product, selectedBranch, qty, inStock, items, addItem, updateQty, closeModal])

  if (!product) return null

  const image    = resolveImage(product.images?.[0])
  const isBase64 = product.images?.[0]?.startsWith('data:')

  // Product display rule: brand · model · variant on first line, productName on second
  const identity = [product.brand, product.model, product.variant].filter(Boolean).join(' · ')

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

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 z-[200] bg-black/50 backdrop-blur-sm"
        onClick={closeModal}
        aria-hidden
      />

      {/* Modal */}
      <div
        role="dialog"
        aria-modal
        className="fixed inset-0 z-[201] flex items-center justify-center p-4"
      >
        <div className="bg-white w-full max-w-md shadow-2xl flex flex-col max-h-[90vh] overflow-y-auto">

          {/* ── Header ──────────────────────────────────────────────────── */}
          <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
            <p className="text-xs font-bold tracking-widest uppercase text-gray-400">
              Quick Add
            </p>
            <button
              onClick={closeModal}
              className="text-gray-400 hover:text-black transition-colors"
              aria-label="Close"
            >
              <X size={18} />
            </button>
          </div>

          {/* ── Product identity ─────────────────────────────────────────── */}
          <div className="flex gap-4 px-5 py-4 border-b border-gray-100">
            {/* Thumbnail */}
            <div className="w-20 h-20 shrink-0 bg-gray-50 border border-gray-100 overflow-hidden flex items-center justify-center">
              {image && !isBase64 ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={image} alt={product.productName} className="w-full h-full object-contain p-2" />
              ) : (
                <Package size={28} className="text-gray-200" />
              )}
            </div>

            {/* Name + price */}
            <div className="flex-1 min-w-0">
              {/* brand · model · variant */}
              {identity && (
                <p className="text-xs text-gray-400 truncate mb-0.5">{identity}</p>
              )}
              {/* productName */}
              <h2 className="text-sm font-bold text-gray-900 leading-snug">
                {product.productName}
              </h2>
              <p className="text-base font-black text-black mt-1">
                {formatPrice(product.sellingPrice)}
              </p>
              <p className={cn('text-xs font-semibold mt-0.5', stockColor)}>
                {stockLabel}
              </p>
            </div>
          </div>

          {/* ── Branch selector ──────────────────────────────────────────── */}
          {hasMultipleBranches && (
            <div className="px-5 py-4 border-b border-gray-100 space-y-2">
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
                        'px-3 py-1.5 text-xs font-semibold border transition-colors',
                        out
                          ? 'border-gray-100 text-gray-300 cursor-not-allowed bg-gray-50'
                          : selectedBranchId === b.branchId
                            ? 'bg-black text-white border-black'
                            : 'bg-white text-gray-700 border-gray-300 hover:border-black'
                      )}
                    >
                      {b.branchName}
                      {!out && (
                        <span className="ml-1.5 text-[10px] opacity-60">
                          {b.stock <= 3 ? `(${b.stock} left)` : ''}
                        </span>
                      )}
                    </button>
                  )
                })}
              </div>
              <p className="text-[10px] text-gray-400 italic">
                Prices may vary per branch
              </p>
            </div>
          )}

          {/* ── Quantity ─────────────────────────────────────────────────── */}
          <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
            <p className="text-xs font-bold tracking-widest uppercase text-gray-500">
              Quantity
            </p>
            <div className="flex items-center border border-gray-200">
              <button
                onClick={() => setQty(q => Math.max(1, q - 1))}
                className="w-8 h-8 flex items-center justify-center text-gray-500 hover:bg-gray-100 transition-colors"
                disabled={qty <= 1}
              >
                <Minus size={13} />
              </button>
              <span className="w-10 text-center text-sm font-bold text-gray-900">{qty}</span>
              <button
                onClick={() => setQty(q => Math.min(maxQty, q + 1))}
                className="w-8 h-8 flex items-center justify-center text-gray-500 hover:bg-gray-100 transition-colors"
                disabled={qty >= maxQty}
              >
                <Plus size={13} />
              </button>
            </div>
          </div>

          {/* ── Actions ──────────────────────────────────────────────────── */}
          <div className="px-5 py-4 flex flex-col gap-2">
            <button
              onClick={handleAdd}
              disabled={!inStock || added}
              className={cn(
                'w-full flex items-center justify-center gap-2 py-3 text-sm font-bold uppercase tracking-widest transition-all',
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

            <Link
              href={`/product/${product._id}`}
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
