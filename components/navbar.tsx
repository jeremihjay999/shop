'use client'

import { useState, useEffect, useCallback } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import {
  User, ShoppingBag, Heart, ChevronDown, ChevronUp,
  Menu, X, MessageCircle,
} from 'lucide-react'
import { useCart } from '@/context/cart-context'
import { resolveImage } from '@/lib/products'
import { ShopMegaMenu } from '@/components/shop-mega-menu'
import { SearchBox } from '@/components/search-box'
import type { CategoryMenuItem } from '@/lib/products'

interface Props {
  shopName: string
  logo?:    string
  menuData: CategoryMenuItem[]
}

const VISIBLE_COUNT = 4

function slugify(str: string) {
  return encodeURIComponent(str.trim())
}

export function ShopNavbar({ shopName, logo, menuData }: Props) {
  const { count }  = useCart()
  const pathname   = usePathname()
  const logoUrl    = resolveImage(logo)

  const [mobileOpen,     setMobileOpen]     = useState(false)
  const [shopMenuOpen,   setShopMenuOpen]   = useState(false)
  const [mobileExpanded, setMobileExpanded] = useState<string | null>(null)
  const [mobileMore,     setMobileMore]     = useState<Record<string, boolean>>({})

  useEffect(() => {
    setShopMenuOpen(false)
    setMobileOpen(false)
  }, [pathname])

  const closeMegaMenu = useCallback(() => setShopMenuOpen(false), [])

  return (
    <header className="sticky top-0 z-50 bg-black text-white shadow-lg">

      {/* ── Top Row ───────────────────────────────────────────────────────── */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">

        {/* Brand */}
        <Link href="/" className="flex items-center gap-2.5 group min-w-0 flex-1 md:flex-none md:shrink-0">
          {logoUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={logoUrl}
              alt={shopName}
              className="h-9 w-9 rounded-full object-cover border border-white/20 shrink-0"
            />
          )}
          <div className="relative min-w-0">
            <span
              className="block text-lg sm:text-2xl font-black italic tracking-tight uppercase leading-none text-white group-hover:text-gray-200 transition-colors truncate"
              style={{ letterSpacing: '-0.02em' }}
            >
              {shopName}
            </span>
            <span className="hidden sm:flex absolute -top-1 -right-3 text-[8px] font-bold bg-white text-black rounded-full w-3.5 h-3.5 items-center justify-center leading-none">
              TM
            </span>
          </div>
        </Link>

        {/* Search — desktop */}
        <div className="hidden md:flex flex-1 max-w-xl mx-4">
          <SearchBox variant="dark" />
        </div>

        {/* Icons */}
        <div className="flex items-center gap-4 shrink-0">
          <a
            href="https://wa.me/"
            target="_blank"
            rel="noopener noreferrer"
            className="hidden sm:flex text-white hover:text-gray-300 transition-colors"
            aria-label="WhatsApp"
          >
            <MessageCircle size={20} strokeWidth={1.5} />
          </a>
          <button className="hidden sm:flex text-white hover:text-gray-300 transition-colors" aria-label="Wishlist">
            <Heart size={20} strokeWidth={1.5} />
          </button>
          <button className="text-white hover:text-gray-300 transition-colors" aria-label="Profile">
            <User size={20} strokeWidth={1.5} />
          </button>
          <Link href="/cart" className="relative text-white hover:text-gray-300 transition-colors" aria-label="Cart">
            <ShoppingBag size={20} strokeWidth={1.5} />
            {count > 0 && (
              <span className="absolute -top-2 -right-2 min-w-[16px] h-4 flex items-center justify-center rounded-full bg-red-500 text-[9px] font-bold px-1 leading-none">
                {count > 99 ? '99+' : count}
              </span>
            )}
          </Link>
          <button
            onClick={() => setMobileOpen(v => !v)}
            className="md:hidden text-white hover:text-gray-300 transition-colors"
            aria-label="Menu"
          >
            {mobileOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </div>

      {/* ── Mobile Search ──────────────────────────────────────────────────── */}
      <div className="md:hidden px-4 pb-3">
        <SearchBox variant="dark" onClose={() => setMobileOpen(false)} />
      </div>

      {/* ── Bottom Nav — desktop ──────────────────────────────────────────── */}
      <div
        className="hidden md:block border-t border-[#1a1a1a] relative"
        onMouseLeave={() => setShopMenuOpen(false)}
      >
        <nav className="max-w-7xl mx-auto px-6 h-10 flex items-center justify-center gap-8">

          {/* HOME */}
          <Link
            href="/"
            className="text-base font-semibold tracking-wide uppercase text-gray-300 hover:text-white transition-colors py-2"
          >
            HOME
          </Link>

          {/* SHOP — opens mega-menu on hover */}
          <button
            onMouseEnter={() => setShopMenuOpen(true)}
            className="flex items-center gap-1 text-base font-semibold tracking-wide uppercase transition-colors py-2 text-gray-300 hover:text-white"
          >
            SHOP
            {shopMenuOpen
              ? <ChevronUp size={14} className="transition-transform duration-200" />
              : <ChevronDown size={14} className="transition-transform duration-200" />
            }
          </button>

          {/* SALE */}
          <Link
            href="/products?sale=1"
            className="text-base font-semibold tracking-wide uppercase text-gray-300 hover:text-white transition-colors py-2"
          >
            SALE
          </Link>

          {/* MORE — simple dropdown */}
          <div className="relative group">
            <button className="flex items-center gap-1 text-base font-semibold tracking-wide uppercase text-gray-300 hover:text-white transition-colors py-2">
              MORE
              <ChevronDown size={14} className="group-hover:rotate-180 transition-transform duration-200" />
            </button>
            <div className="absolute top-full left-1/2 -translate-x-1/2 w-44 bg-black border border-[#222] shadow-xl opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 z-50">
              <div className="py-1">
                <Link href="/cart"     className="block px-4 py-2 text-sm text-gray-300 hover:text-white hover:bg-[#111] transition-colors">Cart</Link>
                <Link href="/checkout" className="block px-4 py-2 text-sm text-gray-300 hover:text-white hover:bg-[#111] transition-colors">Checkout</Link>
              </div>
            </div>
          </div>
        </nav>

        {/* Mega-menu — full width, stays open while mouse is anywhere in this div */}
        {shopMenuOpen && (
          <ShopMegaMenu items={menuData} onClose={closeMegaMenu} />
        )}
      </div>

      {/* ── Mobile Drawer ─────────────────────────────────────────────────── */}
      {mobileOpen && (
        <div className="md:hidden border-t border-[#1a1a1a] bg-black max-h-[80vh] overflow-y-auto">
          <nav className="flex flex-col px-4 py-3">

            {/* Static links */}
            <Link href="/" onClick={() => setMobileOpen(false)}
              className="text-lg font-semibold tracking-wide uppercase text-gray-300 hover:text-white py-3 border-b border-[#1a1a1a] transition-colors">
              HOME
            </Link>
            <Link href="/?sale=1" onClick={() => setMobileOpen(false)}
              className="text-lg font-semibold tracking-wide uppercase text-gray-300 hover:text-white py-3 border-b border-[#1a1a1a] transition-colors">
              SALE
            </Link>

            {/* SHOP accordion */}
            <div className="border-b border-[#1a1a1a]">
              <button
                onClick={() => setMobileExpanded(v => v === '__shop__' ? null : '__shop__')}
                className="w-full flex items-center justify-between text-lg font-semibold tracking-wide uppercase text-gray-300 hover:text-white py-3 transition-colors"
              >
                SHOP
                {mobileExpanded === '__shop__'
                  ? <ChevronUp size={14} />
                  : <ChevronDown size={14} />
                }
              </button>

              {mobileExpanded === '__shop__' && (
                <div className="pb-3 space-y-4">
                  {menuData.map(item => {
                    const isOpen = mobileExpanded === item.category
                    // We use a nested accordion per category
                    const showMore = mobileMore[item.category] ?? false
                    const visible  = showMore
                      ? item.productNames
                      : item.productNames.slice(0, VISIBLE_COUNT)

                    return (
                      <div key={item.category} className="pl-3 border-l border-white/10">
                        {/* Category row */}
                        <button
                          onClick={() => setMobileExpanded(v => v === item.category ? '__shop__' : item.category)}
                          className="w-full flex items-center justify-between text-xs font-bold tracking-widest uppercase text-white py-2"
                        >
                          <Link
                            href={`/products?category=${slugify(item.category)}`}
                            onClick={() => setMobileOpen(false)}
                            className="hover:text-gray-300"
                          >
                            {item.category}
                          </Link>
                          {item.productNames.length > 0 && (
                            isOpen
                              ? <ChevronUp size={12} />
                              : <ChevronDown size={12} />
                          )}
                        </button>

                        {/* Product names */}
                        {isOpen && (
                          <ul className="flex flex-col gap-2 pb-2">
                            {visible.map(name => (
                              <li key={name}>
                                <Link
                                  href={`/products?category=${slugify(item.category)}&search=${slugify(name)}`}
                                  onClick={() => setMobileOpen(false)}
                                  className="text-xs text-neutral-300 hover:text-white transition-colors"
                                >
                                  {name}
                                </Link>
                              </li>
                            ))}
                            {item.productNames.length > VISIBLE_COUNT && (
                              <button
                                onClick={() => setMobileMore(p => ({ ...p, [item.category]: !p[item.category] }))}
                                className="flex items-center gap-1 text-[11px] font-semibold text-neutral-400 hover:text-white transition-colors self-start mt-1"
                              >
                                {showMore
                                  ? <><ChevronUp size={11} /> LESS</>
                                  : <><ChevronDown size={11} /> {item.productNames.length - VISIBLE_COUNT} MORE</>
                                }
                              </button>
                            )}
                          </ul>
                        )}
                      </div>
                    )
                  })}
                </div>
              )}
            </div>

            {/* Icons row */}
            <div className="flex items-center gap-6 pt-4 pb-2">
              <a href="https://wa.me/" target="_blank" rel="noopener noreferrer" className="text-gray-300 hover:text-white">
                <MessageCircle size={20} strokeWidth={1.5} />
              </a>
              <button className="text-gray-300 hover:text-white" aria-label="Wishlist">
                <Heart size={20} strokeWidth={1.5} />
              </button>
            </div>
          </nav>
        </div>
      )}
    </header>
  )
}
