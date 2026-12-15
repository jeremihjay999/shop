import { connectAdminDB, connectTenantDB } from './db'

export interface TenantInfo {
  slug:             string
  shopName:         string
  mongoUri:         string
  mongoUriFallback: string
  isActive:         boolean
  logo?:            string
  phone?:           string
  email?:           string
  address?:         string
  currency?:        string
  whatsapp?:        string
}

export async function getTenantBySlug(slug: string): Promise<TenantInfo | null> {
  try {
    // ── 1. Resolve tenant record from admin DB ────────────────────────────
    const adminConn = await connectAdminDB()
    const tenant    = await adminConn.db!.collection('tenants').findOne({
      subdomain: slug.toLowerCase().trim(),
      isActive:  true,
    }) as any

    if (!tenant) return null

    const mongoUri         = tenant.mongoUri        || ''
    const mongoUriFallback = tenant.mongoUriFallback || ''

    // ── 2. Read shop settings from tenant's own DB ────────────────────────
    // Settings live in users.settings.general — not in the tenants collection
    let shopName = tenant.shopName || slug
    let logo     = ''
    let phone    = ''
    let email    = ''
    let address  = ''
    let currency = 'KES'
    let whatsapp = ''

    try {
      let conn
      try {
        conn = await connectTenantDB(mongoUri)
      } catch {
        if (mongoUriFallback) conn = await connectTenantDB(mongoUriFallback)
        else throw new Error('No fallback URI')
      }

      const owner = await conn.db!.collection('users').findOne(
        { role: 'admin' },
        { projection: { shopName: 1, phone: 1, email: 1, settings: 1 } }
      ) as any

      if (owner) {
        const g  = owner.settings?.general || owner.settings?.shop || {}
        shopName = g.shopName  || owner.shopName || shopName
        logo     = g.logo      || ''
        phone    = g.phone     || owner.phone    || ''
        email    = g.email     || owner.email    || ''
        address  = g.address   || ''
        currency = g.currency  || 'KES'
        whatsapp = g.whatsapp  || g.whatsappNumber || phone || ''
      }
    } catch (err: any) {
      // Non-fatal — basic info still available from tenant record
      console.warn('[tenant] Could not load shop settings:', err.message)
    }

    return {
      slug:             tenant.subdomain,
      shopName,
      mongoUri,
      mongoUriFallback,
      isActive:         tenant.isActive,
      logo,
      phone,
      email,
      address,
      currency,
      whatsapp,
    }
  } catch (err: any) {
    console.error('[tenant] Failed to resolve tenant:', err.message)
    return null
  }
}
