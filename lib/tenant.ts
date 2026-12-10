import { connectAdminDB } from './db'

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
}

export async function getTenantBySlug(slug: string): Promise<TenantInfo | null> {
  try {
    const conn   = await connectAdminDB()
    const tenant = await conn.db!.collection('tenants').findOne({
      subdomain: slug.toLowerCase().trim(),
      isActive:  true,
    }) as any

    if (!tenant) return null

    return {
      slug:             tenant.subdomain,
      shopName:         tenant.shopName || slug,
      mongoUri:         tenant.mongoUri,
      mongoUriFallback: tenant.mongoUriFallback || '',
      isActive:         tenant.isActive,
      logo:             tenant.logo    || '',
      phone:            tenant.phone   || '',
      email:            tenant.email   || '',
      address:          tenant.address || '',
    }
  } catch (err: any) {
    console.error('[tenant] Failed to resolve tenant:', err.message)
    return null
  }
}
