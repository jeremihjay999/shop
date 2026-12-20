import { NextRequest, NextResponse } from 'next/server'
import { getTenantBySlug } from '@/lib/tenant'
import { getProducts } from '@/lib/products'

const slug = process.env.SHOP_SLUG || 'shop'

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const page     = Math.max(1, parseInt(searchParams.get('page')     || '1'))
    const limit    = Math.min(48, Math.max(1, parseInt(searchParams.get('limit') || '24')))
    const category = searchParams.get('category') || undefined
    const search   = searchParams.get('search')   || undefined
    const name     = searchParams.get('name')     || undefined

    const tenant = await getTenantBySlug(slug)
    if (!tenant) {
      return NextResponse.json({ error: 'Shop not found' }, { status: 404 })
    }

    const result = await getProducts(tenant.mongoUri, tenant.mongoUriFallback, {
      page, limit, category, search, name,
    })

    return NextResponse.json(result, {
      headers: {
        // CDN caches the response itself — bots hitting this route repeatedly
        // never wake the function once cached.
        'Cache-Control': 'public, s-maxage=600, stale-while-revalidate=300',
      },
    })
  } catch (err: any) {
    console.error('[api/products]', err.message)
    return NextResponse.json({ error: 'Failed to fetch products' }, { status: 500 })
  }
}
