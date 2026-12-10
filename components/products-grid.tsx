'use client'

import { useState, useEffect, useTransition, useCallback } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import { Loader2, X, SlidersHorizontal } from 'lucide-react'
import { ProductCard } from '@/components/product-card'
import type { Product } from '@/lib/products'
import { cn } from '@/lib/utils'

interface Props {
  initialProducts: Product[]
  initialTotal:    number
  categories:      string[]
  brands:          string[]
}

const PAGE_LIMIT = 24

async function fetchPage(params: {
  page:      number
  category?: string
  search?:   string
  brand?:    string
}): Promise<{ products: Product[]; total: number }> {
  const url = new URL('/api/products', window.location.origin)
  url.searchParams.set('page',  String(params.page))
  url.searchParams.set('limit', String(PAGE_LIMIT))
  if (params.category) url.searchParams.set('category', params.category)
  if (params.search)   url.searchParams.set('search',   params.search)
  if (params.brand)    url.searchParams.set('search',   params.brand)
  const res = await fetch(url.toString())
  if (!res.ok) throw new Error()
  return res.json()
}

export function ProductsGrid({ initialProducts, initialTotal, categories, brands }: Props) {
  const router       = useRouter()
  const searchParams = useSearchParams()

  const urlCategory = searchParams.get('category') || ''
  const urlSearch   = searchParams.get('search')   || ''
  const urlBrand    = searchParams.get('brand')    || ''

  const [products,    setProducts]    = useState<Product[]>(initialProducts)
  const [total,       setTotal]       = useState(initialTotal)
  const [page,        setPage]        = useState(1)
  const [loadingMore, setLoadingMore] = useState(false)
  const [filterError, setFilterError] = useState(false)
  const [showMobile,  setShowMobile]  = useState(false)
  const [isPending,   startTransition] = useTransition()

  const hasMore   = products.length < total
  const hasFilter = !!(urlCategory || urlSearch || urlBrand)

  // Re-fetch when URL params change
  useEffect(() => {
    if (!hasFilter) {
      setProducts(initialProducts)
      setTotal(initialTotal)
      setPage(1)
      return
    }
    startTransition(async () => {
      try {
        setFilterError(false)
        const data = await fetchPage({
          page:     1,
          category: urlCategory || undefined,
          search:   urlSearch   || undefined,
          brand:    urlBrand    || undefined,
        })
        setProducts(data.products)
        setTotal(data.total)
        setPage(1)
      } catch {
        setFilterError(true)
      }
    })
  }, [urlCategory, urlSearch, urlBrand]) // eslint-disable-line react-hooks/exhaustive-deps

  async function loadMore() {
    if (loadingMore || !hasMore) return
    setLoadingMore(true)
    try {
      const next = page + 1
      const data = await fetchPage({
        page:     next,
        category: urlCategory || undefined,
        search:   urlSearch   || undefined,
        brand:    urlBrand    || undefined,
      })
      setProducts(prev => [...prev, ...data.products])
      setTotal(data.total)
      setPage(next)
    } catch { /* silent */ }
    finally { setLoadingMore(false) }
  }

  function setParam(key: string, value: string) {
    const p = new URLSearchParams(searchParams.toString())
    if (value) p.set(key, value)
    else p.delete(key)
    router.push(`/products?${p.toString()}`)
  }

  function clearAll() {
    router.push('/products')
  }

  // ── Sidebar filter panel (shared between desktop sidebar and mobile drawer)
  function FilterPanel() {
    return (
      <div className="space-y-8">
        {/* Categories */}
        {categories.length > 0 && (
          <div>
            <p className="text-xs font-black tracking-widest uppercase text-gray-900 mb-3">
              Category
            </p>
            <ul className="space-y-1.5">
              <li>
                <button
                  onClick={() => setParam('category', '')}
                  className={cn(
                    'w-full text-left text-sm py-1 transition-colors',
                    !urlCategory ? 'font-bold text-black' : 'text-gray-500 hover:text-black'
                  )}
                >
                  All Categories
                </button>
              </li>
              {categories.map(cat => (
                <li key={cat}>
                  <button
                    onClick={() => setParam('category', cat)}
                    className={cn(
                      'w-full text-left text-sm py-1 transition-colors',
                      urlCategory === cat ? 'font-bold text-black' : 'text-gray-500 hover:text-black'
                    )}
                  >
                    {cat}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Brands */}
        {brands.length > 0 && (
          <div>
            <p className="text-xs font-black tracking-widest uppercase text-gray-900 mb-3">
              Brand
            </p>
            <ul className="space-y-1.5">
              <li>
                <button
                  onClick={() => setParam('brand', '')}
                  className={cn(
                    'w-full text-left text-sm py-1 transition-colors',
                    !urlBrand ? 'font-bold text-black' : 'text-gray-500 hover:text-black'
                  )}
                >
                  All Brands
                </button>
              </li>
              {brands.map(brand => (
                <li key={brand}>
                  <button
                    onClick={() => setParam('brand', brand)}
                    className={cn(
                      'w-full text-left text-sm py-1 transition-colors',
                      urlBrand === brand ? 'font-bold text-black' : 'text-gray-500 hover:text-black'
                    )}
                  >
                    {brand}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="flex gap-8">

      {/* ── Desktop sidebar ──────────────────────────────────────────────── */}
      <aside className="hidden lg:block w-52 shrink-0 pt-1">
        <FilterPanel />
      </aside>

      {/* ── Main content ─────────────────────────────────────────────────── */}
      <div className="flex-1 min-w-0 space-y-5">

        {/* Top bar */}
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex flex-wrap items-center gap-2">
            {/* Active chips */}
            {urlCategory && (
              <span className="flex items-center gap-1 px-2.5 py-1 bg-black text-white text-xs font-semibold">
                {urlCategory}
                <button onClick={() => setParam('category', '')} className="hover:text-gray-300">
                  <X size={11} />
                </button>
              </span>
            )}
            {urlBrand && (
              <span className="flex items-center gap-1 px-2.5 py-1 bg-black text-white text-xs font-semibold">
                {urlBrand}
                <button onClick={() => setParam('brand', '')} className="hover:text-gray-300">
                  <X size={11} />
                </button>
              </span>
            )}
            {urlSearch && (
              <span className="flex items-center gap-1 px-2.5 py-1 bg-black text-white text-xs font-semibold">
                &ldquo;{urlSearch}&rdquo;
                <button onClick={() => setParam('search', '')} className="hover:text-gray-300">
                  <X size={11} />
                </button>
              </span>
            )}
            {hasFilter && (
              <button onClick={clearAll} className="text-xs text-gray-500 hover:text-black underline underline-offset-2">
                Clear all
              </button>
            )}
          </div>

          <div className="flex items-center gap-3">
            {/* Count */}
            <p className="text-sm text-gray-500">
              {isPending
                ? <span className="flex items-center gap-1"><Loader2 size={12} className="animate-spin" /> Loading…</span>
                : filterError
                  ? <span className="text-red-500">Failed to load. Try again.</span>
                  : `${total} product${total !== 1 ? 's' : ''}`
              }
            </p>

            {/* Mobile filter toggle */}
            <button
              onClick={() => setShowMobile(v => !v)}
              className="lg:hidden flex items-center gap-1.5 px-3 py-2 border border-gray-300 text-xs font-bold tracking-widest uppercase hover:border-black transition-colors"
            >
              <SlidersHorizontal size={13} /> Filter
            </button>
          </div>
        </div>

        {/* Mobile filter drawer */}
        {showMobile && (
          <div className="lg:hidden border border-gray-200 bg-white p-5">
            <div className="flex items-center justify-between mb-4">
              <p className="text-xs font-black tracking-widest uppercase">Filters</p>
              <button onClick={() => setShowMobile(false)} className="text-gray-400 hover:text-black">
                <X size={16} />
              </button>
            </div>
            <FilterPanel />
          </div>
        )}

        {/* Grid */}
        {products.length === 0 && !isPending ? (
          <div className="text-center py-20 text-gray-400 border border-dashed border-gray-200">
            <p className="font-medium text-sm">No products found</p>
            {hasFilter && (
              <button onClick={clearAll} className="mt-3 text-xs text-black underline underline-offset-2">
                Clear filters
              </button>
            )}
          </div>
        ) : (
          <>
            <div className={cn(
              'grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-4',
              isPending && 'opacity-60 pointer-events-none'
            )}>
              {products.map(p => (
                <ProductCard key={p._id} product={p} />
              ))}
            </div>

            {hasMore && (
              <div className="flex flex-col items-center gap-2 pt-4 pb-2">
                <p className="text-xs text-gray-400">
                  Showing {products.length} of {total}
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
          </>
        )}
      </div>
    </div>
  )
}
