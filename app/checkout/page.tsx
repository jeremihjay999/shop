'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft, Loader2, ShoppingBag, Phone, MapPin, MessageSquare, User } from 'lucide-react'
import { useCart } from '@/context/cart-context'
import { formatPrice } from '@/lib/utils'

export default function CheckoutPage() {
  const router = useRouter()
  const { items, subtotal, count, clearCart } = useCart()

  const [name,       setName]       = useState('')
  const [phone,      setPhone]      = useState('')
  const [delivery,   setDelivery]   = useState('')
  const [notes,      setNotes]      = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error,      setError]      = useState('')

  const cartBranches = Array.from(
    new Map(items.map(i => [i.branchId, i.branchName])).entries()
  ).map(([id, name]) => ({ id, name }))

  const [selectedBranch, setSelectedBranch] = useState(cartBranches[0]?.id ?? '')

  if (count === 0) {
    return (
      <div className="max-w-md mx-auto px-4 py-24 text-center">
        <p className="text-gray-500 mb-4">Your cart is empty.</p>
        <Link href="/" className="text-sm text-black underline underline-offset-2">Browse products</Link>
      </div>
    )
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!name.trim())  { setError('Please enter your name.');         return }
    if (!phone.trim()) { setError('Please enter your phone number.'); return }
    setError('')
    setSubmitting(true)

    try {
      const branch = cartBranches.find(b => b.id === selectedBranch)
      const res = await fetch('/api/submit-order', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          slug:     process.env.NEXT_PUBLIC_SHOP_SLUG,
          customer: { name: name.trim(), phone: phone.trim(), delivery: delivery.trim(), notes: notes.trim() },
          items:    items.map(i => ({
            productId:    i.productId,
            productName:  i.productName,
            sellingPrice: i.sellingPrice,
            quantity:     i.quantity,
            imageUrl:     i.imageUrl,
          })),
          subtotal,
          total:      subtotal,
          branchId:   branch?.id   ?? '',
          branchName: branch?.name ?? '',
        }),
      })

      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.error || 'Something went wrong. Please try again.')
      }

      const { reference } = await res.json()
      clearCart()
      router.push(`/confirmation?ref=${encodeURIComponent(reference)}&name=${encodeURIComponent(name.trim())}`)
    } catch (err: any) {
      setError(err.message || 'Failed to submit order. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  const inputClass = "w-full px-3 py-2.5 text-sm border border-gray-300 bg-white focus:outline-none focus:ring-1 focus:ring-black focus:border-black transition-colors"

  return (
    <div className="max-w-2xl mx-auto px-4 py-10">
      <Link href="/cart" className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-black mb-6 transition-colors">
        <ArrowLeft size={14} /> Back to cart
      </Link>

      <h1 className="text-2xl font-black uppercase tracking-tight text-gray-900 mb-6">Checkout</h1>

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Customer details */}
        <div className="border border-gray-200 bg-white p-5 space-y-4">
          <h2 className="text-xs font-bold tracking-widest uppercase text-gray-500">Your Details</h2>

          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1.5">
              <User size={11} className="inline mr-1 text-gray-400" />
              Full Name <span className="text-red-500">*</span>
            </label>
            <input type="text" value={name} onChange={e => setName(e.target.value)}
              placeholder="e.g. John Kamau" required className={inputClass} />
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1.5">
              <Phone size={11} className="inline mr-1 text-gray-400" />
              Phone Number <span className="text-red-500">*</span>
            </label>
            <input type="tel" value={phone} onChange={e => setPhone(e.target.value)}
              placeholder="e.g. 0712 345 678" required className={inputClass} />
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1.5">
              <MapPin size={11} className="inline mr-1 text-gray-400" />
              Delivery Address / Collection Details
            </label>
            <input type="text" value={delivery} onChange={e => setDelivery(e.target.value)}
              placeholder="e.g. Tom Mboya Street, or 'I will collect from shop'"
              className={inputClass} />
          </div>

          {/* Branch selector */}
          {cartBranches.length > 1 && (
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1.5">Fulfil from Branch</label>
              <div className="flex flex-wrap gap-2">
                {cartBranches.map(b => (
                  <button key={b.id} type="button" onClick={() => setSelectedBranch(b.id)}
                    className={`px-3 py-1.5 text-xs font-semibold border transition-colors ${
                      selectedBranch === b.id
                        ? 'bg-black text-white border-black'
                        : 'bg-white text-gray-600 border-gray-300 hover:border-black'
                    }`}>
                    {b.name}
                  </button>
                ))}
              </div>
            </div>
          )}
          {cartBranches.length === 1 && (
            <p className="text-xs text-gray-500">
              Branch: <span className="font-semibold text-gray-700">{cartBranches[0].name}</span>
            </p>
          )}

          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1.5">
              <MessageSquare size={11} className="inline mr-1 text-gray-400" />
              Additional Notes
            </label>
            <textarea value={notes} onChange={e => setNotes(e.target.value)} rows={2}
              placeholder="Any special instructions…"
              className={`${inputClass} resize-none`} />
          </div>
        </div>

        {/* Order summary */}
        <div className="border border-gray-200 bg-white p-5">
          <h2 className="text-xs font-bold tracking-widest uppercase text-gray-500 mb-3">Order Summary</h2>
          <div className="space-y-2 mb-3">
            {items.map(item => (
              <div key={`${item.productId}__${item.branchId}`} className="flex justify-between text-sm text-gray-600">
                <span className="truncate flex-1 mr-2">{item.productName} × {item.quantity}</span>
                <span className="font-semibold text-gray-900 shrink-0">{formatPrice(item.sellingPrice * item.quantity)}</span>
              </div>
            ))}
          </div>
          <div className="border-t border-gray-100 pt-3 flex justify-between font-bold text-gray-900">
            <span>Total</span>
            <span>{formatPrice(subtotal)}</span>
          </div>
        </div>

        {/* Note */}
        <div className="border border-gray-200 bg-gray-50 px-4 py-3 text-xs text-gray-600">
          <strong className="text-gray-900">No payment now.</strong> The shop will contact you to confirm, arrange delivery or collection, and handle payment.
        </div>

        {error && <p className="text-sm text-red-500 font-medium">{error}</p>}

        <button
          type="submit"
          disabled={submitting}
          className="w-full flex items-center justify-center gap-2 py-4 bg-black hover:bg-gray-900 disabled:opacity-50 text-white text-sm font-bold uppercase tracking-widest transition-colors"
        >
          {submitting
            ? <><Loader2 size={16} className="animate-spin" /> Placing Order…</>
            : <><ShoppingBag size={16} /> Place Order</>
          }
        </button>
      </form>
    </div>
  )
}
