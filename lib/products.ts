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

// ── Flat product (single POS document) ───────────────────────────────────────
// The atomic unit for cart / order submission — the POS always needs the exact
// _id of the specific variant that was purchased.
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
  branches:     BranchStock[]
}

// ── Variant (one member of a group) ──────────────────────────────────────────
export interface ProductVariant {
  _id:          string   // real POS ObjectId — always preserved for cart/orders
  variant:      string
  sellingPrice: number
  stock:        number
  images:       string[]
  branches:     BranchStock[]
}

// ── Product group ─────────────────────────────────────────────────────────────
// What listing and product detail pages work with.
// brand + model are the natural group key — they come straight from the DB.
// A singleton (no model, or genuinely unique) has variants.length === 1.
export interface ProductGroup {
  productName:  string
  brand:        string
  model:        string
  category:     string
  priceMin:     number
  priceMax:     number
  primaryImage: string
  variants:     ProductVariant[]  // ≥ 1, in-stock first then price asc
}

// ── URL helper ────────────────────────────────────────────────────────────────
// Build the product page path from brand + model.
// Both segments are encodeURIComponent-encoded so special chars (spaces,
// slashes, hyphens in model names like FC-TY501) survive the round-trip.
// anchorId is the _id of the representative doc behind whatever surface
// (card, search suggestion, recently-viewed entry) built the link. It rides
// along as ?id= so the product page can resolve the exact group that was
// displayed, even when brand/model are blank or ambiguous.
export function productUrl(
  brand: string,
  model: string,
  anchorId = ''
): string {
  const b   = brand.trim()
  const m   = model.trim()
  const id  = anchorId.trim()

  // Brandless docs keep the legacy singleton path — id rides in the model segment
  if (!b) return `/product/_/${encodeURIComponent(id || m || '_')}`

  const base = `/product/${encodeURIComponent(b)}/${encodeURIComponent(m || '_')}`
  return id ? `${base}?id=${encodeURIComponent(id)}` : base
}

// ── Paged groups ──────────────────────────────────────────────────────────────
export interface ProductGroupPage {
  groups: ProductGroup[]
  total:  number
  page:   number
  limit:  number
}

// ── Search index item (one per group) ────────────────────────────────────────
export interface SearchIndexItem {
  brand:        string
  model:        string
  anchorId:     string   // representative doc _id — resolves the group on click
  productName:  string
  variants:     string   // all variant labels joined for scoring
  category:     string
  priceMin:     number
  priceMax:     number
  image:        string | null
}

// ── Caching ───────────────────────────────────────────────────────────────────
const SHOP = process.env.SHOP_SLUG || 'shop'

type CacheEntry = { p: Promise<any>; expires: number }
const OWNER_TTL_MS = 600_000
const ownerCache   = new Map<string, CacheEntry>()

function memoCached<T>(
  map: Map<string, CacheEntry>,
  key: string,
  fn: () => Promise<T>
): Promise<T> {
  const hit = map.get(key)
  if (hit && hit.expires > Date.now()) return hit.p as Promise<T>
  const p = fn().catch(err => { map.delete(key); throw err })
  map.set(key, { p, expires: Date.now() + OWNER_TTL_MS })
  return p as Promise<T>
}

function escapeRegex(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').slice(0, 120)
}

async function getOwnerId(
  conn: mongoose.Connection,
  cacheKey: string
): Promise<mongoose.Types.ObjectId | null> {
  return memoCached(ownerCache, cacheKey, async () => {
    const owner = await conn.db!.collection('users').findOne(
      { role: 'admin' },
      { projection: { _id: 1 } }
    ) as any
    return owner?._id ?? null
  })
}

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

// ── Image resolution ──────────────────────────────────────────────────────────
const MEDIA_BASE = 'https://fecy.co.ke/imgapi'
export function resolveImage(path: string | undefined): string | null {
  if (!path) return null
  if (path.startsWith('http')) return path
  return `${MEDIA_BASE}/${path}`
}

// ── Inventory loader — one $in query for all product IDs ─────────────────────
async function loadInventoryMap(
  conn: mongoose.Connection,
  ownerId: mongoose.Types.ObjectId,
  productIds: mongoose.Types.ObjectId[]
): Promise<Map<string, BranchStock[]>> {
  if (!productIds.length) return new Map()

  const inventories = await conn.db!.collection('product_inventory')
    .find({ userId: ownerId, productId: { $in: productIds } })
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

  const result = new Map<string, BranchStock[]>()
  for (const inv of inventories) {
    const pid = inv.productId?.toString()
    if (!pid) continue
    if (!result.has(pid)) result.set(pid, [])
    result.get(pid)!.push({
      branchId:   inv.branchId?.toString(),
      branchName: branchMap.get(inv.branchId?.toString()) || 'Main',
      stock:      inv.stock ?? 0,
    })
  }
  return result
}

// ── Map raw doc → ProductVariant ──────────────────────────────────────────────
function mapVariant(p: any, branches: BranchStock[] = []): ProductVariant {
  const totalStock = branches.length
    ? branches.reduce((s, b) => s + b.stock, 0)
    : (p.stock || 0)
  return {
    _id:          p._id.toString(),
    variant:      p.variant      || '',
    sellingPrice: p.sellingPrice || 0,
    stock:        totalStock,
    images:       Array.isArray(p.images) ? p.images : [],
    branches,
  }
}

// ── Map raw doc → Product (flat, for cart) ────────────────────────────────────
function mapProduct(p: any, branches: BranchStock[] = []): Product {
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
    branches,
  }
}

// ── Build one ProductGroup from a bucket of same-brand+model docs ─────────────
// anchorId (when resolving via ?id=) pins the representative doc: the anchor
// is the doc that backed the linking card, so sorting must not replace the
// group's face between the listing render and the product page render.
function buildGroup(
  docs: any[],
  stockMap: Map<string, BranchStock[]>,
  anchorId = ''
): ProductGroup {
  // In-stock first, then price ascending
  const sorted = [...docs].sort((a, b) => {
    const aStock = (stockMap.get(a._id.toString()) ?? []).reduce((s, b) => s + b.stock, 0) || (a.stock || 0)
    const bStock = (stockMap.get(b._id.toString()) ?? []).reduce((s, b) => s + b.stock, 0) || (b.stock || 0)
    if (aStock > 0 && bStock === 0) return -1
    if (aStock === 0 && bStock > 0) return  1
    return (a.sellingPrice || 0) - (b.sellingPrice || 0)
  })

  // Pin the anchor doc as the representative so the card title and the
  // product-page title can never diverge.
  if (anchorId) {
    const idx = sorted.findIndex(d => d._id.toString() === anchorId)
    if (idx > 0) {
      const [anchorDoc] = sorted.splice(idx, 1)
      sorted.unshift(anchorDoc)
    }
  }

  const rep      = sorted[0]
  const variants = sorted.map(d => mapVariant(d, stockMap.get(d._id.toString()) ?? []))
  const prices   = variants.map(v => v.sellingPrice)

  const primaryImage = (() => {
    for (const v of variants) {
      const img = v.images.find(i => i && !i.startsWith('data:'))
      if (img) return img
    }
    return variants[0]?.images[0] ?? ''
  })()

  return {
    productName:  rep.productName || '',
    brand:        rep.brand       || '',
    model:        rep.model       || '',
    category:     rep.category    || '',
    priceMin:     Math.min(...prices),
    priceMax:     Math.max(...prices),
    primaryImage,
    variants,
  }
}

// ── Collapse flat docs into ProductGroup[] ────────────────────────────────────
// Groups by brand (case-insensitive) + model (case-insensitive).
// Docs with no brand are kept as individual singletons keyed by _id.
function groupDocs(
  docs: any[],
  stockMap: Map<string, BranchStock[]>
): ProductGroup[] {
  const buckets = new Map<string, any[]>()
  for (const doc of docs) {
    const brand = (doc.brand || '').trim()
    const model = (doc.model || '').trim()
    const key   = brand
      ? `${brand.toLowerCase()}|||${model.toLowerCase()}`
      : `__solo__${doc._id}`
    if (!buckets.has(key)) buckets.set(key, [])
    buckets.get(key)!.push(doc)
  }
  return Array.from(buckets.values()).map(ds => buildGroup(ds, stockMap))
}

// ── Listing ───────────────────────────────────────────────────────────────────
async function listGroupsDirect(
  mongoUri: string,
  mongoUriFallback: string,
  params?: { category?: string; search?: string; name?: string; page?: number; limit?: number }
): Promise<ProductGroupPage> {
  const PAGE_LIMIT = params?.limit ?? 24
  const skip       = ((params?.page ?? 1) - 1) * PAGE_LIMIT

  const conn = await connectTenant(mongoUri, mongoUriFallback)
  const ownerId = await getOwnerId(conn, mongoUri)
  if (!ownerId) return { groups: [], total: 0, page: params?.page ?? 1, limit: PAGE_LIMIT }

  const query: any = { userId: ownerId }
  if (params?.category && params.category !== 'all') query.category = params.category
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

  if (!raw.length) return { groups: [], total, page: params?.page ?? 1, limit: PAGE_LIMIT }

  const stockMap = await loadInventoryMap(conn, ownerId, raw.map((p: any) => p._id))
  const groups   = groupDocs(raw, stockMap)

  return { groups, total, page: params?.page ?? 1, limit: PAGE_LIMIT }
}

const cachedListGroups = unstable_cache(
  async (opts: { page: number; limit: number; category?: string }) => {
    const tenant = await getTenantBySlug(SHOP)
    if (!tenant) return { groups: [], total: 0, page: opts.page, limit: opts.limit }
    return listGroupsDirect(tenant.mongoUri, tenant.mongoUriFallback, opts)
  },
  ['catalog', 'groups-page'],
  { tags: ['catalog'], revalidate: 3600 }
)

export async function getProducts(
  _mongoUri: string,
  _mongoUriFallback: string,
  params?: { category?: string; search?: string; name?: string; page?: number; limit?: number }
): Promise<ProductGroupPage> {
  if (params?.search || params?.name) {
    const tenant = await getTenantBySlug(SHOP)
    if (!tenant) return { groups: [], total: 0, page: params?.page ?? 1, limit: params?.limit ?? 24 }
    return listGroupsDirect(tenant.mongoUri, tenant.mongoUriFallback, params)
  }
  return cachedListGroups({
    page:     params?.page  ?? 1,
    limit:    params?.limit ?? 24,
    category: params?.category && params.category !== 'all' ? params.category : undefined,
  })
}

// ── Facets ────────────────────────────────────────────────────────────────────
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
    { $group: { _id: '$category', productNames: { $addToSet: '$productName' }, brands: { $addToSet: '$brand' } } },
    { $sort: { _id: 1 } },
  ]).toArray()

  const brandSet = new Set<string>()
  const menu: CategoryMenuItem[] = []
  for (const r of rows as any[]) {
    const category  = r._id as string | null
    const names     = Array.isArray(r.productNames)
      ? (r.productNames as string[]).filter(Boolean).sort((a, b) => a.localeCompare(b))
      : []
    const catBrands = Array.isArray(r.brands) ? (r.brands as string[]).filter(Boolean) : []
    for (const b of catBrands) brandSet.add(b)
    if (category && names.length > 0) menu.push({ category, productNames: names })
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

export async function getBrandsAndCategories(
  _mongoUri: string,
  _mongoUriFallback: string
): Promise<{ brands: string[]; categories: string[] }> {
  const facets = await cachedFacets()
  return { brands: facets.brands, categories: facets.categories }
}

// ── Homepage sections ─────────────────────────────────────────────────────────
async function homepageSectionsDirect(
  mongoUri: string,
  mongoUriFallback: string
): Promise<{ topDeals: ProductGroup[]; newArrivals: ProductGroup[]; recommended: ProductGroup[] }> {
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

  const inStockIds  = stockAgg.map((r: any) => r._id)
  const flatStockMap = new Map<string, number>(
    stockAgg.map((r: any) => [r._id.toString(), r.totalStock as number])
  )

  const base = inStockIds.length > 0
    ? { userId: ownerId, _id: { $in: inStockIds } }
    : { userId: ownerId }
  const proj = { buyingPrice: 0, wholeSale: 0 }

  const [topDealsRaw, newArrivalsRaw, recommendedRaw] = await Promise.all([
    conn.db!.collection('products').find(base).project(proj).sort({ sellingPrice: 1 }).limit(26).toArray(),
    conn.db!.collection('products').find(base).project(proj).sort({ createdAt: -1 }).limit(26).toArray(),
    conn.db!.collection('products').aggregate([{ $match: base }, { $project: proj }, { $sample: { size: 26 } }]).toArray(),
  ])

  const emptyMap  = new Map<string, BranchStock[]>()
  const toGroups  = (raw: any[]) => {
    const withStock = raw.map(p => ({ ...p, stock: flatStockMap.get(p._id.toString()) ?? 0 }))
    return groupDocs(withStock, emptyMap).slice(0, 13)
  }

  return {
    topDeals:    toGroups(topDealsRaw),
    newArrivals: toGroups(newArrivalsRaw),
    recommended: toGroups(recommendedRaw),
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
): Promise<{ topDeals: ProductGroup[]; newArrivals: ProductGroup[]; recommended: ProductGroup[] }> {
  return cachedHomepageSections()
}

// ── Single product group by brand + model ─────────────────────────────────────
// Direct exact-match query — no slug reversal, no scanning.
// brand and model come straight from the URL segments (decoded by Next.js).
async function productGroupDirect(
  mongoUri: string,
  mongoUriFallback: string,
  brand: string,
  model: string
): Promise<ProductGroup | null> {
  const conn = await connectTenant(mongoUri, mongoUriFallback)
  const ownerId = await getOwnerId(conn, mongoUri)
  if (!ownerId) return null

  const proj = { projection: { buyingPrice: 0, wholeSale: 0 } }

  let docs: any[]

  if (!brand.trim()) {
    // No-brand singleton — look up by ObjectId (model param carries the _id)
    if (!model.trim()) return null
    try {
      const oid = new mongoose.Types.ObjectId(model.trim())
      const doc = await conn.db!.collection('products').findOne(
        { _id: oid, userId: ownerId },
        proj
      ) as any
      if (!doc) return null
      docs = [doc]
    } catch {
      return null
    }
  } else if (model.trim()) {
    // Both brand and model — exact case-insensitive match
    docs = await conn.db!.collection('products')
      .find({
        userId: ownerId,
        brand:  { $regex: `^${escapeRegex(brand.trim())}$`, $options: 'i' },
        model:  { $regex: `^${escapeRegex(model.trim())}$`, $options: 'i' },
      }, proj)
      .toArray()
  } else {
    // Brand only (model is blank or placeholder '_')
    docs = await conn.db!.collection('products')
      .find({
        userId: ownerId,
        brand:  { $regex: `^${escapeRegex(brand.trim())}$`, $options: 'i' },
        $or: [{ model: '' }, { model: { $exists: false } }],
      }, proj)
      .toArray()
  }

  if (!docs.length) return null

  const stockMap = await loadInventoryMap(conn, ownerId, docs.map(d => d._id))
  return buildGroup(docs, stockMap)
}

// Per-group in-process cache (brand+model keyed) — avoids unstable_cache
// static key limitation. TTL matches the other catalog caches.
const groupCache = new Map<string, CacheEntry>()
const GROUP_TTL_MS = 3_600_000

// Anchor-based resolution — the card, suggestion, or recently-viewed entry
// that produced the link was itself built from a real doc. Start from that
// doc and rebuild its group using the exact same key the listing surfaces
// used (brand+model; brandless docs are singletons). Guarantees the page
// shows what the UI showed, and never 404s while the doc still exists.
async function productGroupFromAnchor(
  mongoUri: string,
  mongoUriFallback: string,
  anchorId: string
): Promise<ProductGroup | null> {
  const conn = await connectTenant(mongoUri, mongoUriFallback)
  const ownerId = await getOwnerId(conn, mongoUri)
  if (!ownerId) return null

  const proj = { projection: { buyingPrice: 0, wholeSale: 0 } }

  let anchor: any
  try {
    anchor = await conn.db!.collection('products').findOne(
      { _id: new mongoose.Types.ObjectId(anchorId), userId: ownerId },
      proj
    ) as any
  } catch {
    return null
  }
  if (!anchor) return null

  const brand = (anchor.brand || '').trim()
  const model = (anchor.model || '').trim()

  let docs: any[]

  if (!brand) {
    // Matches listing grouping — brandless docs stay singletons
    docs = [anchor]
  } else if (model) {
    docs = await conn.db!.collection('products')
      .find({
        userId: ownerId,
        brand:  { $regex: `^${escapeRegex(brand)}$`, $options: 'i' },
        model:  { $regex: `^${escapeRegex(model)}$`, $options: 'i' },
      }, proj)
      .toArray()
  } else {
    docs = await conn.db!.collection('products')
      .find({
        userId: ownerId,
        brand:  { $regex: `^${escapeRegex(brand)}$`, $options: 'i' },
        $or: [{ model: '' }, { model: { $exists: false } }],
      }, proj)
      .toArray()
  }

  if (!docs.length) docs = [anchor]

  const stockMap = await loadInventoryMap(conn, ownerId, docs.map(d => d._id))
  return buildGroup(docs, stockMap, anchorId)
}

export async function getProductGroup(
  _mongoUri: string,
  _mongoUriFallback: string,
  brand: string,
  model: string,
  anchorId = ''
): Promise<ProductGroup | null> {
  const id = anchorId.trim()
  if (id && /^[0-9a-f]{24}$/i.test(id)) {
    return memoCached(groupCache, `anchor:${id}`, async () => {
      const tenant = await getTenantBySlug(SHOP)
      if (!tenant) return null
      return productGroupFromAnchor(tenant.mongoUri, tenant.mongoUriFallback, id)
    })
  }

  const resolvedBrand = brand === '_' ? '' : brand
  const resolvedModel = model === '_' ? '' : model
  const key = `${resolvedBrand.toLowerCase()}|||${resolvedModel.toLowerCase()}`
  return memoCached(groupCache, key, async () => {
    const tenant = await getTenantBySlug(SHOP)
    if (!tenant) return null
    return productGroupDirect(tenant.mongoUri, tenant.mongoUriFallback, resolvedBrand, resolvedModel)
  })
}

// ── Single flat product by ID (for cart context) ──────────────────────────────
async function productByIdDirect(
  mongoUri: string,
  mongoUriFallback: string,
  id: string
): Promise<Product | null> {
  const conn = await connectTenant(mongoUri, mongoUriFallback)
  const ownerId = await getOwnerId(conn, mongoUri)
  if (!ownerId) return null

  let oid: mongoose.Types.ObjectId
  try { oid = new mongoose.Types.ObjectId(id) } catch { return null }

  const p = await conn.db!.collection('products').findOne(
    { _id: oid, userId: ownerId },
    { projection: { buyingPrice: 0, wholeSale: 0 } }
  ) as any
  if (!p) return null

  const stockMap = await loadInventoryMap(conn, ownerId, [oid])
  return mapProduct(p, stockMap.get(id) ?? [])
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

// ── Search index ──────────────────────────────────────────────────────────────
async function buildSearchIndexDirect(
  mongoUri: string,
  mongoUriFallback: string
): Promise<SearchIndexItem[]> {
  const conn    = await connectTenant(mongoUri, mongoUriFallback)
  const ownerId = await getOwnerId(conn, mongoUri)
  if (!ownerId) return []

  const raw = await conn.db!.collection('products')
    .find({ userId: ownerId })
    .project({ _id: 1, productName: 1, brand: 1, model: 1, variant: 1, category: 1, sellingPrice: 1, images: { $slice: ['$images', 1] } })
    .sort({ productName: 1 })
    .toArray()

  const emptyMap = new Map<string, BranchStock[]>()
  const groups   = groupDocs(raw, emptyMap)

  return groups.map(g => ({
    brand:       g.brand,
    model:       g.model,
    anchorId:    g.variants[0]?._id ?? '',
    productName: g.productName,
    variants:    [...new Set(g.variants.map(v => v.variant).filter(Boolean))].join(', '),
    category:    g.category,
    priceMin:    g.priceMin,
    priceMax:    g.priceMax,
    image:       g.primaryImage && !g.primaryImage.startsWith('data:') ? g.primaryImage : null,
  }))
}

const cachedSearchIndex = unstable_cache(
  async () => {
    const tenant = await getTenantBySlug(SHOP)
    if (!tenant) return []
    return buildSearchIndexDirect(tenant.mongoUri, tenant.mongoUriFallback)
  },
  ['catalog', 'search-index'],
  { tags: ['catalog'], revalidate: 3600 }
)

export async function getSearchIndex(): Promise<SearchIndexItem[]> {
  return cachedSearchIndex()
}

// ── Prerender helper — top brand+model pairs for generateStaticParams ─────────
export interface GroupKey { brand: string; model: string }

const cachedTopGroupKeys = unstable_cache(
  async (limit: number): Promise<GroupKey[]> => {
    try {
      const tenant = await getTenantBySlug(SHOP)
      if (!tenant) return []
      const conn    = await connectTenant(tenant.mongoUri, tenant.mongoUriFallback)
      const ownerId = await getOwnerId(conn, tenant.mongoUri)
      if (!ownerId) return []

      const docs = await conn.db!.collection('products')
        .find({ userId: ownerId, brand: { $ne: '' } })
        .project({ _id: 0, brand: 1, model: 1 })
        .sort({ createdAt: -1 })
        .limit(limit * 4)
        .toArray()

      const seen = new Set<string>()
      const keys: GroupKey[] = []
      for (const d of docs) {
        const key = `${(d.brand || '').toLowerCase()}|||${(d.model || '').toLowerCase()}`
        if (!seen.has(key)) {
          seen.add(key)
          keys.push({ brand: d.brand || '', model: d.model || '' })
        }
        if (keys.length >= limit) break
      }
      return keys
    } catch {
      return []
    }
  },
  ['catalog', 'prerender-keys'],
  { tags: ['catalog'], revalidate: 3600 }
)

export async function getTopGroupKeys(limit = 24): Promise<GroupKey[]> {
  try {
    return await cachedTopGroupKeys(limit)
  } catch {
    return []
  }
}
