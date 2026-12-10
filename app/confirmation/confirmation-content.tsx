'use client'

import { useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { CheckCircle2, Phone, Copy, Check } from 'lucide-react'
import { useState } from 'react'

export function ConfirmationContent() {
  const params    = useSearchParams()
  const reference = params.get('ref')  || ''
  const name      = params.get('name') || 'there'
  const [copied, setCopied] = useState(false)

  function copyRef() {
    navigator.clipboard.writeText(reference).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    })
  }

  return (
    <div className="max-w-md mx-auto px-4 py-16 text-center">

      {/* Success icon */}
      <div className="w-16 h-16 bg-black flex items-center justify-center mx-auto mb-6">
        <CheckCircle2 size={36} className="text-white" />
      </div>

      <h1 className="text-2xl font-black uppercase tracking-tight text-gray-900 mb-2">
        Order Received
      </h1>
      <p className="text-gray-500 text-sm mb-8">
        Thank you, <span className="font-semibold text-gray-800">{name}</span>. Your order has been submitted.
      </p>

      {/* Reference */}
      {reference && (
        <div className="border border-gray-200 bg-white px-5 py-4 mb-6">
          <p className="text-[10px] font-bold tracking-widest uppercase text-gray-400 mb-2">
            Order Reference
          </p>
          <div className="flex items-center justify-center gap-2">
            <span className="text-xl font-mono font-bold text-black">{reference}</span>
            <button
              onClick={copyRef}
              className="text-gray-400 hover:text-black transition-colors"
              aria-label="Copy reference"
            >
              {copied
                ? <Check size={15} className="text-green-600" />
                : <Copy size={15} />
              }
            </button>
          </div>
          <p className="text-xs text-gray-400 mt-1">Keep this for your records</p>
        </div>
      )}

      {/* What happens next */}
      <div className="border border-gray-200 bg-white px-5 py-4 mb-8 text-left space-y-2">
        <p className="text-xs font-bold tracking-widest uppercase text-gray-700 flex items-center gap-1.5">
          <Phone size={12} /> What happens next
        </p>
        <ul className="text-sm text-gray-600 space-y-1.5 list-disc list-inside">
          <li>The shop will review your order shortly.</li>
          <li>They will call or message you to confirm.</li>
          <li>You'll arrange payment and delivery together.</li>
        </ul>
      </div>

      <Link
        href="/"
        className="inline-flex items-center gap-2 px-8 py-3 bg-black hover:bg-gray-900 text-white text-sm font-bold uppercase tracking-widest transition-colors"
      >
        Continue Shopping
      </Link>
    </div>
  )
}
