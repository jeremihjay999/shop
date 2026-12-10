import { notFound } from 'next/navigation'
import { Suspense } from 'react'
import { getTenantBySlug } from '@/lib/tenant'
import {
  getProducts,
  getCategoryMenu,
  getHomepageSections,
  getBrandsAndCategories,
} from '@/lib/products'
import { CatalogueClient }     from '@/components/catalogue-client'
import { Hero }                from '@/components/hero'
import { ProductRow }          from '@/components/product-row'
import { CollectionsSection }  from '@/components/collections-section'
import { FaqsSection }         from '@/components/faqs-section'
import { ContactSection }      from '@/components/contact-section'
import { TopBrandsSection }    from '@/components/top-brands-section'

export const revalidate = 300

const slug = process.env.SHOP_SLUG || 'shop'

export default async function HomePage() {
  const tenant = await getTenantBySlug(slug)
  if (!tenant) notFound()

  // All queries in parallel — total wait = slowest one, not the sum
  const [pageResult, menuData, sectionsResult, brandsResult] = await Promise.allSettled([
    getProducts(tenant.mongoUri, tenant.mongoUriFallback, { page: 1, limit: 24 }),
    getCategoryMenu(tenant.mongoUri, tenant.mongoUriFallback),
    getHomepageSections(tenant.mongoUri, tenant.mongoUriFallback),
    getBrandsAndCategories(tenant.mongoUri, tenant.mongoUriFallback),
  ])

  const error           = pageResult.status === 'rejected'
  const initialProducts = pageResult.status === 'fulfilled' ? pageResult.value.products : []
  const initialTotal    = pageResult.status === 'fulfilled' ? pageResult.value.total    : 0

  const categories = menuData.status === 'fulfilled'
    ? menuData.value.map(m => m.category)
    : []

  const sections = sectionsResult.status === 'fulfilled'
    ? sectionsResult.value
    : { topDeals: [], newArrivals: [], recommended: [] }

  const brands = brandsResult.status === 'fulfilled'
    ? brandsResult.value.brands
    : []

  // All distinct categories from DB (for collections section)
  const allCategories = brandsResult.status === 'fulfilled'
    ? brandsResult.value.categories
    : categories

  const branchMap = new Map<string, string>()
  for (const p of initialProducts) {
    for (const b of p.branches) {
      if (b.branchId) branchMap.set(b.branchId, b.branchName)
    }
  }
  const branches = Array.from(branchMap.entries()).map(([id, name]) => ({ id, name }))

  if (pageResult.status === 'rejected') {
    console.error('[home] getProducts failed:', (pageResult as any).reason)
  }

  return (
    <>
      {/* ── Hero ──────────────────────────────────────────────────────────── */}
      <Hero />

      {/* ── Homepage product rows ─────────────────────────────────────────── */}
      <ProductRow
        title="Top Deals"
        products={sections.topDeals}
        viewAllHref="/products"
      />
      <ProductRow
        title="New Arrivals"
        products={sections.newArrivals}
        viewAllHref="/products"
      />
      <ProductRow
        title="Recommended"
        products={sections.recommended}
        viewAllHref="/products"
      />

      {/* ── Full catalogue ────────────────────────────────────────────────── */}
      <div id="catalogue" className="max-w-7xl mx-auto px-4 py-10">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-sm font-black uppercase tracking-widest text-gray-900">
            All Products
          </h2>
          <a href="/products" className="text-xs font-semibold uppercase tracking-widest text-gray-500 hover:text-black transition-colors">
            Browse All →
          </a>
        </div>

        {error ? (
          <div className="text-center py-24 text-gray-400">
            <p className="font-medium">Unable to load products right now.</p>
            <p className="text-sm mt-1">Please try again shortly.</p>
          </div>
        ) : (
          <Suspense>
            <CatalogueClient
              initialProducts={initialProducts}
              initialTotal={initialTotal}
              categories={categories}
              branches={branches}
            />
          </Suspense>
        )}
      </div>

      {/* ── Collections ───────────────────────────────────────────────────── */}
      <CollectionsSection
        categories={allCategories}
        brands={brands}
      />

      {/* ── FAQs ──────────────────────────────────────────────────────────── */}
      <FaqsSection shopName={tenant.shopName} />

      {/* ── Contact ───────────────────────────────────────────────────────── */}
      <ContactSection
        shopName={tenant.shopName}
        phone={tenant.phone}
      />

      {/* ── Top Brands ────────────────────────────────────────────────────── */}
      <TopBrandsSection brands={brands} />
    </>
  )
}
