// Product display rule: show productName, brand, model, variant, price always.
// Category appears only in navigation/filter surfaces (breadcrumb, related-row links).

import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { cache, Suspense } from 'react'
import { ArrowLeft, ShieldCheck, Truck, RotateCcw, Banknote } from 'lucide-react'
import Link from 'next/link'
import { getTenantBySlug } from '@/lib/tenant'
import {
  getProductGroup, getProducts, getTopGroupKeys, resolveImage, productUrl,
  type ProductGroup,
} from '@/lib/products'
import { ProductPageClient } from './product-page-client'
import { ProductRow } from '@/components/product-row'
import { RecentlyViewed } from '@/components/recently-viewed'

export const revalidate = 3600

const slug = process.env.SHOP_SLUG || 'shop'

interface Props {
  params:       Promise<{ brand: string; model: string }>
  searchParams: Promise<{ variant?: string; id?: string }>
}

// Prerender the top groups at build time
export async function generateStaticParams() {
  const keys = await getTopGroupKeys(24)
  return keys.map(k => ({
    brand: encodeURIComponent(k.brand),
    model: encodeURIComponent(k.model || '_'),
  }))
}

// Route params may arrive percent-encoded depending on Next version —
// decode defensively so brand/model always reach the query as plain text.
function decodeSegment(s: string): string {
  try { return decodeURIComponent(s) } catch { return s }
}

// Request-scoped dedup between generateMetadata and the page body.
// anchorId (?id=) comes from the doc that backed the linking surface —
// resolve from it first so the page always shows what the UI displayed.
const loadGroup = cache(async (brandRaw: string, modelRaw: string, anchorId = '') => {
  const brand = decodeSegment(brandRaw)
  const model = decodeSegment(modelRaw)
  const tenant = await getTenantBySlug(slug)
  if (!tenant) return null
  const group = await getProductGroup(tenant.mongoUri, tenant.mongoUriFallback, brand, model, anchorId)
  if (!group) return null
  return { tenant, group }
})

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { brand, model } = await params
  const { variant, id }  = await searchParams

  // Next.js decodes route params automatically
  const data = await loadGroup(brand, model, id)
  if (!data) return { title: 'Product Not Found' }

  const { tenant, group } = data
  const activeVariant = variant
    ? group.variants.find(v => v._id === variant) ?? group.variants[0]
    : group.variants[0]

  const ogImagePath = activeVariant.images.find(i => i && !i.startsWith('data:')) ?? group.primaryImage
  const ogImage     = ogImagePath ? resolveImage(ogImagePath) : undefined

  return {
    title: `${group.productName}${activeVariant.variant ? ` — ${activeVariant.variant}` : ''} — ${tenant.shopName}`,
    description: `${group.brand} ${group.model} ${activeVariant.variant}`.trim()
      || `Buy ${group.productName} at ${tenant.shopName}.`,
    openGraph: ogImage ? { images: [ogImage] } : undefined,
    alternates: { canonical: productUrl(group.brand, group.model, group.variants[0]?._id ?? '') },
  }
}

export default async function ProductPage({ params, searchParams }: Props) {
  const { brand, model } = await params
  const { variant, id }   = await searchParams

  // Next.js decodes dynamic segments; pass them directly to the query
  const data = await loadGroup(brand, model, id)
  if (!data) notFound()
  const { tenant, group } = data

  // Related rows
  const [categoryResult, brandResult] = await Promise.allSettled([
    group.category
      ? getProducts(tenant.mongoUri, tenant.mongoUriFallback, { category: group.category, page: 1, limit: 14 })
      : Promise.resolve(null),
    group.brand
      ? getProducts(tenant.mongoUri, tenant.mongoUriFallback, { search: group.brand, page: 1, limit: 14 })
      : Promise.resolve(null),
  ])

  // Self-exclusion by group key (brand+model), not by URL string — URLs now
  // carry ?id= anchors, so string comparison would let the current product
  // reappear in its own related rows.
  const groupKeyOf = (g: ProductGroup) => `${g.brand.toLowerCase()}|||${g.model.toLowerCase()}`
  const thisKey    = groupKeyOf(group)

  const related: ProductGroup[] =
    categoryResult.status === 'fulfilled' && categoryResult.value
      ? categoryResult.value.groups
          .filter(g => groupKeyOf(g) !== thisKey)
          .slice(0, 13)
      : []

  const sameBrand: ProductGroup[] =
    brandResult.status === 'fulfilled' && brandResult.value
      ? brandResult.value.groups
          .filter(g => groupKeyOf(g) !== thisKey && g.brand === group.brand)
          .slice(0, 13)
      : []

  // Specs
  const activeVariant = variant
    ? group.variants.find(v => v._id === variant) ?? group.variants[0]
    : group.variants[0]

  const specs: { label: string; value: string }[] = [
    { label: 'Brand', value: group.brand },
    { label: 'Model', value: group.model },
  ].filter(s => s.value) as { label: string; value: string }[]

  const identity = [group.brand, group.model].filter(Boolean).join(' · ')

  const recentEntry = {
    brand:        group.brand,
    model:        group.model,
    anchorId:     group.variants[0]?._id ?? '',
    productName:  group.productName,
    variant:      activeVariant.variant,
    sellingPrice: activeVariant.sellingPrice,
    priceMin:     group.priceMin,
    priceMax:     group.priceMax,
    image:        group.primaryImage ?? '',
  }

  return (
    <div className="min-h-screen bg-gray-50 pb-24 md:pb-0">

      {/* Breadcrumb */}
      <div className="bg-white border-b border-gray-100">
        <div className="max-w-7xl mx-auto px-4 h-10 flex items-center gap-2 text-xs text-gray-400 overflow-hidden">
          <Link href="/" className="hover:text-black transition-colors flex items-center gap-1 shrink-0">
            <ArrowLeft size={12} /> Home
          </Link>
          <span className="shrink-0">/</span>
          {group.category && (
            <>
              <Link href={`/products?category=${encodeURIComponent(group.category)}`} className="hover:text-black transition-colors truncate">
                {group.category}
              </Link>
              <span className="shrink-0">/</span>
            </>
          )}
          <span className="text-gray-700 font-medium truncate">{identity || group.productName}</span>
        </div>
      </div>

      {/* Gallery + purchase panel */}
      <div className="max-w-7xl mx-auto px-4 py-8">
        <Suspense>
          <ProductPageClient
            group={group}
            shopName={tenant.shopName}
            whatsapp={tenant.whatsapp || tenant.phone || ''}
          />
        </Suspense>
      </div>

      {/* Trust strip */}
      <div className="border-y border-gray-100 bg-white">
        <div className="max-w-7xl mx-auto px-4 py-6 grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { icon: ShieldCheck, label: '100% Genuine',       sub: 'Authorized sources' },
            { icon: Truck,       label: 'Nationwide Delivery', sub: 'Across Kenya' },
            { icon: RotateCcw,   label: 'Easy Returns',        sub: 'Unused, in packaging' },
            { icon: Banknote,    label: 'Pay on Delivery',     sub: 'No prepayment' },
          ].map(({ icon: Icon, label, sub }) => (
            <div key={label} className="flex items-center gap-3">
              <div className="w-9 h-9 border border-gray-200 flex items-center justify-center shrink-0">
                <Icon size={16} className="text-gray-700" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold uppercase tracking-wide text-gray-900 truncate">{label}</p>
                <p className="text-[10px] text-gray-400 truncate">{sub}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Description + Specifications */}
      <div className="max-w-7xl mx-auto px-4 py-10 grid grid-cols-1 md:grid-cols-2 gap-10">
        <section>
          <h2 className="text-sm font-black uppercase tracking-widest text-gray-900 border-b border-gray-200 pb-3 mb-4">Description</h2>
          <p className="text-sm text-gray-400 italic">Description coming soon. Message us for full details on this product.</p>
        </section>
        <section>
          <h2 className="text-sm font-black uppercase tracking-widest text-gray-900 border-b border-gray-200 pb-3 mb-4">Specifications</h2>
          {specs.length > 0 ? (
            <dl className="divide-y divide-gray-100 border border-gray-100 bg-white">
              {specs.map(s => (
                <div key={s.label} className="flex items-center justify-between px-4 py-2.5">
                  <dt className="text-xs uppercase tracking-wide text-gray-400">{s.label}</dt>
                  <dd className="text-sm font-semibold text-gray-900 text-right">{s.value}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="text-sm text-gray-400 italic">No specifications listed.</p>
          )}
        </section>
      </div>

      {/* Related rows */}
      {sameBrand.length > 0 && (
        <ProductRow
          title={`More from ${group.brand}`}
          groups={sameBrand}
          viewAllHref={`/products?search=${encodeURIComponent(group.brand)}`}
        />
      )}
      {related.length > 0 && (
        <ProductRow
          title="More Like This"
          groups={related}
          viewAllHref={`/products?category=${encodeURIComponent(group.category)}`}
        />
      )}

      <RecentlyViewed current={recentEntry} />
    </div>
  )
}
