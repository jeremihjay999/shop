'use client'

// Product display rule: productName, brand, model, variant, price always.
// Never show category on product surfaces.

import { useState, useCallback, useEffect } from 'react'
import { useSearchParams } from 'next/navigation'
import {
  ShoppingCart, Package, Check, Plus, Minus, ChevronLeft, ChevronRight,
  X, Share2, MessageCircle,
} from 'lucide-react'
import { useCart } from '@/context/cart-context'
import { resolveImage, type ProductGroup, type ProductVariant, type BranchStock } from '@/lib/products'
import { formatPrice, cn } from '@/lib/utils'
import { VariantPicker } from '@/components/variant-picker'

interface Props {
  group:    ProductGroup
  shopName: string
  whatsapp: string
}

export function ProductPageClient({ group, shopName, whatsapp }: Props) {
  const { addItem, updateQty, items } = useCart()
  const searchParams = useSearchParams()

  // Resolve initial variant from ?variant=<_id> or first variant
  const initialVariant = (() => {
    const paramId = searchParams.get('variant')
    if (paramId) {
      const found = group.variants.find(v => v._id === paramId)
      if (found) return found
    }
    return group.variants[0]
  })()

  const [selectedVariant, setSelectedVariant] = useState<ProductVariant>(initialVariant)

  // Gallery state
  const images = selectedVariant.images.filter(Boolean)
  const [activeImg, setActiveImg] = useState(0)
  const [lightbox,  setLightbox]  = useState(false)

  useEffect(() => { setActiveImg(0) }, [selectedVariant._id])

  const prevImg = useCallback(
    () => setActiveImg(i => (i - 1 + images.length) % images.length),
    [images.length]
  )
  const nextImg = useCallback(
    () => setActiveImg(i => (i + 1) % images.length),
    [images.length]
  )

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape')     setLightbox(false)
      if (e.key === 'ArrowLeft')  prevImg()
      if (e.key === 'ArrowRight') nextImg()
    }
    if (lightbox) document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [lightbox, prevImg, nextImg])

  // Branch state
  const resolveBranches = (v: ProductVariant): BranchStock[] =>
    v.branches.length > 0
      ? v.branches
      : v.stock > 0
        ? [{ branchId: 'default', branchName: 'In Store', stock: v.stock }]
        : []

  const branches = resolveBranches(selectedVariant)
  const [selectedBranchId, setSelectedBranchId] = useState(branches[0]?.branchId ?? '')
  const [qty,    setQty]    = useState(1)
  const [added,  setAdded]  = useState(false)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    const b = resolveBranches(selectedVariant)
    setSelectedBranchId(b[0]?.branchId ?? '')
    setQty(1)
  }, [selectedVariant._id]) // eslint-disable-line react-hooks/exhaustive-deps

  const selectedBranch      = branches.find(b => b.branchId === selectedBranchId) ?? branches[0] ?? null
  const hasMultipleBranches = branches.length > 1
  const maxQty              = selectedBranch?.stock ?? 0
  const inStock             = maxQty > 0
  const totalInStock        = branches.reduce((s, b) => s + b.stock, 0)

  const stockLabel =
    !inStock     ? 'Out of stock'
    : maxQty <= 3  ? `Only ${maxQty} left`
    : maxQty <= 10 ? 'Low stock'
    : 'In stock'

  const stockColor =
    !inStock     ? 'text-red-500'
    : maxQty <= 3  ? 'text-orange-500'
    : maxQty <= 10 ? 'text-amber-600'
    : 'text-green-600'

  // Cart — always use the selected variant's real _id
  const handleAdd = useCallback((qtyToAdd = qty) => {
    if (!selectedBranch || !inStock) return
    const flatProduct = {
      _id:          selectedVariant._id,
      productName:  group.productName,
      brand:        group.brand,
      model:        group.model,
      variant:      selectedVariant.variant,
      category:     group.category,
      description:  '',
      sellingPrice: selectedVariant.sellingPrice,
      stock:        selectedVariant.stock,
      images:       selectedVariant.images,
      branches:     selectedVariant.branches,
    }
    const existing = items.find(
      i => i.productId === selectedVariant._id && i.branchId === selectedBranch.branchId
    )
    if (existing) {
      updateQty(selectedVariant._id, selectedBranch.branchId, existing.quantity + qtyToAdd)
    } else {
      for (let n = 0; n < qtyToAdd; n++) addItem(flatProduct, selectedBranch)
    }
    setAdded(true)
    setTimeout(() => setAdded(false), 2000)
  }, [selectedVariant, selectedBranch, qty, inStock, items, addItem, updateQty, group])

  const identity = [group.brand, group.model, selectedVariant.variant].filter(Boolean).join(' · ')

  function whatsappHref() {
    const digits = (whatsapp || '').replace(/\D/g, '')
    const text = `Hi ${shopName}, I'm interested in "${group.productName}"${identity ? ` (${identity})` : ''} — ${typeof window !== 'undefined' ? window.location.href : ''}`
    return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`
  }

  async function handleShare() {
    const url = typeof window !== 'undefined' ? window.location.href : ''
    try {
      if (navigator.share) await navigator.share({ title: group.productName, url })
      else {
        await navigator.clipboard.writeText(url)
        setCopied(true)
        setTimeout(() => setCopied(false), 1500)
      }
    } catch { /* dismissed */ }
  }

  const activeImageUrl = images.length > 0 ? resolveImage(images[activeImg]) : null
  const isBase64       = images[activeImg]?.startsWith('data:')

  function Thumb({ img, i }: { img: string; i: number }) {
    const url = resolveImage(img)
    const b64 = img.startsWith('data:')
    return (
      <button
        onClick={() => setActiveImg(i)}
        className={cn(
          'w-16 h-16 shrink-0 border bg-white overflow-hidden flex items-center justify-center transition-colors',
          i === activeImg ? 'border-black' : 'border-gray-200 hover:border-gray-400'
        )}
        aria-label={`Image ${i + 1}`}
      >
        {url && !b64
          ? <img src={url} alt="" className="w-full h-full object-contain p-1" /> // eslint-disable-line @next/next/no-img-element
          : <Package size={16} className="text-gray-200" />}
      </button>
    )
  }

  return (
    <>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 lg:gap-12">

        {/* Gallery */}
        <div className="flex gap-3">
          {images.length > 1 && (
            <div className="hidden lg:flex flex-col gap-2 overflow-y-auto scrollbar-hide max-h-[560px]">
              {images.map((img, i) => <Thumb key={i} img={img} i={i} />)}
            </div>
          )}
          <div className="flex-1 min-w-0 space-y-3">
            <div
              className="relative aspect-square bg-white border border-gray-200 overflow-hidden group cursor-zoom-in"
              onClick={() => images.length > 0 && setLightbox(true)}
            >
              {activeImageUrl && !isBase64
                ? <img src={activeImageUrl} alt={group.productName} className="w-full h-full object-contain p-6 group-hover:scale-[1.03] transition-transform duration-300" /> // eslint-disable-line @next/next/no-img-element
                : <div className="w-full h-full flex items-center justify-center"><Package size={64} className="text-gray-200" /></div>
              }
              {images.length > 0 && !isBase64 && (
                <span className="absolute bottom-3 right-3 text-[10px] font-bold uppercase tracking-widest bg-black/70 text-white px-2 py-1 opacity-0 group-hover:opacity-100 transition-opacity">View</span>
              )}
              {images.length > 1 && (
                <span className="lg:hidden absolute top-3 right-3 text-[10px] font-bold bg-black/70 text-white px-2 py-0.5">{activeImg + 1} / {images.length}</span>
              )}
              {images.length > 1 && (
                <>
                  <button onClick={e => { e.stopPropagation(); prevImg() }} className="absolute left-2 top-1/2 -translate-y-1/2 w-8 h-8 bg-white border border-gray-200 shadow flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity hover:bg-black hover:text-white hover:border-black" aria-label="Previous image"><ChevronLeft size={16} /></button>
                  <button onClick={e => { e.stopPropagation(); nextImg() }} className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 bg-white border border-gray-200 shadow flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity hover:bg-black hover:text-white hover:border-black" aria-label="Next image"><ChevronRight size={16} /></button>
                </>
              )}
            </div>
            {images.length > 1 && (
              <div className="lg:hidden flex gap-2 overflow-x-auto scrollbar-hide">
                {images.map((img, i) => <Thumb key={i} img={img} i={i} />)}
              </div>
            )}
          </div>
        </div>

        {/* Purchase panel */}
        <div className="flex flex-col gap-5">
          <div>
            {identity && <p className="text-sm text-gray-400 mb-1">{identity}</p>}
            <h1 className="text-2xl font-black text-gray-900 leading-tight">{group.productName}</h1>
            <p className="text-2xl font-black text-black mt-2">{formatPrice(selectedVariant.sellingPrice)}</p>
            <p className={cn('text-sm font-semibold mt-1', stockColor)}>
              {stockLabel}
              {hasMultipleBranches && totalInStock > 0 && (
                <span className="text-gray-400 font-normal"> · across {branches.filter(b => b.stock > 0).length} branches</span>
              )}
            </p>
          </div>

          {group.variants.length > 1 && (
            <VariantPicker
              variants={group.variants}
              selectedVariantId={selectedVariant._id}
              onSelect={v => setSelectedVariant(v)}
            />
          )}

          {hasMultipleBranches ? (
            <div className="border border-gray-200 bg-white">
              <p className="px-4 py-2.5 text-xs font-black uppercase tracking-widest text-gray-500 border-b border-gray-100">Pick a branch</p>
              <div className="divide-y divide-gray-100">
                {branches.map(b => {
                  const out = b.stock === 0
                  const active = selectedBranchId === b.branchId
                  return (
                    <button key={b.branchId} onClick={() => !out && setSelectedBranchId(b.branchId)} disabled={out}
                      className={cn('w-full flex items-center justify-between px-4 py-3 text-left transition-colors',
                        out ? 'opacity-50 cursor-not-allowed' : active ? 'bg-black text-white' : 'hover:bg-gray-50')}>
                      <span className="text-sm font-semibold">{b.branchName}</span>
                      <span className={cn('text-xs font-semibold',
                        out ? 'text-red-400' : b.stock <= 3 ? 'text-orange-500' : b.stock <= 10 ? 'text-amber-600' : active ? 'text-white' : 'text-green-600')}>
                        {out ? 'Out of stock' : `${b.stock} in stock`}
                      </span>
                    </button>
                  )
                })}
              </div>
              <p className="px-4 py-2 text-[10px] text-gray-400 italic border-t border-gray-100">Prices may vary per branch</p>
            </div>
          ) : !inStock && (
            <p className="text-xs text-red-500 bg-red-50 border border-red-100 px-3 py-2">Currently out of stock — check back soon or message us.</p>
          )}

          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-4">
              <p className="text-xs font-bold tracking-widest uppercase text-gray-500">Qty</p>
              <div className="flex items-center border border-gray-200">
                <button onClick={() => setQty(q => Math.max(1, q - 1))} disabled={qty <= 1} className="w-9 h-9 flex items-center justify-center text-gray-500 hover:bg-gray-100 disabled:opacity-30 transition-colors"><Minus size={13} /></button>
                <span className="w-10 text-center text-sm font-bold text-gray-900">{qty}</span>
                <button onClick={() => setQty(q => Math.min(maxQty, q + 1))} disabled={qty >= maxQty} className="w-9 h-9 flex items-center justify-center text-gray-500 hover:bg-gray-100 disabled:opacity-30 transition-colors"><Plus size={13} /></button>
              </div>
            </div>
            <button onClick={() => handleAdd()} disabled={!inStock || added}
              className={cn('w-full flex items-center justify-center gap-2 py-4 text-sm font-bold uppercase tracking-widest transition-colors',
                added ? 'bg-green-600 text-white' : !inStock ? 'bg-gray-100 text-gray-400 cursor-not-allowed' : 'bg-black hover:bg-gray-900 text-white')}>
              {added ? <><Check size={16} /> Added to Cart</> : <><ShoppingCart size={16} /> Add to Cart</>}
            </button>
            <div className="flex flex-col min-[380px]:flex-row gap-2">
              <button onClick={handleShare} className="flex-1 flex items-center justify-center gap-1.5 py-2.5 border border-gray-300 text-xs font-bold uppercase tracking-widest text-gray-600 hover:border-black hover:text-black transition-colors">
                {copied ? <><Check size={13} className="text-green-600" /> Copied</> : <><Share2 size={13} /> Share</>}
              </button>
              {whatsapp && (
                <a href={whatsappHref()} target="_blank" rel="noopener noreferrer" className="flex-1 flex items-center justify-center gap-1.5 py-2.5 bg-[#25D366] hover:opacity-90 text-white text-xs font-bold uppercase tracking-widest transition-opacity">
                  <MessageCircle size={13} /> Ask about this
                </a>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Lightbox */}
      {lightbox && activeImageUrl && !isBase64 && (
        <div className="fixed inset-0 z-[300] bg-black/95 flex items-center justify-center p-4" onClick={() => setLightbox(false)}>
          <img src={activeImageUrl} alt={group.productName} className="max-w-full max-h-full object-contain" onClick={e => e.stopPropagation()} /> {/* eslint-disable-line @next/next/no-img-element */}
          {images.length > 1 && (
            <>
              <button onClick={e => { e.stopPropagation(); prevImg() }} className="absolute left-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/10 hover:bg-white/30 flex items-center justify-center text-white" aria-label="Previous image"><ChevronLeft size={20} /></button>
              <button onClick={e => { e.stopPropagation(); nextImg() }} className="absolute right-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/10 hover:bg-white/30 flex items-center justify-center text-white" aria-label="Next image"><ChevronRight size={20} /></button>
            </>
          )}
          <button onClick={() => setLightbox(false)} className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/10 hover:bg-white/30 flex items-center justify-center text-white" aria-label="Close"><X size={20} /></button>
          {images.length > 1 && <span className="absolute bottom-5 text-xs text-white/70 font-bold tracking-widest">{activeImg + 1} / {images.length}</span>}
        </div>
      )}

      {/* Sticky mobile add bar */}
      <div className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white border-t border-gray-200 px-4 py-3 flex items-center gap-3">
        <div className="flex-1 min-w-0">
          <p className="text-[10px] uppercase tracking-widest text-gray-400 truncate">{identity || group.productName}</p>
          <p className="text-sm font-black text-black truncate">{formatPrice(selectedVariant.sellingPrice)}</p>
        </div>
        {whatsapp && (
          <a href={whatsappHref()} target="_blank" rel="noopener noreferrer" className="w-10 h-10 shrink-0 rounded-full flex items-center justify-center text-white" style={{ backgroundColor: '#25D366' }} aria-label="Ask on WhatsApp"><MessageCircle size={18} /></a>
        )}
        <button onClick={() => handleAdd(1)} disabled={!inStock || added}
          className={cn('shrink-0 px-5 py-3 text-xs font-bold uppercase tracking-widest transition-colors',
            added ? 'bg-green-600 text-white' : !inStock ? 'bg-gray-100 text-gray-400' : 'bg-black text-white')}>
          {added ? <Check size={14} /> : <ShoppingCart size={14} />}
        </button>
      </div>
    </>
  )
}
