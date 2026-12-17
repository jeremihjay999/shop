'use client'

// Recently Viewed row — persists lightweight product summaries in
// localStorage and renders them through the standard ProductRow.
// Cards open the quick-add modal; "View Full Details" inside the modal
// leads to the full product page for accurate branch stock.

import { useState, useEffect } from 'react'
import { ProductRow } from '@/components/product-row'
import type { Product } from '@/lib/products'

export interface ViewedSummary {
  _id:          string
  productName:  string
  brand:        string
  model:        string
  variant:      string
  sellingPrice: number
  image:        string
}

const STORAGE_KEY = 'recently_viewed'
const MAX_ENTRIES = 10

interface Props {
  current: ViewedSummary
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

// Base64 images are skipped so localStorage stays well under quota
function slim(entry: ViewedSummary): ViewedSummary {
  return { ...entry, image: entry.image && !entry.image.startsWith('data:') ? entry.image : '' }
}

export function RecentlyViewed({ current }: Props) {
  const [others, setOthers] = useState<ViewedSummary[]>([])

  useEffect(() => {
    try {
      const list = readList()
        .filter(e => e && e._id !== current._id)
        .map(slim)

      const updated = [slim(current), ...list].slice(0, MAX_ENTRIES)
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated))

      // Render everything except the product currently on screen
      setOthers(updated.filter(e => e._id !== current._id).slice(0, 13))
    } catch { /* storage unavailable — row simply hides */ }
  }, [current])

  if (others.length === 0) return null

  // Synthesize Product objects for ProductRow — stock 1 lets the card show
  // "Add" and the modal synthesise an 'In Store' branch for quick add;
  // full accuracy lives on the product detail page.
  const products: Product[] = others.map(e => ({
    _id:          e._id,
    productName:  e.productName || '',
    brand:        e.brand  || '',
    model:        e.model  || '',
    variant:      e.variant || '',
    category:     '',
    description:  '',
    sellingPrice: e.sellingPrice || 0,
    stock:        1,
    images:       e.image ? [e.image] : [],
    branches:     [],
  }))

  return (
    <ProductRow
      title="Recently Viewed"
      products={products}
      viewAllHref="/products"
    />
  )
}
