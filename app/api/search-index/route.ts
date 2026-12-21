import { NextResponse } from 'next/server'
import { getSearchIndex } from '@/lib/products'

// In-process memo — avoids touching the serialised cache on repeat hits
let memoItems: any[] | null = null
let memoAt    = 0
const MEMO_TTL_MS = 3_600_000

const CACHE_HEADERS = {
  'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=600',
}

export async function GET() {
  try {
    if (memoItems && Date.now() - memoAt < MEMO_TTL_MS) {
      return NextResponse.json({ items: memoItems }, { headers: CACHE_HEADERS })
    }

    const items = await getSearchIndex()
    memoItems   = items
    memoAt      = Date.now()

    return NextResponse.json({ items }, { headers: CACHE_HEADERS })
  } catch (err: any) {
    console.error('[api/search-index]', err.message)
    return NextResponse.json({ items: [] })
  }
}
