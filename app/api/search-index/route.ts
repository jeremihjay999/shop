import { NextResponse } from 'next/server'
import { getTenantBySlug } from '@/lib/tenant'
import { connectTenantDB } from '@/lib/db'

const slug = process.env.SHOP_SLUG || 'shop'

export async function GET() {
  try {
    const tenant = await getTenantBySlug(slug)
    if (!tenant) return NextResponse.json({ items: [] })

    let conn
    try {
      conn = await connectTenantDB(tenant.mongoUri)
    } catch {
      conn = await connectTenantDB(tenant.mongoUriFallback)
    }

    const owner = await conn.db!.collection('users').findOne(
      { role: 'admin' },
      { projection: { _id: 1 } }
    ) as any
    if (!owner) return NextResponse.json({ items: [] })

    // Pull only the fields needed for client-side search — no inventory, no branches
    const raw = await conn.db!.collection('products')
      .find({ userId: owner._id })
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

    return NextResponse.json({ items }, {
      headers: {
        // Cache aggressively — index rarely changes mid-session
        'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=120',
      },
    })
  } catch (err: any) {
    console.error('[api/search-index]', err.message)
    return NextResponse.json({ items: [] })
  }
}
