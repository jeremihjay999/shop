import { NextResponse } from 'next/server'
import { unstable_cache } from 'next/cache'
import { getTenantBySlug } from '@/lib/tenant'
import { connectTenantDB } from '@/lib/db'

const slug = process.env.SHOP_SLUG || 'shop'

// ── Catalogue scan, cached for one hour ──────────────────────────────────────
// The scan itself (owner lookup + full-catalogue projection) now runs at most
// once an hour across the deployment, shared with the storefront's catalogue
// cache tag. In-process memo below keeps repeat hits on a warm instance from
// even touching the serialized cache entry.
const scanIndex = unstable_cache(
  async () => {
    const tenant = await getTenantBySlug(slug)
    if (!tenant) return []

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
    if (!ownerId) return []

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

    return raw.map((p: any) => ({
      _id:          p._id.toString(),
      productName:  p.productName  || '',
      brand:        p.brand        || '',
      model:        p.model        || '',
      variant:      p.variant      || '',
      category:     p.category     || '',
      sellingPrice: p.sellingPrice || 0,
      image: Array.isArray(p.images) && p.images[0] ? p.images[0] : null,
    }))
  },
  ['catalog', 'search-index'],
  { tags: ['catalog'], revalidate: 3600 }
)

// ── In-process memo (mirrors the persistent TTL) ─────────────────────────────
let memoItems: any[] | null = null
let memoAt = 0
const MEMO_TTL_MS = 3_600_000

const CACHE_HEADERS = {
  'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=600',
}

export async function GET() {
  try {
    if (memoItems && Date.now() - memoAt < MEMO_TTL_MS) {
      return NextResponse.json({ items: memoItems }, { headers: CACHE_HEADERS })
    }

    const items = await scanIndex()
    memoItems = items
    memoAt    = Date.now()

    return NextResponse.json({ items }, { headers: CACHE_HEADERS })
  } catch (err: any) {
    console.error('[api/search-index]', err.message)
    return NextResponse.json({ items: [] })
  }
}
