'use client'

import { useState } from 'react'
import { Plus, Minus } from 'lucide-react'

interface Faq {
  q: string
  a: string
}

interface Props {
  shopName: string
}

export function FaqsSection({ shopName }: Props) {
  const [open, setOpen] = useState<number | null>(null)

  const faqs: Faq[] = [
    {
      q: `What products does ${shopName} offer?`,
      a: `${shopName} offers a complete range of bicycles, components, accessories, apparel, tools, nutrition, and maintenance products — everything a cyclist needs in one place.`,
    },
    {
      q: `Are all parts and components genuine?`,
      a: `Yes, all products sold by ${shopName} are 100% original and sourced from authorized distributors, including groupsets, wheels, sensors, helmets, accessories, and carbon upgrades.`,
    },
    {
      q: `Do you ship bicycles and components across Kenya?`,
      a: `Yes, ${shopName} ships nationwide. Bikes and heavy items are securely packed to ensure safe delivery, while smaller components and accessories are shipped via trusted courier partners.`,
    },
    {
      q: `Can I return or replace a product?`,
      a: `Eligible products can be returned or replaced as per our return policy. Items must be unused, in original condition, and accompanied by all packaging materials.`,
    },
    {
      q: `Do you offer bike rentals or pre-owned bikes?`,
      a: `Yes, ${shopName} provides rental bicycles as well as a curated selection of certified pre-owned bikes that undergo thorough inspection for safety and performance.`,
    },
    {
      q: `Do you provide servicing, tuning, or bike fitting?`,
      a: `Absolutely. ${shopName} offers professional bike servicing, tuning, repairs, and expert bike fitting to ensure optimal comfort and performance on every ride.`,
    },
  ]

  return (
    <section className="bg-gray-50 border-t border-gray-100 py-14">
      <div className="max-w-3xl mx-auto px-4 space-y-6">

        {/* Heading */}
        <div className="text-center mb-10">
          <h2 className="text-2xl font-black uppercase tracking-widest text-gray-900">
            Frequently Asked Questions
          </h2>
        </div>

        {/* Accordion */}
        <div className="divide-y divide-gray-200 border border-gray-200">
          {faqs.map((faq, i) => {
            const isOpen = open === i
            return (
              <div key={i} className="bg-white">
                <button
                  onClick={() => setOpen(isOpen ? null : i)}
                  className="w-full flex items-start justify-between gap-4 px-5 py-4 text-left hover:bg-gray-50 transition-colors"
                >
                  <span className="text-base font-semibold text-gray-900 leading-snug">
                    {faq.q}
                  </span>
                  <span className="shrink-0 mt-0.5 text-gray-400">
                    {isOpen ? <Minus size={16} /> : <Plus size={16} />}
                  </span>
                </button>
                {isOpen && (
                  <div className="px-5 pb-5">
                    <p className="text-base text-gray-600 leading-relaxed">
                      {faq.a}
                    </p>
                  </div>
                )}
              </div>
            )
          })}
        </div>

      </div>
    </section>
  )
}
