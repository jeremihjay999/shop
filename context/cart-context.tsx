'use client'

import { createContext, useContext, useEffect, useState, useCallback } from 'react'
import type { Product, BranchStock } from '@/lib/products'

export interface CartItem {
  productId:    string
  productName:  string
  sellingPrice: number
  quantity:     number
  imageUrl:     string
  branchId:     string
  branchName:   string
}

interface CartContextValue {
  items:      CartItem[]
  count:      number
  subtotal:   number
  addItem:    (product: Product, branch: BranchStock) => void
  removeItem: (productId: string, branchId: string) => void
  updateQty:  (productId: string, branchId: string, qty: number) => void
  clearCart:  () => void
}

const CartCtx = createContext<CartContextValue | null>(null)

// Cart is stored under a fixed key — single-shop deployment
function storageKey() {
  return 'cart'
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([])

  // Rehydrate from localStorage on mount
  useEffect(() => {
    try {
      const saved = localStorage.getItem(storageKey())
      if (saved) setItems(JSON.parse(saved))
    } catch { /* ignore */ }
  }, [])

  // Persist on every change
  useEffect(() => {
    localStorage.setItem(storageKey(), JSON.stringify(items))
  }, [items])

  const addItem = useCallback((product: Product, branch: BranchStock) => {
    const imageUrl = product.images?.[0] ?? ''
    setItems(prev => {
      const key = `${product._id}__${branch.branchId}`
      const existing = prev.find(i => `${i.productId}__${i.branchId}` === key)
      if (existing) {
        return prev.map(i =>
          `${i.productId}__${i.branchId}` === key
            ? { ...i, quantity: Math.min(i.quantity + 1, branch.stock) }
            : i
        )
      }
      return [...prev, {
        productId:    product._id,
        productName:  product.productName,
        sellingPrice: product.sellingPrice,
        quantity:     1,
        imageUrl,
        branchId:     branch.branchId,
        branchName:   branch.branchName,
      }]
    })
  }, [])

  const removeItem = useCallback((productId: string, branchId: string) => {
    setItems(prev => prev.filter(i => !(i.productId === productId && i.branchId === branchId)))
  }, [])

  const updateQty = useCallback((productId: string, branchId: string, qty: number) => {
    if (qty < 1) { removeItem(productId, branchId); return }
    setItems(prev => prev.map(i =>
      i.productId === productId && i.branchId === branchId ? { ...i, quantity: qty } : i
    ))
  }, [removeItem])

  const clearCart = useCallback(() => setItems([]), [])

  const count    = items.reduce((s, i) => s + i.quantity, 0)
  const subtotal = items.reduce((s, i) => s + i.sellingPrice * i.quantity, 0)

  return (
    <CartCtx.Provider value={{ items, count, subtotal, addItem, removeItem, updateQty, clearCart }}>
      {children}
    </CartCtx.Provider>
  )
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartCtx)
  if (!ctx) throw new Error('useCart must be used inside CartProvider')
  return ctx
}
