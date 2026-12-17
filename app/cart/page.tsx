'use client'

import Link from 'next/link'
import { Trash2, Plus, Minus, ShoppingBag, ArrowRight, Package } from 'lucide-react'
import { useCart } from '@/context/cart-context'
import { resolveImage } from '@/lib/products'
import { formatPrice } from '@/lib/utils'

export default function CartPage() {
  const { items, updateQty, removeItem, subtotal, count } = useCart()

  if (count === 0) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-24 text-center">
        <div className="w-16 h-16 bg-gray-100 flex items-center justify-center mx-auto mb-4">
          <ShoppingBag size={28} className="text-gray-400" />
        </div>
        <h1 className="text-xl font-bold text-gray-900 mb-2">Your cart is empty</h1>
        <p className="text-gray-500 text-sm mb-6">Browse our catalogue and add items to get started.</p>
        <Link
          href="/"
          className="inline-flex items-center gap-2 px-6 py-3 bg-black hover:bg-gray-900 text-white text-sm font-bold uppercase tracking-widest transition-colors"
        >
          Browse Products
        </Link>
      </div>
    )
  }

  return (
    <div className="max-w-2xl mx-auto px-4 py-10">
      {/* Header */}
      <div className="flex items-baseline justify-between mb-6">
        <h1 className="text-2xl font-black uppercase tracking-tight text-gray-900">Your Cart</h1>
        <span className="text-sm text-gray-400">{count} item{count !== 1 ? 's' : ''}</span>
      </div>

      {/* Items */}
      <div className="divide-y divide-gray-100 border border-gray-200 mb-6">
        {items.map(item => (
          <div
            key={`${item.productId}__${item.branchId}`}
            className="flex flex-wrap gap-4 p-4 bg-white"
          >
            {/* Image */}
            <div className="w-16 h-16 bg-gray-50 border border-gray-100 flex items-center justify-center shrink-0 overflow-hidden">
              {resolveImage(item.imageUrl) ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={resolveImage(item.imageUrl) as string} alt={item.productName} className="w-full h-full object-contain p-1" />
              ) : (
                <Package size={22} className="text-gray-300" />
              )}
            </div>

            {/* Details */}
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-gray-900 leading-snug line-clamp-2">
                {item.productName}
              </p>
              <p className="text-xs text-gray-400 mt-0.5">{item.branchName}</p>
              <p className="text-sm font-bold text-black mt-1">{formatPrice(item.sellingPrice)}</p>
            </div>

            {/* Qty + remove */}
            <div className="flex flex-col items-end justify-between shrink-0">
              <button
                onClick={() => removeItem(item.productId, item.branchId)}
                className="text-gray-300 hover:text-red-500 transition-colors p-1"
                aria-label="Remove"
              >
                <Trash2 size={14} />
              </button>
              <div className="flex items-center border border-gray-200">
                <button
                  onClick={() => updateQty(item.productId, item.branchId, item.quantity - 1)}
                  className="w-8 h-8 flex items-center justify-center text-gray-500 hover:bg-gray-100 transition-colors"
                >
                  <Minus size={12} />
                </button>
                <span className="w-8 text-center text-sm font-semibold text-gray-900">{item.quantity}</span>
                <button
                  onClick={() => updateQty(item.productId, item.branchId, item.quantity + 1)}
                  className="w-8 h-8 flex items-center justify-center text-gray-500 hover:bg-gray-100 transition-colors"
                >
                  <Plus size={12} />
                </button>
              </div>
              <p className="text-sm font-bold text-gray-900">{formatPrice(item.sellingPrice * item.quantity)}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Summary */}
      <div className="border border-gray-200 bg-white p-5 space-y-4">
        <div className="flex justify-between text-sm text-gray-600">
          <span>Subtotal ({count} item{count !== 1 ? 's' : ''})</span>
          <span className="font-bold text-gray-900">{formatPrice(subtotal)}</span>
        </div>
        <p className="text-xs text-gray-400 border-t border-gray-100 pt-3">
          Delivery charges confirmed by the shop when they contact you.
        </p>
        <Link
          href="/checkout"
          className="w-full flex items-center justify-center gap-2 py-3.5 bg-black hover:bg-gray-900 text-white text-sm font-bold uppercase tracking-widest transition-colors"
        >
          Proceed to Checkout <ArrowRight size={15} />
        </Link>
        <Link href="/" className="block text-center text-xs text-gray-500 hover:text-black underline underline-offset-2 transition-colors">
          Continue shopping
        </Link>
      </div>
    </div>
  )
}
