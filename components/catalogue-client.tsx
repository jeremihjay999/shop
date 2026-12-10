'use client'

import { useState } from 'react'
import { Loader2 } from 'lucide-react'
import { ProductCard } from '@/components/product-card'
import type { Product } from '@/lib/products'
import { cn } from '@/lib/utils'

interface Props {
  initialProducts: Product[]
  initialTotal:    number
}

const PAGE_LIMIT = 24

async function fetchProducts(page: number): Promise<{ products: Product[]; total: number }> {
  const url = new URL('/api/products', window.location.origin)
  url.searchParams.set('page',  String(page))
  url.searchParams.set('limit', String(PAGE_LIMIT))
  const res = await fetch(url.toString())
  if (!res.ok) throw new Error('Failed to fetch products')
  return res.json()
}

export function CatalogueClient({ initialProducts, initialTotal }: Props) {
  const [products,    setProducts]    = useState<Product[]>(initialProducts)
  const [total,       setTotal]       = useState(initialTotal)
  const [page,        setPage]        = useState(1)
  const [loadingMore, setLoadingMore] = useState(false)

  const hasMore = products.length < total

  async function loadMore() {
    if (loadingMore || !hasMore) return
    setLoadingMore(true)
    try {
      const next = page + 1
      const data = await fetchProducts(next)
      setProducts(prev => [...prev, ...data.products])
      setTotal(data.total)
      setPage(next)
    } catch { /* silent */ }
    finally { setLoadingMore(false) }
  }

  if (products.length === 0) {
    return (
      <div className="text-center py-20 text-gray-400 border border-dashed border-gray-200">
        <p className="font-medium text-sm">No products available</p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Count */}
      <p className="text-sm text-gray-500">{total} product{total !== 1 ? 's' : ''}</p>

      {/* Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
        {products.map(product => (
          <ProductCard key={product._id} product={product} />
        ))}
      </div>

      {/* Load More */}
      {hasMore && (
        <div className="flex flex-col items-center gap-2 pt-4 pb-2">
          <p className="text-xs text-gray-400">
            Showing {products.length} of {total} products
          </p>
          <button
            onClick={loadMore}
            disabled={loadingMore}
            className="flex items-center gap-2 px-10 py-3 bg-black hover:bg-gray-900 disabled:opacity-50 text-white text-xs font-bold tracking-widest uppercase transition-colors"
          >
            {loadingMore
              ? <><Loader2 size={14} className="animate-spin" /> Loading…</>
              : `Load More — ${total - products.length} remaining`
            }
          </button>
        </div>
      )}
    </div>
  )
}
