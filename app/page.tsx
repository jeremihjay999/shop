import { notFound } from 'next/navigation'
import { Suspense } from 'react'
import { getTenantBySlug } from '@/lib/tenant'
import {
  getProducts,
  getCategoryMenu,
  getHomepageSections,
  getBrandsAndCategories,
  type ProductGroup,
} from '@/lib/products'
import { CatalogueClient }     from '@/components/catalogue-client'
import { Hero }                from '@/components/hero'
import { ProductRow }          from '@/components/product-row'
import { CollectionsSection }  from '@/components/collections-section'
import { FaqsSection }         from '@/components/faqs-section'
import { ContactSection }      from '@/components/contact-section'
import { TopBrandsSection }    from '@/components/top-brands-section'

export const revalidate = 3600

const slug = process.env.SHOP_SLUG || 'shop'

export default async function HomePage() {
  const tenant = await getTenantBySlug(slug)
  if (!tenant) notFound()

  const [pageResult, menuData, sectionsResult, brandsResult] = await Promise.allSettled([
    getProducts(tenant.mongoUri, tenant.mongoUriFallback, { page: 1, limit: 24 }),
    getCategoryMenu(tenant.mongoUri, tenant.mongoUriFallback),
    getHomepageSections(tenant.mongoUri, tenant.mongoUriFallback),
    getBrandsAndCategories(tenant.mongoUri, tenant.mongoUriFallback),
  ])

  const error         = pageResult.status === 'rejected'
  const initialGroups = pageResult.status === 'fulfilled' ? pageResult.value.groups : [] as ProductGroup[]
  const initialTotal  = pageResult.status === 'fulfilled' ? pageResult.value.total  : 0

  const sections = sectionsResult.status === 'fulfilled'
    ? sectionsResult.value
    : { topDeals: [], newArrivals: [], recommended: [] }

  const brands = brandsResult.status === 'fulfilled'
    ? brandsResult.value.brands
    : []

  const allCategories = brandsResult.status === 'fulfilled'
    ? brandsResult.value.categories
    : []

  if (pageResult.status === 'rejected') {
    console.error('[home] getProducts failed:', (pageResult as any).reason)
  }

  return (
    <>
      <Hero />

      <ProductRow title="Top Deals"   groups={sections.topDeals}    viewAllHref="/products" />
      <ProductRow title="New Arrivals" groups={sections.newArrivals} viewAllHref="/products" />
      <ProductRow title="Recommended" groups={sections.recommended}  viewAllHref="/products" />

      <div id="catalogue" className="max-w-7xl mx-auto px-4 py-10">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-sm font-black uppercase tracking-widest text-gray-900">All Products</h2>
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
            <CatalogueClient initialGroups={initialGroups} initialTotal={initialTotal} />
          </Suspense>
        )}
      </div>

      <CollectionsSection categories={allCategories} brands={brands} />
      <FaqsSection shopName={tenant.shopName} />
      <ContactSection shopName={tenant.shopName} phone={tenant.phone} />
      <TopBrandsSection brands={brands} />
    </>
  )
}
