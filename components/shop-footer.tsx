'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ChevronDown, ChevronUp, ArrowUpRight, Phone, Mail } from 'lucide-react'
import { Kaushan_Script } from 'next/font/google'

const brush = Kaushan_Script({
  weight:  '400',
  subsets: ['latin'],
  display: 'swap',
})

// ── Inline SVG social icons ───────────────────────────────────────────────────

function InstagramIcon() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="ig-grad" cx="30%" cy="107%" r="150%">
          <stop offset="0%"  stopColor="#fdf497"/>
          <stop offset="10%" stopColor="#fdf497"/>
          <stop offset="50%" stopColor="#fd5949"/>
          <stop offset="68%" stopColor="#d6249f"/>
          <stop offset="100%" stopColor="#285AEB"/>
        </radialGradient>
      </defs>
      <rect width="28" height="28" rx="7" fill="url(#ig-grad)"/>
      <circle cx="14" cy="14" r="5" stroke="white" strokeWidth="2" fill="none"/>
      <circle cx="20.5" cy="7.5" r="1.2" fill="white"/>
    </svg>
  )
}

function FacebookIcon() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect width="28" height="28" rx="6" fill="#1877F2"/>
      <path d="M15.5 22V15h2.3l.35-2.7H15.5v-1.7c0-.78.22-1.3 1.33-1.3H18V7.1A18.6 18.6 0 0015.9 7c-2.1 0-3.4 1.28-3.4 3.63V12.3H10V15h2.5v7h3z" fill="white"/>
    </svg>
  )
}

function WhatsAppIcon() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="14" cy="14" r="14" fill="#25D366"/>
      <path d="M20.5 7.5A9 9 0 007.5 20.5L6 22l1.5-1.5a9 9 0 0013-13zM14 21a7 7 0 01-3.6-1l-.4-.2-2.4.6.6-2.3-.3-.4A7 7 0 1114 21zm3.9-5.1c-.2-.1-1.2-.6-1.4-.7-.2-.1-.3-.1-.4.1-.1.2-.5.7-.6.8-.1.1-.2.1-.4 0-.2-.1-.8-.3-1.6-1-.6-.5-1-1.2-1.1-1.4-.1-.2 0-.3.1-.4l.3-.4c.1-.1.1-.2.2-.3 0-.1 0-.2 0-.3l-.6-1.5c-.2-.4-.3-.4-.4-.4h-.4c-.1 0-.3.1-.5.3-.2.2-.7.7-.7 1.7s.7 2 .8 2.1c.1.1 1.4 2.1 3.4 3 .5.2.9.3 1.2.4.5.2 1 .1 1.3-.1.4-.2.8-.7.9-1.3.1-.3.1-.5 0-.7z" fill="white"/>
    </svg>
  )
}

function YouTubeIcon() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect width="28" height="28" rx="6" fill="#FF0000"/>
      <path d="M21.4 10.2a2 2 0 00-1.4-1.4C18.8 8.5 14 8.5 14 8.5s-4.8 0-6 .3a2 2 0 00-1.4 1.4A20 20 0 006.3 14c0 1.3.1 2.5.3 3.8a2 2 0 001.4 1.4c1.2.3 6 .3 6 .3s4.8 0 6-.3a2 2 0 001.4-1.4c.2-1.2.3-2.5.3-3.8 0-1.3-.1-2.5-.3-3.8zM12.3 16.7v-5.4l4 2.7-4 2.7z" fill="white"/>
    </svg>
  )
}

function TikTokIcon() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect width="28" height="28" rx="6" fill="#010101"/>
      <path d="M19.6 10.9a5.4 5.4 0 01-3.2-1v6.2a4.7 4.7 0 11-4.7-4.7c.26 0 .52.02.77.07v2.45a2.3 2.3 0 101.6 2.2V5.5h2.33a3.6 3.6 0 00.06.62 4.1 4.1 0 002.2 2.87c.35.15.72.24 1.1.26v1.65a5.6 5.6 0 01-.06 0z" fill="#25F4EE"/>
      <path d="M19.4 9.25a4.1 4.1 0 01-2.2-2.87 3.6 3.6 0 00-.06-.62h-2.33v11.15a2.3 2.3 0 10-1.6-2.2v-2.45a5.4 5.4 0 104.7 5.4v-6.2a5.4 5.4 0 003.2 1V9.5a3.9 3.9 0 01-1.71-.25z" fill="#FE2C55"/>
      <path d="M19.6 10.9a5.4 5.4 0 01-3.2-1v6.2a4.7 4.7 0 11-4.7-4.7c.26 0 .52.02.77.07v2.45a2.3 2.3 0 101.6 2.2V5.5h2.33a3.6 3.6 0 00.06.62 4.1 4.1 0 002.2 2.87c.35.15.72.24 1.1.26v1.65z" fill="#fff"/>
    </svg>
  )
}

// ── Props ─────────────────────────────────────────────────────────────────────

interface Props {
  shopName:   string
  phone?:     string
  email?:     string
  address?:   string
  categories: string[]
}

const SHOW_COUNT = 8

const POLICY_LINKS = [
  { label: 'Terms & Conditions',         href: '/policies/terms' },
  { label: 'Return & Refund Policy',     href: '/policies/returns' },
  { label: 'Privacy Policy',             href: '/policies/privacy' },
  { label: 'Shipping & Payment Policy',  href: '/policies/shipping' },
]

const INFO_LINKS = [
  { label: 'Home',               href: '/' },
  { label: 'About Us',           href: '/about' },
  { label: 'Race Registration',  href: '/race-registration' },
  { label: 'Pro Cycling Team',   href: '/team' },
]

const INFO_MORE_LINKS = [
  { label: 'Blog',      href: '/blog' },
  { label: 'Events',    href: '/events' },
  { label: 'Careers',   href: '/careers' },
]

// ── Component ─────────────────────────────────────────────────────────────────

export function ShopFooter({ shopName, phone, email, address, categories }: Props) {
  const [infoMore,   setInfoMore]   = useState(false)
  const [shopMore,   setShopMore]   = useState(false)

  const tagline      = process.env.NEXT_PUBLIC_SHOP_TAGLINE || 'Chasing Miles, One at a Time'
  const instagramUrl = process.env.NEXT_PUBLIC_INSTAGRAM_URL || ''
  const facebookUrl  = process.env.NEXT_PUBLIC_FACEBOOK_URL  || ''
  const whatsappUrl  = process.env.NEXT_PUBLIC_WHATSAPP_URL  || ''
  const youtubeUrl   = process.env.NEXT_PUBLIC_YOUTUBE_URL   || ''
  const tiktokUrl    = process.env.NEXT_PUBLIC_TIKTOK_URL    || ''

  const socialLinks = [
    { url: instagramUrl, Icon: InstagramIcon, label: 'Instagram' },
    { url: facebookUrl,  Icon: FacebookIcon,  label: 'Facebook'  },
    { url: whatsappUrl,  Icon: WhatsAppIcon,  label: 'WhatsApp'  },
    { url: youtubeUrl,   Icon: YouTubeIcon,   label: 'YouTube'   },
    { url: tiktokUrl,    Icon: TikTokIcon,     label: 'TikTok'    },
  ].filter(s => s.url)

  const visibleCategories = shopMore ? categories : categories.slice(0, SHOW_COUNT)
  const mapsUrl = address
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`
    : '#'

  return (
    <footer className="bg-black text-white pt-14 pb-12 px-6">

      {/* ── Brand strip ───────────────────────────────────────────────────── */}
      <div className="flex justify-center mb-10">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/logoblack.jpeg"
          alt="Allstar Bike Shop"
          className="h-[56px] sm:h-[72px] w-auto object-contain opacity-90"
        />
      </div>

      {/* ── Brush tagline ──────────────────────────────────────────────────── */}
      <div className="text-center">
        <h2 className={`${brush.className} text-4xl sm:text-6xl md:text-7xl text-white leading-tight`}>
          {tagline}
        </h2>
      </div>

      {/* ── Social icons ──────────────────────────────────────────────────── */}
      {socialLinks.length > 0 && (
        <div className="mt-8 mb-14 flex items-center justify-center gap-6">
          {socialLinks.map(({ url, Icon, label }) => (
            <a
              key={label}
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={label}
              className="hover:opacity-80 transition-opacity"
            >
              <Icon />
            </a>
          ))}
        </div>
      )}

      {/* ── 4-column grid ─────────────────────────────────────────────────── */}
      <div className={`max-w-6xl mx-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10 text-sm ${socialLinks.length === 0 ? 'mt-14' : ''}`}>

        {/* ── Col 1: Information ────────────────────────────────────────────── */}
        <div>
          <h3 className="font-semibold text-base text-white mb-4 uppercase tracking-wide">
            Information
          </h3>
          <ul className="space-y-3 text-neutral-300">
            {INFO_LINKS.map(link => (
              <li key={link.href}>
                <Link href={link.href} className="hover:text-white transition-colors">
                  {link.label}
                </Link>
              </li>
            ))}
            {infoMore && INFO_MORE_LINKS.map(link => (
              <li key={link.href}>
                <Link href={link.href} className="hover:text-white transition-colors">
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
          <button
            onClick={() => setInfoMore(v => !v)}
            className="flex items-center gap-1 mt-4 text-xs text-neutral-400 hover:text-white transition-colors uppercase tracking-wide"
          >
            {infoMore ? <><ChevronUp size={13} /> Less</> : <><ChevronDown size={13} /> More</>}
          </button>
        </div>

        {/* ── Col 2: Shop (dynamic DB categories) ─────────────────────────── */}
        <div>
          <h3 className="font-semibold text-base text-white mb-4 uppercase tracking-wide">
            Shop
          </h3>
          <ul className="space-y-3 text-neutral-300">
            {visibleCategories.map(cat => (
              <li key={cat}>
                <Link
                  href={`/products?category=${encodeURIComponent(cat)}`}
                  className="hover:text-white transition-colors"
                >
                  {cat}
                </Link>
              </li>
            ))}
          </ul>
          {categories.length > SHOW_COUNT && (
            <button
              onClick={() => setShopMore(v => !v)}
              className="flex items-center gap-1 mt-4 text-xs text-neutral-400 hover:text-white transition-colors uppercase tracking-wide"
            >
              {shopMore
                ? <><ChevronUp size={13} /> Less</>
                : <><ChevronDown size={13} /> {categories.length - SHOW_COUNT} More</>
              }
            </button>
          )}
        </div>

        {/* ── Col 3: Policies ───────────────────────────────────────────────── */}
        <div>
          <h3 className="font-semibold text-base text-white mb-4 uppercase tracking-wide">
            Policies
          </h3>
          <ul className="space-y-3 text-neutral-300">
            {POLICY_LINKS.map(link => (
              <li key={link.href}>
                <Link href={link.href} className="hover:text-white transition-colors">
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        {/* ── Col 4: Contact + Location ─────────────────────────────────────── */}
        <div>
          {/* Contact */}
          <h3 className="font-semibold text-base text-white mb-3 uppercase tracking-wide">
            Contact Us
          </h3>
          <ul className="space-y-3 text-neutral-300">
            {phone && (
              <li>
                <a
                  href={`tel:${phone.replace(/\s+/g, '')}`}
                  className="flex items-center gap-2 hover:text-white transition-colors"
                >
                  <Phone size={14} className="shrink-0" />
                  {phone}
                </a>
              </li>
            )}
            {email && (
              <li>
                <a
                  href={`mailto:${email}`}
                  className="flex items-center gap-2 hover:text-white transition-colors break-all"
                >
                  <Mail size={14} className="shrink-0" />
                  {email}
                </a>
              </li>
            )}
          </ul>

          {/* Location */}
          {address && (
            <>
              <h3 className="font-semibold text-base text-white mt-8 mb-3 uppercase tracking-wide">
                Location
              </h3>
              <p className="text-neutral-300 leading-relaxed whitespace-pre-line text-sm">
                {address}
              </p>
              <a
                href={mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 mt-3 text-sm text-white underline underline-offset-4 hover:text-gray-300 transition-colors"
              >
                See Directions <ArrowUpRight size={14} />
              </a>
            </>
          )}
        </div>

      </div>

      {/* ── Bottom bar ────────────────────────────────────────────────────── */}
      <div className="max-w-6xl mx-auto mt-14 pt-6 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-neutral-500">
        <span>© {new Date().getFullYear()} {shopName}. All rights reserved.</span>
        <span>
          Powered by{' '}
          <a href="https://chambudigital.co.ke" className="text-neutral-400 hover:text-white transition-colors">
            Chambu Digital
          </a>
        </span>
      </div>

    </footer>
  )
}
