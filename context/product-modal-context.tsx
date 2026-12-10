import { create } from 'zustand'
import type { Product } from '@/lib/products'

interface ProductModalStore {
  product:    Product | null
  openModal:  (product: Product) => void
  closeModal: () => void
}

export const useProductModal = create<ProductModalStore>(set => ({
  product:    null,
  openModal:  (product) => set({ product }),
  closeModal: ()        => set({ product: null }),
}))
