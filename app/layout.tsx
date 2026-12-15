import type { Metadata } from 'next'
import './globals.css'
import { Suspense } from 'react'
import { getTenantBySlug } from '@/lib/tenant'
import { getCategoryMenu } from '@/lib/products'
import { CartProvider } from '@/context/cart-context'
import { ShopNavbar } from '@/components/navbar'
import { AnnouncementBar } from '@/components/announcement-bar'
import { FloatingWidgets } from '@/components/floating-widgets'
import { ProductModal } from '@/components/product-modal'
import { ShopFooter } from '@/components/shop-footer'

const slug = process.env.SHOP_SLUG || 'shop'

export async function generateMetadata(): Promise<Metadata> {
  const tenant = await getTenantBySlug(slug)
  return {
    title:       tenant?.shopName ?? 'Shop',
    description: `Browse products from ${tenant?.shopName ?? 'this shop'}.`,
  }
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const tenant   = await getTenantBySlug(slug)
  const shopName = tenant?.shopName ?? 'Shop'
  const logo     = tenant?.logo     ?? ''
  const phone    = tenant?.phone    ?? ''
  const email    = tenant?.email    ?? ''
  const address  = tenant?.address  ?? ''
  const whatsapp = tenant?.whatsapp ?? phone ?? ''

  // Fetch menu data — empty array on failure, never blocks the page
  let menuData: Awaited<ReturnType<typeof getCategoryMenu>> = []
  if (tenant?.mongoUri) {
    try {
      menuData = await getCategoryMenu(tenant.mongoUri, tenant.mongoUriFallback)
    } catch (err) {
      console.error('[layout] getCategoryMenu failed:', err)
    }
  }

  return (
    <html lang="en">
      <body className="bg-gray-50">
        <CartProvider>
          <Suspense>
            <ShopNavbar shopName={shopName} logo={logo} menuData={menuData} />
          </Suspense>
          <AnnouncementBar />
          <main className="min-h-screen">{children}</main>
          <ShopFooter
            shopName={shopName}
            phone={phone}
            email={email}
            address={address}
            categories={menuData.map(m => m.category)}
          />
          <FloatingWidgets whatsappNumber={whatsapp} />
          <ProductModal />
        </CartProvider>
      </body>
    </html>
  )
}
