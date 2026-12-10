// Product display rule: show productName, brand, model, variant, price always.
// Never show category on this page. See .kiro/steering/product-display-rules.md

import { notFound } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import Link from 'next/link'
import { getTenantBySlug } from '@/lib/tenant'
import { getProductById, getProducts } from '@/lib/products'
import { ProductPageClient } from './product-page-client'
import { ProductRow } from '@/components/product-row'

export const revalidate = 300

const slug = process.env.SHOP_SLUG || 'shop'

interface Props {
  params: Promise<{ id: string }>
}

export default async function ProductPage({ params }: Props) {
  const { id } = await params

  const tenant = await getTenantBySlug(slug)
  if (!tenant) notFound()

  const product = await getProductById(tenant.mongoUri, tenant.mongoUriFallback, id)
  if (!product) notFound()

  // Related products — same category, exclude current, limit 13
  let related: Awaited<ReturnType<typeof getProducts>>['products'] = []
  try {
    const result = await getProducts(tenant.mongoUri, tenant.mongoUriFallback, {
      category: product.category,
      page: 1,
      limit: 14,
    })
    related = result.products.filter(p => p._id !== product._id).slice(0, 13)
  } catch { /* non-critical */ }

  // Product display rule: brand · model · variant
  const identity = [product.brand, product.model, product.variant].filter(Boolean).join(' · ')

  return (
    <div className="min-h-screen bg-gray-50">

      {/* ── Breadcrumb ──────────────────────────────────────────────────── */}
      <div className="bg-white border-b border-gray-100">
        <div className="max-w-7xl mx-auto px-4 h-10 flex items-center gap-2 text-xs text-gray-400">
          <Link href="/" className="hover:text-black transition-colors flex items-center gap-1">
            <ArrowLeft size={12} /> Home
          </Link>
          <span>/</span>
          <span className="text-gray-700 font-medium truncate max-w-xs">
            {identity || product.productName}
          </span>
        </div>
      </div>

      {/* ── Product detail ───────────────────────────────────────────────── */}
      <div className="max-w-7xl mx-auto px-4 py-8">
        <ProductPageClient product={product} />
      </div>

      {/* ── Related products ─────────────────────────────────────────────── */}
      {related.length > 0 && (
        <div className="border-t border-gray-100 pt-2">
          <ProductRow
            title="More Like This"
            products={related}
            viewAllHref={`/products?category=${encodeURIComponent(product.category)}`}
          />
        </div>
      )}

    </div>
  )
}
