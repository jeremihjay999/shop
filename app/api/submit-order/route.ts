// Server-side order submission — calls the POS shop API
// Keeps the shop API key off the client (not needed for direct-DB approach,
// but the POS is the system of record for orders).
//
// For the direct-DB approach we write the OnlineOrder directly into the
// tenant's DB without going through the POS HTTP API.

import { NextRequest, NextResponse } from 'next/server'
import { getTenantBySlug } from '@/lib/tenant'
import { connectTenantDB } from '@/lib/db'
import mongoose from 'mongoose'

function generateReference(): string {
  const now      = new Date()
  const datePart = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`
  const randPart = crypto.randomUUID().replace(/-/g, '').slice(0, 4).toUpperCase()
  return `ASB-${datePart}-${randPart}`
}

const onlineOrderSchema = new mongoose.Schema(
  {
    userId:     mongoose.Schema.Types.ObjectId,
    customerId: { type: mongoose.Schema.Types.ObjectId, default: null },
    reference:  String,
    status:     { type: String, default: 'pending' },
    customer:   { name: String, phone: String, delivery: String, notes: String },
    items: [{
      productId:    mongoose.Schema.Types.ObjectId,
      productName:  String,
      sellingPrice: Number,
      quantity:     Number,
      imageUrl:     String,
    }],
    subtotal:   Number,
    total:      Number,
    branchId:   mongoose.Schema.Types.ObjectId,
    branchName: String,
    source:     { type: String, default: 'online_store' },
    saleId:     { type: mongoose.Schema.Types.ObjectId, default: null },
    seenAt:     { type: Date, default: null },
    paidAt:     { type: Date, default: null },
  },
  { collection: 'online_orders', timestamps: true }
)

const customerSchema = new mongoose.Schema(
  {
    userId:         mongoose.Schema.Types.ObjectId,
    name:           { type: String, required: true, trim: true },
    phone:          { type: String, default: '', trim: true },
    email:          { type: String, default: '' },
    idNumber:       { type: String, default: '' },
    creditBalance:  { type: Number, default: 0 },
    creditLimit:    { type: Number, default: 0 },
    depositBalance: { type: Number, default: 0 },
    ledger:         { type: Array, default: [] },
    source:         { type: String, enum: ['pos', 'online_store'], default: 'online_store' },
    createdAt:      { type: Date, default: Date.now },
  },
  { collection: 'customers' }
)

const notificationSchema = new mongoose.Schema(
  {
    userId:        mongoose.Schema.Types.ObjectId,
    recipientId:   mongoose.Schema.Types.ObjectId,
    recipientType: String,
    type:          { type: String, default: 'info' },
    title:         String,
    message:       String,
    referenceId:   mongoose.Schema.Types.ObjectId,
    referenceType: { type: String, default: 'other' },
    isRead:        { type: Boolean, default: false },
  },
  { collection: 'notifications', timestamps: true }
)

// MongoDB may reject non-ObjectId ids (e.g. legacy/custom POS ids or stale
// localStorage carts). Coerce to ObjectId when valid, otherwise store null so
// the order is still accepted.
function toObjectId(value: unknown): mongoose.Types.ObjectId | null {
  if (typeof value !== 'string' || !mongoose.Types.ObjectId.isValid(value)) return null
  try {
    return new mongoose.Types.ObjectId(value)
  } catch {
    return null
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { slug, customer, items, subtotal, total, branchId, branchName } = body

    if (!slug)                   return NextResponse.json({ error: 'Missing shop identifier' }, { status: 400 })
    if (!customer?.name?.trim()) return NextResponse.json({ error: 'Customer name is required' }, { status: 400 })
    if (!customer?.phone?.trim()) return NextResponse.json({ error: 'Customer phone is required' }, { status: 400 })
    if (!Array.isArray(items) || items.length === 0) {
      return NextResponse.json({ error: 'Order must contain at least one item' }, { status: 400 })
    }

    // ── Cheap abuse caps — reject oversized payloads before any DB work ────
    // Keeps bot fuzzing of this endpoint from burning function CPU or
    // Mongo round trips.
    if (items.length > 100) {
      return NextResponse.json({ error: 'Too many items' }, { status: 400 })
    }
    if (
      customer.name.length  > 200 ||
      customer.phone.length > 40  ||
      (customer.notes && customer.notes.length > 1000)
    ) {
      return NextResponse.json({ error: 'Payload too large' }, { status: 400 })
    }
    for (const i of items) {
      if (
        String(i?.productName || '').length > 300 ||
        String(i?.imageUrl   || '').length > 2000
      ) {
        return NextResponse.json({ error: 'Payload too large' }, { status: 400 })
      }
    }

    // Resolve tenant
    const tenant = await getTenantBySlug(slug)
    if (!tenant) {
      return NextResponse.json({ error: 'Shop not found' }, { status: 404 })
    }

    const conn = await connectTenantDB(tenant.mongoUri)

    // Resolve owner userId dynamically — no hardcoded ID
    const owner = await conn.db!.collection('users').findOne(
      { role: 'admin' },
      { projection: { _id: 1 } }
    ) as any
    if (!owner) {
      return NextResponse.json({ error: 'Shop not found' }, { status: 404 })
    }

    const ownerId   = owner._id
    const reference = generateReference()

    const OnlineOrder  = conn.models.OnlineOrder      || conn.model('OnlineOrder',  onlineOrderSchema)
    const Notification = conn.models.StoreNotification || conn.model('StoreNotification', notificationSchema)
    const Customer     = conn.models.Customer          || conn.model('Customer',     customerSchema)

    // ── Upsert customer by phone (fire-and-forget after order) ───────────────
    // We resolve the customerId before creating the order so we can store it.
    let customerId: mongoose.Types.ObjectId | null = null
    try {
      const phone = customer.phone.trim()
      const existing = await Customer.findOne({ userId: ownerId, phone })
      if (existing) {
        customerId = existing._id
      } else {
        const created = await Customer.create({
          userId:  ownerId,
          name:    customer.name.trim(),
          phone,
          email:   customer.email?.trim() || '',
          source:  'online_store',
        })
        customerId = created._id
      }
    } catch (customerErr: any) {
      // Non-fatal — order still goes through even if customer upsert fails
      console.warn('[submit-order] customer upsert failed:', customerErr.message)
    }

    const order = await OnlineOrder.create({
      userId:    ownerId,
      customerId,
      reference,
      status:    'pending',
      customer: {
        name:     customer.name.trim(),
        phone:    customer.phone.trim(),
        delivery: customer.delivery?.trim() || '',
        notes:    customer.notes?.trim()    || '',
      },
      items: items.map((i: any) => ({
        productId:    toObjectId(i.productId),
        productName:  String(i.productName  || '').trim(),
        sellingPrice: Number(i.sellingPrice) || 0,
        quantity:     Math.max(1, parseInt(i.quantity) || 1),
        imageUrl:     String(i.imageUrl || '').trim(),
      })),
      subtotal:   Number(subtotal) || 0,
      total:      Number(total)    || 0,
      branchId:   toObjectId(branchId),
      branchName: branchName || '',
      source:     'online_store',
    })

    // Notify owner (fire-and-forget)
    Notification.create({
      userId:        ownerId,
      recipientId:   ownerId,
      recipientType: 'user',
      type:          'info',
      title:         'New Online Order',
      message:       `${customer.name.trim()} placed an order for ${items.length} item${items.length !== 1 ? 's' : ''} — Ref: ${reference}`,
      referenceId:   order._id,
      referenceType: 'other',
    }).catch(() => {})

    return NextResponse.json({ reference, orderId: order._id.toString() }, { status: 201 })
  } catch (err: any) {
    console.error('[submit-order]', err.message)
    return NextResponse.json({ error: err.message || 'Failed to submit order' }, { status: 500 })
  }
}
