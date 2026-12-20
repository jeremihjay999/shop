'use client'

import { useState, useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { Search, X, Loader2, Package } from 'lucide-react'
import { resolveImage } from '@/lib/products'
import { formatPrice } from '@/lib/utils'

// ── Index types + cache ───────────────────────────────────────────────────────
export interface IndexItem {
  _id:          string
  productName:  string
  brand:        string
  model:        string
  variant:      string
  category:     string
  sellingPrice: number
  image:        string | null
}

export let indexCache:   IndexItem[] | null           = null
export let indexPromise: Promise<IndexItem[]> | null  = null

export async function loadIndex(): Promise<IndexItem[]> {
  if (indexCache)   return indexCache
  if (indexPromise) return indexPromise
  indexPromise = fetch('/api/search-index')
    .then(r => r.ok ? r.json() : { items: [] })
    .then(data => { indexCache = data.items; return indexCache! })
    .catch(() => { indexPromise = null; return [] })
  return indexPromise
}

// ── Scoring ───────────────────────────────────────────────────────────────────
export function scoreItem(item: IndexItem, q: string): number {
  const terms = q.toLowerCase().trim().split(/\s+/).filter(Boolean)
  if (!terms.length) return 0
  const fields = [
    { v: item.productName, w: 10 },
    { v: item.brand,       w:  7 },
    { v: item.model,       w:  7 },
    { v: item.variant,     w:  5 },
    { v: item.category,    w:  4 },
  ]
  let total = 0
  for (const term of terms) {
    let ts = 0
    for (const f of fields) {
      if (!f.v) continue
      const val = f.v.toLowerCase()
      if (val === term)              ts += f.w * 3
      else if (val.startsWith(term)) ts += f.w * 2
      else if (val.includes(term))   ts += f.w
    }
    if (ts === 0) return 0
    total += ts
  }
  return total
}

function searchIndex(items: IndexItem[], q: string): IndexItem[] {
  if (q.trim().length < 2) return []
  return items
    .map(item => ({ item, s: scoreItem(item, q) }))
    .filter(r => r.s > 0)
    .sort((a, b) => b.s - a.s)
    .slice(0, 8)
    .map(r => r.item)
}

// ── Component ─────────────────────────────────────────────────────────────────
interface Props {
  variant?: 'dark' | 'light'
  onClose?: () => void
}

export function SearchBox({ variant = 'dark', onClose }: Props) {
  const router   = useRouter()
  const boxRef   = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const [query,        setQuery]        = useState('')
  const [suggestions,  setSuggestions]  = useState<IndexItem[]>([])
  const [open,         setOpen]         = useState(false)
  const [indexReady,   setIndexReady]   = useState(!!indexCache)
  const [indexLoading, setIndexLoading] = useState(false)

  // Load index lazily — only when the user actually focuses the search box.
  // Fetching on mount meant every pageview invoked /api/search-index; bots
  // never execute this anyway, and humans rarely search, so the CDN cache
  // serves the rare real fetch.
  function ensureIndex() {
    if (indexCache) { setIndexReady(true); return }
    if (indexPromise) return
    setIndexLoading(true)
    loadIndex().then(() => {
      setIndexReady(true)
      setIndexLoading(false)
    })
  }

  // Live search on every keystroke — no debounce, pure client-side
  useEffect(() => {
    if (!indexCache || query.trim().length < 2) {
      setSuggestions([])
      setOpen(false)
      return
    }
    const results = searchIndex(indexCache, query)
    setSuggestions(results)
    setOpen(true)
  }, [query])

  // Close on outside click
  useEffect(() => {
    function handler(e: MouseEvent) {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  // Close on Escape
  useEffect(() => {
    function handler(e: KeyboardEvent) {
      if (e.key === 'Escape') { setOpen(false); inputRef.current?.blur() }
    }
    document.addEventListener('keydown', handler)
    return () => document.removeEventListener('keydown', handler)
  }, [])

  function navigate(path: string) {
    setOpen(false)
    setQuery('')
    router.push(path)
    onClose?.()
  }

  function handleSelect(item: IndexItem) {
    navigate(`/products?search=${encodeURIComponent(item.productName)}`)
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const q = query.trim()
    if (!q) return
    navigate(`/products?search=${encodeURIComponent(q)}`)
  }

  function clearQuery() {
    setQuery('')
    setSuggestions([])
    setOpen(false)
    inputRef.current?.focus()
  }

  // Highlight matching text
  function highlight(text: string, q: string) {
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

  const isDark = variant === 'dark'

  return (
    <div ref={boxRef} className="relative w-full">
      <form onSubmit={handleSubmit}>
        <div className="relative">
          {/* Icon */}
          <div className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none">
            {indexLoading
              ? <Loader2 size={14} className="animate-spin text-gray-400" />
              : <Search size={14} className="text-gray-400" />
            }
          </div>

          {/* Input — fully typeable */}
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={e => setQuery(e.target.value)}
            onFocus={() => {
              ensureIndex()
              if (suggestions.length > 0) setOpen(true)
            }}
            placeholder="Search products…"
            autoComplete="off"
            className={`w-full pl-9 pr-8 py-2 text-sm focus:outline-none transition-colors
              ${isDark
                ? 'bg-transparent border border-[#333] text-white placeholder-gray-500 focus:border-gray-400'
                : 'bg-white border border-gray-300 text-gray-900 placeholder-gray-400 focus:border-black focus:ring-1 focus:ring-black'
              }`}
          />

          {/* Clear button */}
          {query && (
            <button
              type="button"
              onClick={clearQuery}
              className={`absolute right-2 top-1/2 -translate-y-1/2 transition-colors
                ${isDark ? 'text-gray-500 hover:text-white' : 'text-gray-400 hover:text-black'}`}
              aria-label="Clear"
            >
              <X size={13} />
            </button>
          )}
        </div>
      </form>

      {/* Suggestions dropdown */}
      {open && suggestions.length > 0 && (
        <div className="absolute top-full left-0 right-0 z-[100] bg-white border border-gray-200 shadow-2xl mt-0.5 overflow-hidden">
          {suggestions.map(item => {
            const imageUrl = resolveImage(item.image ?? undefined)
            const isBase64 = item.image?.startsWith('data:')
            const subtitle = [item.brand, item.model, item.variant].filter(Boolean).join(' · ')

            return (
              <button
                key={item._id}
                type="button"
                onMouseDown={() => handleSelect(item)}
                className="w-full flex items-center gap-3 px-3 py-2.5 hover:bg-gray-50 transition-colors text-left border-b border-gray-100 last:border-0"
              >
                {/* Thumbnail */}
                <div className="w-9 h-9 bg-gray-100 shrink-0 overflow-hidden flex items-center justify-center">
                  {imageUrl && !isBase64 ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={imageUrl} alt={item.productName} className="w-full h-full object-contain p-0.5" />
                  ) : (
                    <Package size={16} className="text-gray-300" />
                  )}
                </div>

                {/* Text */}
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-semibold text-gray-900 truncate leading-snug">
                    {highlight(item.productName, query)}
                  </p>
                  {subtitle && (
                    <p className="text-[10px] text-gray-500 truncate mt-0.5">
                      {highlight(subtitle, query)}
                    </p>
                  )}
                </div>

                {/* Price */}
                <span className="text-xs font-bold text-gray-900 shrink-0">
                  {formatPrice(item.sellingPrice)}
                </span>
              </button>
            )
          })}

          {/* View all */}
          <button
            type="button"
            onMouseDown={handleSubmit as any}
            className="w-full flex items-center justify-center gap-1.5 px-3 py-2.5 bg-black hover:bg-gray-900 text-white text-xs font-bold tracking-widest uppercase transition-colors truncate"
          >
            <Search size={12} className="shrink-0" />
            <span className="truncate">View all results for &ldquo;{query}&rdquo;</span>
          </button>
        </div>
      )}

      {/* Empty state */}
      {open && indexReady && query.trim().length >= 2 && suggestions.length === 0 && (
        <div className="absolute top-full left-0 right-0 z-[100] bg-white border border-gray-200 shadow-2xl mt-0.5 px-4 py-3 text-xs text-gray-500 text-center">
          No results for &ldquo;<span className="font-semibold text-gray-700">{query}</span>&rdquo;
        </div>
      )}
    </div>
  )
}
