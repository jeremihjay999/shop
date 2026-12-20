import { unstable_cache } from 'next/cache'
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

// ── Process-level TTL cache ──────────────────────────────────────────────────
// Two layers:
//   1. In-process promise memo (per instance) — survives concurrent renders.
//   2. unstable_cache — persists across requests AND deployments in the Next
//      data cache, so ISR regenerations and API hits skip the admin-DB
//      tenant lookup + settings read entirely. Tagged for on-demand flush.
// Shop settings rarely change; an hour of staleness is fine for the storefront.

type CacheEntry = { p: Promise<any>; expires: number }

const tenantCache = new Map<string, CacheEntry>()
const TENANT_TTL_MS = 300_000

const resolveTenantCached = unstable_cache(
  async (slug: string) => resolveTenant(slug),
  ['tenant-info'],
  { tags: ['tenant', 'catalog'], revalidate: 3600 }
)

function cached<T>(map: Map<string, CacheEntry>, key: string, fn: () => Promise<T>): Promise<T> {
  const hit = map.get(key)
  if (hit && hit.expires > Date.now()) return hit.p as Promise<T>
  const p = fn().catch(err => { map.delete(key); throw err })
  map.set(key, { p, expires: Date.now() + TENANT_TTL_MS })
  return p as Promise<T>
}

async function resolveTenant(slug: string): Promise<TenantInfo | null> {
  // ── 1. Resolve tenant record from admin DB ──────────────────────────────
  const adminConn = await connectAdminDB()
  const tenant    = await adminConn.db!.collection('tenants').findOne({
    subdomain: slug.toLowerCase().trim(),
    isActive:  true,
  }) as any

  if (!tenant) return null

  const mongoUri         = tenant.mongoUri        || ''
  const mongoUriFallback = tenant.mongoUriFallback || ''

  // ── 2. Read shop settings from tenant's own DB ──────────────────────────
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
}

export async function getTenantBySlug(slug: string): Promise<TenantInfo | null> {
  try {
    return await cached(tenantCache, slug.toLowerCase(), () =>
      resolveTenantCached(slug.toLowerCase())
    )
  } catch (err: any) {
    console.error('[tenant] Failed to resolve tenant:', err.message)
    return null
  }
}
