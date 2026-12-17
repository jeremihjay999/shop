import { NextResponse } from 'next/server'
import { getTenantBySlug } from '@/lib/tenant'
import { connectTenantDB } from '@/lib/db'

const slug = process.env.SHOP_SLUG || 'shop'

// ── In-process memo ──────────────────────────────────────────────────────────
// Mirrors the CDN s-maxage window so repeat navbar mounts and cold-ish hits on
// the same instance skip the full catalogue projection rescan.
let memoItems: any[] | null = null
let memoAt = 0
const MEMO_TTL_MS = 300_000

const CACHE_HEADERS = {
  'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=120',
}

export async function GET() {
  try {
    if (memoItems && Date.now() - memoAt < MEMO_TTL_MS) {
      return NextResponse.json({ items: memoItems }, { headers: CACHE_HEADERS })
    }

    const tenant = await getTenantBySlug(slug)
    if (!tenant) return NextResponse.json({ items: [] }, { headers: CACHE_HEADERS })

    let conn
    try {
      conn = await connectTenantDB(tenant.mongoUri)
    } catch {
      conn = await connectTenantDB(tenant.mongoUriFallback)
    }

    const ownerId = await conn.db!.collection('users').findOne(
      { role: 'admin' },
      { projection: { _id: 1 } }
    ) as any
    if (!ownerId) return NextResponse.json({ items: [] }, { headers: CACHE_HEADERS })

    // Pull only the fields needed for client-side search — no inventory, no branches
    const raw = await conn.db!.collection('products')
      .find({ userId: ownerId._id })
      .project({
        _id:          1,
        productName:  1,
        brand:        1,
        model:        1,
        variant:      1,
        category:     1,
        sellingPrice: 1,
        images:       { $slice: ['$images', 1] },  // first image only
      })
      .sort({ productName: 1 })
      .toArray()

    const items = raw.map((p: any) => ({
      _id:          p._id.toString(),
      productName:  p.productName  || '',
      brand:        p.brand        || '',
      model:        p.model        || '',
      variant:      p.variant      || '',
      category:     p.category     || '',
      sellingPrice: p.sellingPrice || 0,
      image: Array.isArray(p.images) && p.images[0] ? p.images[0] : null,
    }))

    memoItems = items
    memoAt    = Date.now()

    return NextResponse.json({ items }, { headers: CACHE_HEADERS })
  } catch (err: any) {
    console.error('[api/search-index]', err.message)
    return NextResponse.json({ items: [] })
  }
}
