import Link from 'next/link'

interface Props {
  brands: string[]
}

export function TopBrandsSection({ brands }: Props) {
  if (!brands.length) return null

  return (
    <section className="bg-white border-t border-gray-100 py-14">
      <div className="max-w-7xl mx-auto px-4 space-y-6">

        {/* Heading */}
        <div className="text-center">
          <h2 className="text-2xl font-black uppercase tracking-widest text-gray-900">
            Top Brands
          </h2>
          <p className="text-sm text-gray-500 mt-2">
            Genuine products from the world&apos;s leading cycling brands
          </p>
        </div>

        {/* Brand pills */}
        <div className="flex flex-wrap justify-center gap-2">
          {brands.map(brand => (
            <Link
              key={brand}
              href={`/products?brand=${encodeURIComponent(brand)}`}
              className="px-5 py-2.5 text-sm font-bold border-2 border-gray-900 text-gray-900 uppercase tracking-wider hover:bg-black hover:text-white transition-colors"
            >
              {brand}
            </Link>
          ))}
        </div>

      </div>
    </section>
  )
}
