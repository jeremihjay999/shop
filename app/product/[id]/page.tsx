// Product display rule: show productName, brand, model, variant, price always.
// Category appears only in navigation/filter surfaces (breadcrumb, related-row links).

import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { cache } from 'react'
import { ArrowLeft, ShieldCheck, Truck, RotateCcw, Banknote } from 'lucide-react'
import Link from 'next/link'
import { getTenantBySlug } from '@/lib/tenant'
import { getProductById, getProducts, getTopProductIds, resolveImage } from '@/lib/products'
import { ProductPageClient } from './product-page-client'
import { ProductRow } from '@/components/product-row'
import { RecentlyViewed } from '@/components/recently-viewed'

// Cached HTML survives an hour; the product data inside comes from its own
// 15-minute data cache, so prices/stock lag at most 15 minutes on regen.
export const revalidate = 3600

const slug = process.env.SHOP_SLUG || 'shop'

interface Props {
  params: Promise<{ id: string }>
}

// Prerender the newest products at build time; the rest render on first
// request and are then served from the ISR cache with zero function CPU.
export async function generateStaticParams() {
  const ids = await getTopProductIds(24)
  return ids.map(id => ({ id }))
}

// Request-scoped dedupe: generateMetadata and the page body share one load.
const loadProduct = cache(async (id: string) => {
  const tenant = await getTenantBySlug(slug)
  if (!tenant) return null
  const product = await getProductById(tenant.mongoUri, tenant.mongoUriFallback, id)
  if (!product) return null
  return { tenant, product }
})

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params
  const data = await loadProduct(id)
  if (!data) return { title: 'Product Not Found' }
  const { tenant, product } = data
  const ogImage = product.images[0] ? resolveImage(product.images[0]) : undefined
  return {
    title:       `${product.productName} — ${tenant.shopName}`,
    description: product.description?.slice(0, 160)
      || `Buy ${product.productName} at ${tenant.shopName}.`,
    openGraph: ogImage ? { images: [ogImage] } : undefined,
  }
}

export default async function ProductPage({ params }: Props) {
  const { id } = await params

  const data = await loadProduct(id)
  if (!data) notFound()
  const { tenant, product } = data

  // ── Related rows ───────────────────────────────────────────────────────────
  const [categoryResult, brandResult] = await Promise.allSettled([
    product.category
      ? getProducts(tenant.mongoUri, tenant.mongoUriFallback, {
          category: product.category, page: 1, limit: 14,
        })
      : Promise.resolve(null),
    product.brand
      ? getProducts(tenant.mongoUri, tenant.mongoUriFallback, {
          search: product.brand, page: 1, limit: 14,
        })
      : Promise.resolve(null),
  ])

  const related =
    categoryResult.status === 'fulfilled' && categoryResult.value
      ? categoryResult.value.products.filter(p => p._id !== product._id).slice(0, 13)
      : []

  const sameBrand =
    brandResult.status === 'fulfilled' && brandResult.value
      ? brandResult.value.products
          .filter(p => p._id !== product._id && p.brand === product.brand)
          .slice(0, 13)
      : []

  // Specs — display-rule fields only
  const specs: { label: string; value: string }[] = [
    { label: 'Brand',  value: product.brand   },
    { label: 'Model',  value: product.model   },
    { label: 'Variant', value: product.variant },
    { label: 'Unit',   value: (product as any).unit },
  ].filter(s => s.value) as { label: string; value: string }[]

  const stockBranchCount = product.branches.filter(b => b.stock > 0).length
  const identity = [product.brand, product.model, product.variant].filter(Boolean).join(' · ')

  return (
    <div className="min-h-screen bg-gray-50 pb-24 md:pb-0">

      {/* ── Breadcrumb — category shown as filter navigation only ─────────── */}
      <div className="bg-white border-b border-gray-100">
        <div className="max-w-7xl mx-auto px-4 h-10 flex items-center gap-2 text-xs text-gray-400 overflow-hidden">
          <Link href="/" className="hover:text-black transition-colors flex items-center gap-1 shrink-0">
            <ArrowLeft size={12} /> Home
          </Link>
          <span className="shrink-0">/</span>
          {product.category && (
            <>
              <Link
                href={`/products?category=${encodeURIComponent(product.category)}`}
                className="hover:text-black transition-colors truncate"
              >
                {product.category}
              </Link>
              <span className="shrink-0">/</span>
            </>
          )}
          <span className="text-gray-700 font-medium truncate">
            {identity || product.productName}
          </span>
        </div>
      </div>

      {/* ── Gallery + purchase panel ──────────────────────────────────────── */}
      <div className="max-w-7xl mx-auto px-4 py-8">
        <ProductPageClient
          product={product}
          shopName={tenant.shopName}
          whatsapp={tenant.whatsapp || tenant.phone || ''}
        />
      </div>

      {/* ── Trust strip ────────────────────────────────────────────────────── */}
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

      {/* ── Description + Specifications ───────────────────────────────────── */}
      <div className="max-w-7xl mx-auto px-4 py-10 grid grid-cols-1 md:grid-cols-2 gap-10">

        {/* Description */}
        <section>
          <h2 className="text-sm font-black uppercase tracking-widest text-gray-900 border-b border-gray-200 pb-3 mb-4">
            Description
          </h2>
          {product.description ? (
            <p className="text-sm text-gray-600 leading-relaxed whitespace-pre-line">
              {product.description}
            </p>
          ) : (
            <p className="text-sm text-gray-400 italic">
              Description coming soon. Message us for full details on this product.
            </p>
          )}
          {stockBranchCount > 1 && (
            <p className="text-xs text-gray-500 mt-6 border-t border-gray-100 pt-4">
              Available at <span className="font-bold text-gray-900">{stockBranchCount}</span> branches — pick the closest one when ordering.
            </p>
          )}
        </section>

        {/* Specifications */}
        <section>
          <h2 className="text-sm font-black uppercase tracking-widest text-gray-900 border-b border-gray-200 pb-3 mb-4">
            Specifications
          </h2>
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
            <p className="text-sm text-gray-400 italic">No specifications listed for this product.</p>
          )}
        </section>
      </div>

      {/* ── Related rows ───────────────────────────────────────────────────── */}
      {sameBrand.length > 0 && (
        <ProductRow
          title={`More from ${product.brand}`}
          products={sameBrand}
          viewAllHref={`/products?search=${encodeURIComponent(product.brand)}`}
        />
      )}
      {related.length > 0 && (
        <ProductRow
          title="More Like This"
          products={related}
          viewAllHref={`/products?category=${encodeURIComponent(product.category)}`}
        />
      )}

      {/* ── Recently viewed ────────────────────────────────────────────────── */}
      <RecentlyViewed
        current={{
          _id:          product._id,
          productName:  product.productName,
          brand:        product.brand,
          model:        product.model,
          variant:      product.variant,
          sellingPrice: product.sellingPrice,
          image:         product.images[0] ?? '',
        }}
      />
    </div>
  )
}
