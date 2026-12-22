'use client'

import { useState, useEffect, useRef, useCallback, Suspense } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import { Search, X, ArrowLeft, Package, Loader2 } from 'lucide-react'
import Link from 'next/link'
import { resolveImage, productUrl, type SearchIndexItem } from '@/lib/products'
import { formatPrice } from '@/lib/utils'
import { loadIndex, scoreItem } from '@/components/search-box'

function Highlight({ text, q }: { text: string; q: string }) {
  if (!q.trim() || !text) return <>{text}</>
  const escaped = q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const parts   = text.split(new RegExp(`(${escaped})`, 'gi'))
  return (
    <>
      {parts.map((p, i) =>
        p.toLowerCase() === q.toLowerCase().trim()
          ? <mark key={i} className="bg-yellow-100 text-gray-900 font-bold not-italic">{p}</mark>
          : <span key={i}>{p}</span>
      )}
    </>
  )
}

function ResultCard({ item, q }: { item: SearchIndexItem; q: string }) {
  const imageUrl = resolveImage(item.image ?? undefined)
  const isBase64 = item.image?.startsWith('data:')
  const subtitle = [item.brand, item.model].filter(Boolean).join(' · ')
  const priceDisplay = item.priceMin === item.priceMax
    ? formatPrice(item.priceMin)
    : `${formatPrice(item.priceMin)} – ${formatPrice(item.priceMax)}`

  return (
    <Link
      href={productUrl(item.brand, item.model, item.anchorId)}
      className="bg-white border border-gray-200 hover:border-gray-400 hover:shadow-md transition-all flex flex-col group"
    >
      <div className="relative aspect-square bg-gray-50 overflow-hidden">
        {imageUrl && !isBase64 ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={imageUrl}
            alt={item.productName}
            className="w-full h-full object-contain p-3 group-hover:scale-105 transition-transform duration-300"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <Package size={32} className="text-gray-200" />
          </div>
        )}
      </div>

      <div className="flex flex-col flex-1 p-3 gap-1.5">
        {subtitle && (
          <p className="text-[9px] text-gray-400 uppercase tracking-widest font-semibold truncate">
            <Highlight text={subtitle} q={q} />
          </p>
        )}
        <p className="text-xs font-semibold text-gray-900 leading-snug line-clamp-2">
          <Highlight text={item.productName} q={q} />
        </p>
        <div className="mt-auto flex items-center justify-between pt-2">
          <span className="text-sm font-bold text-black">{priceDisplay}</span>
          <span className="text-[10px] font-bold uppercase tracking-widest px-2.5 py-1.5 bg-black text-white group-hover:bg-gray-800 transition-colors">
            View
          </span>
        </div>
      </div>
    </Link>
  )
}

function SearchPageInner() {
  const router       = useRouter()
  const searchParams = useSearchParams()
  const inputRef     = useRef<HTMLInputElement>(null)

  const [query,        setQuery]        = useState(searchParams.get('q') || '')
  const [results,      setResults]      = useState<SearchIndexItem[]>([])
  const [indexReady,   setIndexReady]   = useState(false)
  const [indexLoading, setIndexLoading] = useState(false)

  useEffect(() => {
    setIndexLoading(true)
    loadIndex().then(items => {
      setIndexReady(true)
      setIndexLoading(false)
      window.__searchIndex = items
      const q = searchParams.get('q') || ''
      if (q.trim().length >= 2) runSearch(items, q)
    })
    setTimeout(() => inputRef.current?.focus(), 50)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  function runSearch(items: SearchIndexItem[], q: string) {
    if (q.trim().length < 2) { setResults([]); return }
    const scored = items
      .map(item => ({ item, s: scoreItem(item, q) }))
      .filter(r => r.s > 0)
      .sort((a, b) => b.s - a.s)
      .map(r => r.item)
    setResults(scored)
  }

  const handleChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const q = e.target.value
    setQuery(q)
    if (indexReady && window.__searchIndex) runSearch(window.__searchIndex, q)
  }, [indexReady])

  function clearQuery() {
    setQuery(''); setResults([]); inputRef.current?.focus()
  }

  const hasQuery  = query.trim().length >= 2
  const noResults = hasQuery && indexReady && results.length === 0

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="bg-white border-b border-gray-200 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 h-14 flex items-center gap-3">
          <button onClick={() => router.back()} className="text-gray-500 hover:text-black transition-colors shrink-0" aria-label="Go back">
            <ArrowLeft size={20} />
          </button>
          <div className="relative flex-1">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={handleChange}
              placeholder="Search products…"
              autoComplete="off"
              className="w-full pl-9 pr-8 py-2 text-sm border border-gray-300 bg-white focus:outline-none focus:border-black focus:ring-1 focus:ring-black transition-colors"
            />
            {query && (
              <button onClick={clearQuery} className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-black transition-colors" aria-label="Clear">
                <X size={14} />
              </button>
            )}
          </div>
          <span className="text-xs text-gray-400 shrink-0 hidden sm:block">
            {indexLoading
              ? <Loader2 size={14} className="animate-spin" />
              : hasQuery ? `${results.length} result${results.length !== 1 ? 's' : ''}` : ''
            }
          </span>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 py-6">
        {indexLoading && (
          <div className="flex flex-col items-center justify-center py-24 gap-3 text-gray-400">
            <Loader2 size={28} className="animate-spin" />
            <p className="text-sm">Loading products…</p>
          </div>
        )}

        {!indexLoading && !hasQuery && (
          <div className="text-center py-24 text-gray-400">
            <Search size={40} className="mx-auto mb-4 text-gray-200" />
            <p className="text-sm font-medium">Start typing to search products</p>
            <p className="text-xs mt-1">Search by name, brand, model, variant or category</p>
          </div>
        )}

        {noResults && (
          <div className="text-center py-24 text-gray-400">
            <p className="text-sm font-medium">
              No results for &ldquo;<span className="text-gray-700 font-semibold">{query}</span>&rdquo;
            </p>
            <p className="text-xs mt-1">Try a different search term</p>
            <Link href="/products" className="inline-flex items-center gap-1.5 mt-6 px-5 py-2.5 bg-black text-white text-xs font-bold uppercase tracking-widest hover:bg-gray-900 transition-colors">
              Browse all products
            </Link>
          </div>
        )}

        {hasQuery && results.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
            {results.map(item => <ResultCard key={`${item.brand}|||${item.model}|||${item.productName}|||${item.anchorId}`} item={item} q={query} />)}
          </div>
        )}
      </div>
    </div>
  )
}

declare global {
  interface Window { __searchIndex?: SearchIndexItem[] }
}

export default function SearchPage() {
  return <Suspense><SearchPageInner /></Suspense>
}
