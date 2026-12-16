import mongoose from 'mongoose'
import { connectTenantDB } from './db'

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

export async function getProducts(
  mongoUri: string,
  mongoUriFallback: string,
  params?: { category?: string; search?: string; name?: string; page?: number; limit?: number }
): Promise<ProductPage> {
  const PAGE_LIMIT = params?.limit ?? 24
  const skip       = ((params?.page ?? 1) - 1) * PAGE_LIMIT
  // ── Connect — try primary, fall back if it fails ──────────────────────────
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

  // ── Resolve owner — no hardcoded userId ───────────────────────────────────
  const owner = await conn.db!.collection('users').findOne(
    { role: 'admin' },
    { projection: { _id: 1 } }
  ) as any

  if (!owner) {
    console.error('[products] No admin user found in tenant DB')
    return { products: [], total: 0, page: params?.page ?? 1, limit: params?.limit ?? 24 }
  }

  const ownerId = owner._id

  // ── Build query ───────────────────────────────────────────────────────────
  const query: any = { userId: ownerId }

  if (params?.category && params.category !== 'all') {
    query.category = params.category
  }
  if (params?.name) {
    query.productName = { $regex: `^${params.name}$`, $options: 'i' }
  }
  if (params?.search) {
    query.$or = [
      { productName: { $regex: params.search, $options: 'i' } },
      { brand:       { $regex: params.search, $options: 'i' } },
      { model:       { $regex: params.search, $options: 'i' } },
    ]
  }

  // ── Fetch products — strip internal pricing fields ────────────────────────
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

  console.log(`[products] found ${total} total, returning ${raw.length} (page ${params?.page ?? 1})`)

  if (raw.length === 0) return { products: [], total, page: params?.page ?? 1, limit: PAGE_LIMIT }

  // ── Per-branch stock (product_inventory) ──────────────────────────────────
  const inventories = await conn.db!.collection('product_inventory')
    .find({ userId: ownerId })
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

  // ── Assemble ──────────────────────────────────────────────────────────────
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

export async function getCategoryMenu(
  mongoUri: string,
  mongoUriFallback: string
): Promise<CategoryMenuItem[]> {
  let conn: mongoose.Connection
  try {
    conn = await connectTenantDB(mongoUri)
  } catch (err: any) {
    if (mongoUriFallback) {
      conn = await connectTenantDB(mongoUriFallback)
    } else {
      throw err
    }
  }

  // Resolve owner
  const owner = await conn.db!.collection('users').findOne(
    { role: 'admin' },
    { projection: { _id: 1 } }
  ) as any
  if (!owner) return []

  // Aggregate: group by category, collect distinct productNames
  const rows = await conn.db!.collection('products').aggregate([
    { $match: { userId: owner._id } },
    { $group: {
        _id: '$category',
        productNames: { $addToSet: '$productName' },
    }},
    { $sort: { _id: 1 } },
  ]).toArray()

  return rows
    .filter((r: any) => r._id)
    .map((r: any) => ({
      category:     r._id as string,
      productNames: (r.productNames as string[])
        .filter(Boolean)
        .sort((a, b) => a.localeCompare(b)),
    }))
}

// ── Homepage sections ─────────────────────────────────────────────────────────
export interface HomeSection {
  title:    string
  products: Product[]
}

// Shared helper — connect once, reuse across all three section queries
async function connectForHome(mongoUri: string, mongoUriFallback: string) {
  let conn: mongoose.Connection
  try {
    conn = await connectTenantDB(mongoUri)
  } catch {
    conn = await connectTenantDB(mongoUriFallback)
  }
  const owner = await conn.db!.collection('users').findOne(
    { role: 'admin' },
    { projection: { _id: 1 } }
  ) as any
  return { conn, ownerId: owner?._id ?? null }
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

export async function getHomepageSections(
  mongoUri: string,
  mongoUriFallback: string
): Promise<{ topDeals: Product[]; newArrivals: Product[]; recommended: Product[] }> {
  const { conn, ownerId } = await connectForHome(mongoUri, mongoUriFallback)
  if (!ownerId) return { topDeals: [], newArrivals: [], recommended: [] }

  // ── Resolve in-stock product IDs ─────────────────────────────────────────
  // Aggregate total stock per product across all branches, keep only > 0
  const stockAgg = await conn.db!.collection('product_inventory')
    .aggregate([
      { $match: { userId: ownerId } },
      { $group: { _id: '$productId', totalStock: { $sum: '$stock' } } },
      { $match: { totalStock: { $gt: 0 } } },
    ])
    .toArray()

  const inStockIds = stockAgg.map((r: any) => r._id)

  // Build a map of productId → totalStock so cards show correct stock status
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

  // Attach total stock from the aggregate — no extra DB query needed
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

// ── Single product by ID ──────────────────────────────────────────────────────
export async function getProductById(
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

  const owner = await conn.db!.collection('users').findOne(
    { role: 'admin' },
    { projection: { _id: 1 } }
  ) as any
  if (!owner) return null

  let oid: mongoose.Types.ObjectId
  try {
    oid = new mongoose.Types.ObjectId(id)
  } catch {
    return null  // invalid id format
  }

  const p = await conn.db!.collection('products').findOne(
    { _id: oid, userId: owner._id },
    { projection: { buyingPrice: 0, wholeSale: 0 } }
  ) as any
  if (!p) return null

  // Fetch branch stock
  const inventories = await conn.db!.collection('product_inventory')
    .find({ userId: owner._id, productId: oid })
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
    variant:      p.variant      || '',
    category:     p.category     || '',
    description:  p.description  || '',
    sellingPrice: p.sellingPrice || 0,
    stock:        p.stock        || 0,
    images:       Array.isArray(p.images) ? p.images : [],
    branches,
  }
}

// ── Brands and categories for collections/top-brands sections ────────────────
export async function getBrandsAndCategories(
  mongoUri: string,
  mongoUriFallback: string
): Promise<{ brands: string[]; categories: string[] }> {
  let conn: mongoose.Connection
  try {
    conn = await connectTenantDB(mongoUri)
  } catch {
    conn = await connectTenantDB(mongoUriFallback)
  }

  const owner = await conn.db!.collection('users').findOne(
    { role: 'admin' },
    { projection: { _id: 1 } }
  ) as any
  if (!owner) return { brands: [], categories: [] }

  const [brands, categories] = await Promise.all([
    conn.db!.collection('products').distinct('brand', {
      userId: owner._id,
      brand:  { $nin: [null, ''] },
    }),
    conn.db!.collection('products').distinct('category', {
      userId:   owner._id,
      category: { $nin: [null, ''] },
    }),
  ])

  return {
    brands:     (brands as string[]).filter(Boolean).sort(),
    categories: (categories as string[]).filter(Boolean).sort(),
  }
}
