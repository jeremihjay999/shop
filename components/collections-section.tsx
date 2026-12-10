import Link from 'next/link'

interface Props {
  categories: string[]
  brands:     string[]
}

export function CollectionsSection({ categories, brands }: Props) {
  if (!categories.length && !brands.length) return null

  return (
    <section className="bg-white border-t border-gray-100 py-14">
      <div className="max-w-7xl mx-auto px-4 space-y-10">

        {/* Heading */}
        <div className="text-center">
          <h2 className="text-2xl font-black uppercase tracking-widest text-gray-900">
            Check Out Our Collections!
          </h2>
          <p className="text-sm text-gray-500 mt-2">
            Browse by category or shop your favourite brand
          </p>
        </div>

        {/* Categories */}
        {categories.length > 0 && (
          <div className="space-y-3">
            <p className="text-xs font-bold tracking-widest uppercase text-gray-400">
              Categories
            </p>
            <div className="flex flex-wrap gap-2">
              {categories.map(cat => (
                <Link
                  key={cat}
                  href={`/products?category=${encodeURIComponent(cat)}`}
                  className="px-4 py-2 text-sm font-semibold border border-gray-300 text-gray-700 hover:bg-black hover:text-white hover:border-black transition-colors"
                >
                  {cat}
                </Link>
              ))}
            </div>
          </div>
        )}

        {/* Brands */}
        {brands.length > 0 && (
          <div className="space-y-3">
            <p className="text-xs font-bold tracking-widest uppercase text-gray-400">
              Brands
            </p>
            <div className="flex flex-wrap gap-2">
              {brands.map(brand => (
                <Link
                  key={brand}
                  href={`/products?brand=${encodeURIComponent(brand)}`}
                  className="px-4 py-2 text-sm font-semibold border border-gray-300 text-gray-700 hover:bg-black hover:text-white hover:border-black transition-colors"
                >
                  {brand}
                </Link>
              ))}
            </div>
          </div>
        )}

      </div>
    </section>
  )
}
