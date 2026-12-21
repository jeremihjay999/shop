import { create } from 'zustand'
import type { ProductGroup } from '@/lib/products'

interface ProductModalStore {
  group:      ProductGroup | null
  openModal:  (group: ProductGroup) => void
  closeModal: () => void
}

export const useProductModal = create<ProductModalStore>(set => ({
  group:      null,
  openModal:  (group) => set({ group }),
  closeModal: ()      => set({ group: null }),
}))
