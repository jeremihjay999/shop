'use client'

// Recently Viewed — persists lightweight group summaries in localStorage
// and renders them as a ProductRow. Keyed by brand+model for deduplication.

import { useState, useEffect } from 'react'
import { ProductRow } from '@/components/product-row'
import { type ProductGroup } from '@/lib/products'

export interface ViewedSummary {
  brand:        string
  model:        string
  anchorId:     string   // doc _id that backed the viewed group — resolves the link
  productName:  string
  variant:      string
  sellingPrice: number
  priceMin:     number
  priceMax:     number
  image:        string
}

const STORAGE_KEY = 'recently_viewed'
const MAX_ENTRIES = 10

function dedupeKey(e: ViewedSummary) {
  // Anchor id disambiguates brandless / blank-model entries that would
  // otherwise collapse into the same brand+model key.
  return `${e.brand.toLowerCase()}|||${e.model.toLowerCase()}|||${e.anchorId || ''}`
}

function readList(): ViewedSummary[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function slim(e: ViewedSummary): ViewedSummary {
  return { ...e, image: e.image && !e.image.startsWith('data:') ? e.image : '' }
}

interface Props {
  current: ViewedSummary
}

export function RecentlyViewed({ current }: Props) {
  const [others, setOthers] = useState<ViewedSummary[]>([])

  useEffect(() => {
    try {
      const currentKey = dedupeKey(current)
      const list = readList().filter(e => dedupeKey(e) !== currentKey).map(slim)
      const updated = [slim(current), ...list].slice(0, MAX_ENTRIES)
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated))
      setOthers(updated.filter(e => dedupeKey(e) !== currentKey).slice(0, 13))
    } catch { /* storage unavailable */ }
  }, [current])

  if (others.length === 0) return null

  // Synthesise ProductGroup objects — the variant _id carries the anchor so
  // the row's card links resolve via ?id= just like listing cards do.
  const groups: ProductGroup[] = others.map(e => ({
    productName:  e.productName || '',
    brand:        e.brand       || '',
    model:        e.model       || '',
    category:     '',
    priceMin:     e.priceMin    ?? e.sellingPrice ?? 0,
    priceMax:     e.priceMax    ?? e.sellingPrice ?? 0,
    primaryImage: e.image       || '',
    variants: [{
      _id:          e.anchorId || `${e.brand}|${e.model}|${e.productName}`,  // anchor for productUrl
      variant:      e.variant  || '',
      sellingPrice: e.sellingPrice ?? 0,
      stock:        1,
      images:       e.image ? [e.image] : [],
      branches:     [],
    }],
  }))

  return <ProductRow title="Recently Viewed" groups={groups} viewAllHref="/products" />
}
