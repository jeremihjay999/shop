import { Suspense } from 'react'
import { notFound } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { getTenantBySlug } from '@/lib/tenant'
import { getProducts, getBrandsAndCategories } from '@/lib/products'
import { ProductsGrid } from '@/components/products-grid'

export const revalidate = 3600

const slug = process.env.SHOP_SLUG || 'shop'

interface Props {
  searchParams: Promise<{
    category?: string
    search?:   string
    brand?:    string
  }>
}

export default async function ProductsPage({ searchParams }: Props) {
  const params   = await searchParams
  const tenant   = await getTenantBySlug(slug)
  if (!tenant) notFound()

  const category = params.category || ''
  const search   = params.search   || ''
  const brand    = params.brand    || ''

  // Build a page heading
  const heading = category || brand || (search ? `"${search}"` : 'All Products')

  // Run queries in parallel
  const [pageResult, bcResult] = await Promise.allSettled([
    getProducts(tenant.mongoUri, tenant.mongoUriFallback, {
      page:     1,
      limit:    24,
      category: category || undefined,
      search:   search   || brand   || undefined,
    }),
    getBrandsAndCategories(tenant.mongoUri, tenant.mongoUriFallback),
  ])

  const initialProducts = pageResult.status === 'fulfilled' ? pageResult.value.products : []
  const initialTotal    = pageResult.status === 'fulfilled' ? pageResult.value.total    : 0
  const categories      = bcResult.status   === 'fulfilled' ? bcResult.value.categories  : []
  const brands          = bcResult.status   === 'fulfilled' ? bcResult.value.brands       : []

  return (
    <div className="min-h-screen bg-gray-50">

      {/* ── Page header ───────────────────────────────────────────────────── */}
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 py-5 flex items-center gap-4">
          <Link
            href="/"
            className="text-gray-400 hover:text-black transition-colors shrink-0"
            aria-label="Back to home"
          >
            <ArrowLeft size={20} />
          </Link>
          <div className="min-w-0 flex-1">
            <h1 className="text-xl font-black uppercase tracking-wide text-gray-900 truncate">
              {heading}
            </h1>
            <p className="text-xs text-gray-400 mt-0.5 truncate">
              {initialTotal} product{initialTotal !== 1 ? 's' : ''}
              {category && ` in ${category}`}
            </p>
          </div>
        </div>
      </div>

      {/* ── Grid + sidebar ────────────────────────────────────────────────── */}
      <div className="max-w-7xl mx-auto px-4 py-8">
        <Suspense>
          <ProductsGrid
            initialProducts={initialProducts}
            initialTotal={initialTotal}
            categories={categories}
            brands={brands}
          />
        </Suspense>
      </div>

    </div>
  )
}
