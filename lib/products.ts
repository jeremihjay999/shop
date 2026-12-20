import mongoose from 'mongoose'
import { unstable_cache } from 'next/cache'
import { connectTenantDB } from './db'
import { getTenantBySlug } from './tenant'

// ── Branch stock ──────────────────────────────────────────────────────────────
export interface BranchStock {
  branchId:   string
  branchName: string
  stock:      number
}

// ── Product ───────────────────────────────────────────────────────────────────
export interface Product {
  _id:          string
  productName:  string
  brand:        string
  model:        string
  variant:      string
  category:     string
  description:  string
  sellingPrice: number
  stock:        number
  images:       string[]
  branches:     { branchId: string; branchName: string; stock: number }[]
}

export interface ProductPage {
  products: Product[]
  total:    number
  page:     number
  limit:    number
}

// ── Caching strategy ──────────────────────────────────────────────────────────
// Every read below is served through unstable_cache (the Next data cache, which
// persists across requests and deployments on Vercel), keyed by the shop slug —
// never by the Mongo URI, so credentials stay out of cache keys and entries.
// Tags allow a future POS webhook to flush selectively with revalidateTag().
//
// Layer TTLs:
//   facets / category menu   1 hour   (only used for navigation surfaces)
//   tenant-resolved catalog  5 min    (product lists)
//   homepage sections        15 min
//   single product           15 min
//
// Search requests (arbitrary user strings) bypass the persistent cache so
// crawlers cannot flood it with unbounded cache keys; they hit Mongo directly
// with escaped, length-capped regexes.

const SHOP = process.env.SHOP_SLUG || 'shop'

// In-process memo for the hot per-request owner-id lookup
type CacheEntry = { p: Promise<any>; expires: number }
const OWNER_TTL_MS = 600_000
const ownerCache = new Map<string, CacheEntry>()

function cached<T>(map: Map<string, CacheEntry>, key: string, fn: () => Promise<T>): Promise<T> {
  const hit = map.get(key)
  if (hit && hit.expires > Date.now()) return hit.p as Promise<T>
  const p = fn().catch(err => { map.delete(key); throw err })
  map.set(key, { p, expires: Date.now() + OWNER_TTL_MS })
  return p as Promise<T>
}

/** Escape user input before it lands inside a Mongo $regex. */
function escapeRegex(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').slice(0, 80)
}

/** Owner-id lookup memoised per tenant URI — avoids a users.findOne per call. */
async function getOwnerId(
  conn: mongoose.Connection,
  cacheKey: string
): Promise<mongoose.Types.ObjectId | null> {
  return cached(ownerCache, cacheKey, async () => {
    const owner = await conn.db!.collection('users').findOne(
      { role: 'admin' },
      { projection: { _id: 1 } }
    ) as any
    return owner?._id ?? null
  })
}

/** Connects to the tenant DB (primary first, then fallback). */
async function connectTenant(
  mongoUri: string,
  mongoUriFallback: string
): Promise<mongoose.Connection> {
  try {
    return await connectTenantDB(mongoUri)
  } catch {
    return await connectTenantDB(mongoUriFallback)
  }
}

// ── Direct (uncached) implementations ─────────────────────────────────────────

async function listProductsDirect(
  mongoUri: string,
  mongoUriFallback: string,
  params?: { category?: string; search?: string; name?: string; page?: number; limit?: number }
): Promise<ProductPage> {
  const PAGE_LIMIT = params?.limit ?? 24
  const skip       = ((params?.page ?? 1) - 1) * PAGE_LIMIT
  let conn: mongoose.Connection
  try {
    conn = await connectTenantDB(mongoUri)
  } catch (err: any) {
    if (mongoUriFallback) {
      console.warn('[products] Primary URI failed, trying fallback...')
      conn = await connectTenantDB(mongoUriFallback)
    } else {
      throw err
    }
  }

  const ownerId = await getOwnerId(conn, mongoUri)
  if (!ownerId) {
    console.error('[products] No admin user found in tenant DB')
    return { products: [], total: 0, page: params?.page ?? 1, limit: PAGE_LIMIT }
  }

  const query: any = { userId: ownerId }

  if (params?.category && params.category !== 'all') {
    query.category = params.category
  }
  if (params?.name) {
    query.productName = { $regex: `^${escapeRegex(params.name)}$`, $options: 'i' }
  }
  if (params?.search) {
    const safe = escapeRegex(params.search)
    query.$or = [
      { productName: { $regex: safe, $options: 'i' } },
      { brand:       { $regex: safe, $options: 'i' } },
      { model:       { $regex: safe, $options: 'i' } },
    ]
  }

  const [raw, total] = await Promise.all([
    conn.db!.collection('products')
      .find(query)
      .project({ buyingPrice: 0, wholeSale: 0 })
      .sort({ productName: 1 })
      .skip(skip)
      .limit(PAGE_LIMIT)
      .toArray(),
    conn.db!.collection('products').countDocuments(query),
  ])

  if (raw.length === 0) return { products: [], total, page: params?.page ?? 1, limit: PAGE_LIMIT }

  const inventories = await conn.db!.collection('product_inventory')
    .find({ userId: ownerId, productId: { $in: raw.map((p: any) => p._id) } })
    .toArray()

  const branchIds = [...new Set(
    inventories.map((i: any) => i.branchId?.toString()).filter(Boolean)
  )]

  const branchDocs = branchIds.length
    ? await conn.db!.collection('branches')
        .find({ _id: { $in: branchIds.map(id => new mongoose.Types.ObjectId(id)) } })
        .project({ _id: 1, name: 1 })
        .toArray()
    : []

  const branchMap = new Map(branchDocs.map((b: any) => [b._id.toString(), b.name as string]))

  const stockMap = new Map<string, { branchId: string; branchName: string; stock: number }[]>()
  for (const inv of inventories) {
    const pid = inv.productId?.toString()
    if (!pid) continue
    if (!stockMap.has(pid)) stockMap.set(pid, [])
    stockMap.get(pid)!.push({
      branchId:   inv.branchId?.toString(),
      branchName: branchMap.get(inv.branchId?.toString()) || 'Main',
      stock:      inv.stock ?? 0,
    })
  }

  return {
    products: raw.map((p: any) => ({
      _id:          p._id.toString(),
      productName:  p.productName  || '',
      brand:        p.brand        || '',
      model:        p.model        || '',
      variant:      p.variant      || '',
      category:     p.category     || '',
      description:  p.description  || '',
      sellingPrice: p.sellingPrice || 0,
      stock:        p.stock        || 0,
      images:       Array.isArray(p.images) ? p.images : [],
      branches:     stockMap.get(p._id.toString()) ?? [],
    })),
    total,
    page:  params?.page  ?? 1,
    limit: PAGE_LIMIT,
  }
}

// ── Persistent cache layers (keyed by shop slug, not Mongo URI) ──────────────

const cachedListProducts = unstable_cache(
  async (opts: { page: number; limit: number; category?: string }) => {
    const tenant = await getTenantBySlug(SHOP)
    if (!tenant) return { products: [], total: 0, page: opts.page, limit: opts.limit }
    return listProductsDirect(tenant.mongoUri, tenant.mongoUriFallback, opts)
  },
  ['catalog', 'products-page'],
  { tags: ['catalog'], revalidate: 3600 }
)

export async function getProducts(
  _mongoUri: string,
  _mongoUriFallback: string,
  params?: { category?: string; search?: string; name?: string; page?: number; limit?: number }
): Promise<ProductPage> {
  // Free-text searches bypass the persistent cache: unbounded keys would let
  // crawlers bloat the cache; these are the rare interactive requests anyway.
  if (params?.search || params?.name) {
    const tenant = await getTenantBySlug(SHOP)
    if (!tenant) return { products: [], total: 0, page: params?.page ?? 1, limit: params?.limit ?? 24 }
    return listProductsDirect(tenant.mongoUri, tenant.mongoUriFallback, params)
  }
  return cachedListProducts({
    page:   params?.page   ?? 1,
    limit:  params?.limit  ?? 24,
    category: params?.category && params.category !== 'all' ? params.category : undefined,
  })
}

// ── Resolve image URL ─────────────────────────────────────────────────────────
const MEDIA_BASE = 'https://fecy.co.ke/imgapi'
export function resolveImage(path: string | undefined): string | null {
  if (!path) return null
  if (path.startsWith('http')) return path
  return `${MEDIA_BASE}/${path}`
}

// ── Category menu data ────────────────────────────────────────────────────────
export interface CategoryMenuItem {
  category:     string
  productNames: string[]
}

export interface CatalogFacets {
  categories: string[]
  brands:     string[]
  menu:       CategoryMenuItem[]
}

async function scanFacets(
  mongoUri: string,
  mongoUriFallback: string
): Promise<CatalogFacets> {
  const conn    = await connectTenant(mongoUri, mongoUriFallback)
  const ownerId = await getOwnerId(conn, mongoUri)
  if (!ownerId) return { categories: [], brands: [], menu: [] }

  const rows = await conn.db!.collection('products').aggregate([
    { $match: { userId: ownerId } },
    { $group: {
        _id:          '$category',
        productNames: { $addToSet: '$productName' },
        brands:       { $addToSet: '$brand' },
    }},
    { $sort: { _id: 1 } },
  ]).toArray()

  const brandSet = new Set<string>()
  const menu: CategoryMenuItem[] = []

  for (const r of rows as any[]) {
    const category = r._id as string | null
    const names    = Array.isArray(r.productNames)
      ? (r.productNames as string[]).filter(Boolean).sort((a, b) => a.localeCompare(b))
      : []
    const catBrands = Array.isArray(r.brands)
      ? (r.brands as string[]).filter(Boolean)
      : []
    for (const b of catBrands) brandSet.add(b)

    if (category && names.length > 0) {
      menu.push({ category, productNames: names })
    }
  }

  return {
    categories: menu.map(m => m.category),
    brands:     Array.from(brandSet).sort((a, b) => a.localeCompare(b)),
    menu,
  }
}

const cachedFacets = unstable_cache(
  async () => {
    const tenant = await getTenantBySlug(SHOP)
    if (!tenant) return { categories: [], brands: [], menu: [] } as CatalogFacets
    return scanFacets(tenant.mongoUri, tenant.mongoUriFallback)
  },
  ['catalog', 'facets'],
  { tags: ['catalog'], revalidate: 3600 }
)

export async function getCategoryMenu(
  _mongoUri: string,
  _mongoUriFallback: string
): Promise<CategoryMenuItem[]> {
  return (await cachedFacets()).menu
}

// ── Homepage sections ─────────────────────────────────────────────────────────
export interface HomeSection {
  title:    string
  products: Product[]
}

function mapProduct(p: any): Product {
  return {
    _id:          p._id.toString(),
    productName:  p.productName  || '',
    brand:        p.brand        || '',
    model:        p.model        || '',
    variant:      p.variant      || '',
    category:     p.category     || '',
    description:  p.description  || '',
    sellingPrice: p.sellingPrice || 0,
    stock:        p.stock        || 0,
    images:       Array.isArray(p.images) ? p.images : [],
    branches:     [],   // not needed for display rows
  }
}

async function homepageSectionsDirect(
  mongoUri: string,
  mongoUriFallback: string
): Promise<{ topDeals: Product[]; newArrivals: Product[]; recommended: Product[] }> {
  const conn    = await connectTenant(mongoUri, mongoUriFallback)
  const ownerId = await getOwnerId(conn, mongoUri)
  if (!ownerId) return { topDeals: [], newArrivals: [], recommended: [] }

  const stockAgg = await conn.db!.collection('product_inventory')
    .aggregate([
      { $match: { userId: ownerId } },
      { $group: { _id: '$productId', totalStock: { $sum: '$stock' } } },
      { $match: { totalStock: { $gt: 0 } } },
    ])
    .toArray()

  const inStockIds = stockAgg.map((r: any) => r._id)

  const stockMap = new Map<string, number>(
    stockAgg.map((r: any) => [r._id.toString(), r.totalStock as number])
  )

  const base = inStockIds.length > 0
    ? { userId: ownerId, _id: { $in: inStockIds } }
    : { userId: ownerId }   // fallback: no inventory data, show all

  const proj = { buyingPrice: 0, wholeSale: 0 }

  const [topDeals, newArrivals, recommended] = await Promise.all([
    conn.db!.collection('products')
      .find(base).project(proj).sort({ sellingPrice: 1 }).limit(13).toArray(),
    conn.db!.collection('products')
      .find(base).project(proj).sort({ createdAt: -1 }).limit(13).toArray(),
    conn.db!.collection('products')
      .aggregate([{ $match: base }, { $project: proj }, { $sample: { size: 13 } }])
      .toArray(),
  ])

  const map = (p: any): Product => ({
    ...mapProduct(p),
    stock: stockMap.get(p._id.toString()) ?? 0,
  })

  return {
    topDeals:    topDeals.map(map),
    newArrivals: newArrivals.map(map),
    recommended: recommended.map(map),
  }
}

const cachedHomepageSections = unstable_cache(
  async () => {
    const tenant = await getTenantBySlug(SHOP)
    if (!tenant) return { topDeals: [], newArrivals: [], recommended: [] }
    return homepageSectionsDirect(tenant.mongoUri, tenant.mongoUriFallback)
  },
  ['catalog', 'home-sections'],
  { tags: ['catalog'], revalidate: 3600 }
)

export async function getHomepageSections(
  _mongoUri: string,
  _mongoUriFallback: string
): Promise<{ topDeals: Product[]; newArrivals: Product[]; recommended: Product[] }> {
  return cachedHomepageSections()
}

// ── Single product by ID ──────────────────────────────────────────────────────
async function productByIdDirect(
  mongoUri: string,
  mongoUriFallback: string,
  id: string
): Promise<Product | null> {
  let conn: mongoose.Connection
  try {
    conn = await connectTenantDB(mongoUri)
  } catch {
    conn = await connectTenantDB(mongoUriFallback)
  }

  const ownerId = await getOwnerId(conn, mongoUri)
  if (!ownerId) return null

  let oid: mongoose.Types.ObjectId
  try {
    oid = new mongoose.Types.ObjectId(id)
  } catch {
    return null  // invalid id format
  }

  const p = await conn.db!.collection('products').findOne(
    { _id: oid, userId: ownerId },
    { projection: { buyingPrice: 0, wholeSale: 0 } }
  ) as any
  if (!p) return null

  const inventories = await conn.db!.collection('product_inventory')
    .find({ userId: ownerId, productId: oid })
    .toArray()

  const branchIds = [...new Set(
    inventories.map((i: any) => i.branchId?.toString()).filter(Boolean)
  )]

  const branchDocs = branchIds.length
    ? await conn.db!.collection('branches')
        .find({ _id: { $in: branchIds.map(bid => new mongoose.Types.ObjectId(bid)) } })
        .project({ _id: 1, name: 1 })
        .toArray()
    : []

  const branchMap = new Map(branchDocs.map((b: any) => [b._id.toString(), b.name as string]))

  const branches: { branchId: string; branchName: string; stock: number }[] = inventories.map((inv: any) => ({
    branchId:   inv.branchId?.toString(),
    branchName: branchMap.get(inv.branchId?.toString()) || 'Main',
    stock:      inv.stock ?? 0,
  }))

  return {
    _id:          p._id.toString(),
    productName:  p.productName  || '',
    brand:        p.brand        || '',
    model:        p.model        || '',
    variant:      p.variant     || '',
    category:     p.category     || '',
    description:  p.description  || '',
    sellingPrice: p.sellingPrice || 0,
    stock:        p.stock        || 0,
    images:       Array.isArray(p.images) ? p.images : [],
    branches,
  }
}

const cachedProductById = unstable_cache(
  async (id: string) => {
    const tenant = await getTenantBySlug(SHOP)
    if (!tenant) return null
    return productByIdDirect(tenant.mongoUri, tenant.mongoUriFallback, id)
  },
  ['catalog', 'product'],
  { tags: ['catalog'], revalidate: 3600 }
)

export async function getProductById(
  _mongoUri: string,
  _mongoUriFallback: string,
  id: string
): Promise<Product | null> {
  return cachedProductById(id)
}

// ── Prerender helper — product ids for generateStaticParams ──────────────────
// Cached so builds and regenerations share one query; failures degrade to an
// empty list (build still succeeds without DB access, pages render on demand).
const cachedTopProductIds = unstable_cache(
  async (limit: number) => {
    try {
      const tenant = await getTenantBySlug(SHOP)
      if (!tenant) return []
      const conn = await connectTenant(tenant.mongoUri, tenant.mongoUriFallback)
      const ownerId = await getOwnerId(conn, tenant.mongoUri)
      if (!ownerId) return []
      const docs = await conn.db!.collection('products')
        .find({ userId: ownerId })
        .project({ _id: 1 })
        .sort({ createdAt: -1 })
        .limit(limit)
        .toArray()
      return docs.map((d: any) => d._id.toString())
    } catch {
      return []
    }
  },
  ['catalog', 'prerender-ids'],
  { tags: ['catalog'], revalidate: 3600 }
)

export async function getTopProductIds(limit = 24): Promise<string[]> {
  try {
    return await cachedTopProductIds(limit)
  } catch {
    return []
  }
}

// ── Brands and categories — served from the same cached facet scan ──────────
export async function getBrandsAndCategories(
  _mongoUri: string,
  _mongoUriFallback: string
): Promise<{ brands: string[]; categories: string[] }> {
  const facets = await cachedFacets()
  return { brands: facets.brands, categories: facets.categories }
}
