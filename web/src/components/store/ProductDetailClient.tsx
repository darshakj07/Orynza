'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import {
  Heart,
  ShoppingBag,
  ShieldCheck,
  Award,
  Truck,
  RotateCcw,
  ZoomIn,
  Star,
  CheckCircle2,
  ChevronLeft
} from 'lucide-react';
import { apiFetch, formatINR, formatDate, getAssetUrl, PLACEHOLDER_JEWEL } from '@/lib/api';
import { useAuth } from '@/components/providers/AppProviders';
import { JewelleryCard } from '@/components/store/JewelleryCard';
import type { Product } from '@/types';

export function ProductDetailClient({
  productId,
  initialProduct,
  initialRelated
}: {
  productId: string;
  initialProduct: Product | null;
  initialRelated: Product[];
}) {
  const router = useRouter();
  const { user, toggleWishlist, addToCart, notify } = useAuth();
  const [activeImg, setActiveImg] = useState(0);
  const [zoomed, setZoomed] = useState(false);
  const [zoomOrigin, setZoomOrigin] = useState('50% 50%');
  const [qty, setQty] = useState(1);
  const [adding, setAdding] = useState(false);
  const [buyingNow, setBuyingNow] = useState(false);
  const [ratingVal, setRatingVal] = useState(5);
  const [reviewText, setReviewText] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['product-detail', productId],
    queryFn: () =>
      apiFetch<{
        success: boolean;
        product: Product;
        canRate: boolean;
        relatedProducts: Product[];
      }>(`/products/${productId}`),
    initialData: initialProduct
      ? { success: true, product: initialProduct, canRate: false, relatedProducts: initialRelated }
      : undefined
  });

  const product = data?.product;
  const related = data?.relatedProducts || initialRelated || [];
  const canRate = Boolean(data?.canRate);

  if (isLoading && !product) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-16 grid grid-cols-1 lg:grid-cols-2 gap-12">
        <div className="aspect-square orynza-skeleton" />
        <div className="space-y-4">
          <div className="h-4 w-32 orynza-skeleton" />
          <div className="h-10 w-3/4 orynza-skeleton" />
          <div className="h-8 w-40 orynza-skeleton" />
          <div className="h-32 w-full orynza-skeleton" />
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-24 text-center">
        <h1 className="font-serif text-3xl mb-3">Jewellery Piece Unavailable</h1>
        <Link href="/jewellery" className="text-xs uppercase tracking-[0.2em] text-[#C6A15B] underline">
          Return to Collection
        </Link>
      </div>
    );
  }

  const images = product.images?.length ? product.images : [PLACEHOLDER_JEWEL];
  const isWishlisted = Boolean(user?.wishlist?.includes(product._id));
  const specs = product.specifications || {};

  // Build category-relevant specifications dynamically (no irrelevant blank rows!)
  const specRows: Array<{ label: string; value: string }> = [
    { label: 'Precious Metal', value: product.metalType },
    ...(product.purity && product.purity !== 'N/A' ? [{ label: 'Purity / Fineness', value: product.purity }] : []),
    ...(product.metalWeightGrams ? [{ label: 'Gross Metal Weight', value: `${product.metalWeightGrams} grams` }] : []),
    ...(specs.diamondWeightCarat ? [{ label: 'Diamond Weight', value: `${specs.diamondWeightCarat} Carat` }] : []),
    ...(specs.diamondClarity ? [{ label: 'Diamond Clarity', value: specs.diamondClarity }] : []),
    ...(specs.diamondColor ? [{ label: 'Diamond Colour', value: specs.diamondColor }] : []),
    ...(specs.diamondCut ? [{ label: 'Diamond Cut', value: specs.diamondCut }] : []),
    ...(specs.gemstoneType ? [{ label: 'Gemstone', value: specs.gemstoneType }] : []),
    ...(specs.gemstoneWeightCarat ? [{ label: 'Gemstone Weight', value: `${specs.gemstoneWeightCarat} Carat` }] : []),
    ...(specs.ringSize ? [{ label: 'Ring Size', value: specs.ringSize }] : []),
    ...(specs.chainLength ? [{ label: 'Chain / Necklace Length', value: specs.chainLength }] : []),
    ...(specs.bangleSize ? [{ label: 'Bangle Size', value: specs.bangleSize }] : []),
    ...(specs.hallmarkNumber ? [{ label: 'BIS HUID / Hallmark', value: specs.hallmarkNumber }] : []),
    ...(specs.certificateAuthority && specs.certificateAuthority !== 'None'
      ? [
          {
            label: 'Certification',
            value: specs.certificateNumber
              ? `${specs.certificateAuthority} (#${specs.certificateNumber})`
              : specs.certificateAuthority
          }
        ]
      : []),
    ...(specs.makingCharges ? [{ label: 'Making Charges', value: formatINR(specs.makingCharges) }] : []),
    ...(specs.occasion ? [{ label: 'Recommended Occasion', value: specs.occasion }] : []),
    ...(product.sku ? [{ label: 'Vault SKU', value: product.sku }] : [])
  ];

  const handleAddToBag = async () => {
    setAdding(true);
    try {
      await addToCart(product, qty);
    } finally {
      setAdding(false);
    }
  };

  const handleBuyNow = async () => {
    setBuyingNow(true);
    try {
      const ok = await addToCart(product, qty);
      if (ok) {
        router.push(user ? '/checkout' : '/login?next=/checkout');
      }
    } finally {
      setBuyingNow(false);
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingReview(true);
    try {
      const res = await apiFetch<{ success: boolean; message: string }>(`/products/${product._id}/rate`, {
        method: 'POST',
        body: JSON.stringify({ rating: ratingVal, review: reviewText })
      });
      if (res.success) {
        notify(res.message, 'success');
        setReviewText('');
        refetch();
      }
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : 'Failed to post review', 'error');
    } finally {
      setSubmittingReview(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 lg:py-14">
      <Link
        href="/jewellery"
        className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.18em] sm:tracking-[0.2em] oz-muted hover:text-[#C6A15B] mb-5 sm:mb-8 transition-colors"
      >
        <ChevronLeft className="w-3.5 h-3.5" /> Back to Jewellery Vault
      </Link>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-14">
        {/* Left: Luxury Gallery with Optical Zoom */}
        <div className="lg:col-span-6 space-y-3 sm:space-y-4">
          <div
            onClick={() => setZoomed(z => !z)}
            onMouseMove={e => {
              const rect = e.currentTarget.getBoundingClientRect();
              const x = ((e.clientX - rect.left) / rect.width) * 100;
              const y = ((e.clientY - rect.top) / rect.height) * 100;
              setZoomOrigin(`${x.toFixed(1)}% ${y.toFixed(1)}%`);
            }}
            onMouseLeave={() => setZoomed(false)}
            className="relative aspect-square oz-card-alt border oz-border overflow-hidden cursor-zoom-in select-none"
          >
            <img
              src={getAssetUrl(images[activeImg])}
              alt={product.name}
              onError={e => {
                e.currentTarget.src = PLACEHOLDER_JEWEL;
              }}
              style={{
                transformOrigin: zoomOrigin,
                transform: zoomed ? 'scale(1.85)' : 'scale(1)'
              }}
              className="w-full h-full object-cover transition-transform duration-300 ease-out"
            />
            <span className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 bg-[#111111]/85 text-[#E8D8B5] text-[10px] uppercase tracking-[0.16em]">
              <ZoomIn className="w-3.5 h-3.5 text-[#D4AF76]" />
              {zoomed ? 'Tap to Reset' : 'Tap to Zoom'}
            </span>
          </div>

          {images.length > 1 && (
            <div className="flex gap-2.5 sm:gap-3 overflow-x-auto pb-1 no-scrollbar">
              {images.map((img, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setActiveImg(idx)}
                  className={`w-16 h-16 sm:w-20 sm:h-20 shrink-0 border overflow-hidden transition-all ${
                    idx === activeImg
                      ? 'border-[#C6A15B] ring-1 ring-[#C6A15B]'
                      : 'oz-border opacity-70 hover:opacity-100'
                  }`}
                >
                  <img
                    src={getAssetUrl(img)}
                    alt=""
                    className="w-full h-full object-cover"
                    onError={e => {
                      e.currentTarget.src = PLACEHOLDER_JEWEL;
                    }}
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right: Jewellery Details & Specifications */}
        <div className="lg:col-span-6 flex flex-col min-w-0">
          <div className="flex flex-wrap items-center gap-2 sm:gap-3 mb-2.5 sm:mb-3">
            {product.seller && (
              <Link
                href={`/jewellery?seller=${product.seller.slug}`}
                className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.18em] sm:tracking-[0.22em] text-[#C6A15B] font-semibold hover:opacity-80"
              >
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                {product.seller.businessName}
              </Link>
            )}
            {product.category && (
              <span className="text-[11px] uppercase tracking-[0.18em] oz-muted">
                · {product.category.name}
              </span>
            )}
          </div>

          <h1 className="font-serif text-3xl sm:text-4xl lg:text-[2.6rem] leading-tight oz-text font-normal mb-3 sm:mb-4">
            {product.name}
          </h1>

          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 mb-5 sm:mb-6">
            <div className="flex flex-wrap items-baseline gap-2.5 sm:gap-3">
              <span className="text-2xl sm:text-3xl font-semibold oz-text">
                {formatINR(product.price)}
              </span>
              {product.compareAtPrice && product.compareAtPrice > product.price ? (
                <span className="text-sm oz-muted line-through">
                  {formatINR(product.compareAtPrice)}
                </span>
              ) : null}
            </div>
            <span className="text-[10.5px] uppercase tracking-[0.16em] oz-muted">
              Inclusive of GST
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-3 pb-5 sm:pb-6 mb-5 sm:mb-6 border-b oz-border">
            <span
              className={`px-3 py-1 text-[10.5px] uppercase tracking-[0.16em] font-semibold ${
                product.stock > 0
                  ? 'bg-[#111111] dark:bg-[#C6A15B] text-[#D4AF76] dark:text-[#111111]'
                  : 'bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300'
              }`}
            >
              {product.stock > 0 ? `In Vault (${product.stock} Available)` : 'Currently Acquired'}
            </span>
            {(product.avgRating || 0) > 0 && (
              <span className="inline-flex items-center gap-1 text-xs oz-text">
                <Star className="w-3.5 h-3.5 fill-[#C6A15B] text-[#C6A15B]" />
                <strong>{product.avgRating}</strong> ({product.ratingCount} reviews)
              </span>
            )}
          </div>

          <p className="text-sm oz-muted leading-relaxed mb-6 sm:mb-8">{product.description}</p>

          {/* Actions */}
          {product.stock > 0 && !product.isOwner ? (
            <div className="space-y-3.5 sm:space-y-4 mb-7 sm:mb-8">
              <div className="flex items-center gap-4">
                <span className="text-[11px] uppercase tracking-[0.2em] oz-muted font-semibold">
                  Quantity
                </span>
                <div className="inline-flex items-center border border-[#C6A15B]/50 oz-card">
                  <button
                    type="button"
                    onClick={() => setQty(q => Math.max(1, q - 1))}
                    className="px-3.5 py-2 text-sm oz-text hover:bg-[#C6A15B]/15"
                  >
                    −
                  </button>
                  <span className="px-4 py-2 text-xs font-semibold oz-text">{qty}</span>
                  <button
                    type="button"
                    onClick={() => setQty(q => Math.min(product.stock, q + 1))}
                    className="px-3.5 py-2 text-sm oz-text hover:bg-[#C6A15B]/15"
                  >
                    +
                  </button>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5 sm:gap-3">
                <button
                  type="button"
                  disabled={adding || buyingNow}
                  onClick={handleAddToBag}
                  className="w-full sm:flex-1 py-3.5 sm:py-4 px-5 sm:px-6 bg-[#111111] dark:bg-[#C6A15B] hover:bg-[#C6A15B] dark:hover:bg-[#D4AF76] text-[#FAF7F0] dark:text-[#111111] hover:text-[#111111] text-xs font-semibold uppercase tracking-[0.18em] sm:tracking-[0.22em] flex items-center justify-center gap-2.5 transition-colors disabled:opacity-50"
                >
                  <ShoppingBag className="w-4 h-4 shrink-0" />
                  {adding ? 'Adding to Bag...' : `Add to Bag · ${formatINR(product.price * qty)}`}
                </button>
                <div className="grid grid-cols-2 sm:flex gap-2.5 sm:gap-3">
                  <button
                    type="button"
                    disabled={adding || buyingNow}
                    onClick={handleBuyNow}
                    className="py-3.5 sm:py-4 px-4 sm:px-6 border border-[#111111] dark:border-[#C6A15B] bg-[#C6A15B]/15 hover:bg-[#C6A15B] text-[#111111] dark:text-[#FAF7F0] dark:hover:text-[#111111] text-xs font-semibold uppercase tracking-[0.18em] flex items-center justify-center gap-2 transition-colors disabled:opacity-50 whitespace-nowrap"
                  >
                    {buyingNow ? 'Preparing...' : 'Buy Now'}
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleWishlist(product._id)}
                    aria-label={isWishlisted ? 'Remove from wishlist' : 'Save to wishlist'}
                    className="py-3.5 sm:py-4 px-4 sm:px-5 border border-[#C6A15B] oz-card hover:bg-[#C6A15B]/15 oz-text text-xs font-semibold uppercase tracking-[0.16em] flex items-center justify-center gap-2 transition-colors"
                  >
                    <Heart className={`w-4 h-4 shrink-0 ${isWishlisted ? 'fill-[#C6A15B] text-[#C6A15B]' : ''}`} />
                    <span className="sm:hidden">{isWishlisted ? 'Saved' : 'Wishlist'}</span>
                  </button>
                </div>
              </div>
            </div>
          ) : null}

          {/* Assurance Policies */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3 mb-7 sm:mb-8">
            <div className="p-3.5 oz-card border oz-border flex items-start gap-2.5">
              <Truck className="w-4 h-4 text-[#C6A15B] shrink-0 mt-0.5" />
              <div>
                <p className="text-[11px] font-semibold oz-text">Insured Delivery</p>
                <p className="text-[11px] oz-muted">Est. {product.shippingDays || 5} business days</p>
              </div>
            </div>
            <div className="p-3.5 oz-card border oz-border flex items-start gap-2.5">
              <RotateCcw className="w-4 h-4 text-[#C6A15B] shrink-0 mt-0.5" />
              <div>
                <p className="text-[11px] font-semibold oz-text">Assured Returns</p>
                <p className="text-[11px] oz-muted">{product.returnPolicyDays ?? 15}-day return window</p>
              </div>
            </div>
            <div className="p-3.5 oz-card border oz-border flex items-start gap-2.5">
              <Award className="w-4 h-4 text-[#C6A15B] shrink-0 mt-0.5" />
              <div>
                <p className="text-[11px] font-semibold oz-text">Certified Origin</p>
                <p className="text-[11px] oz-muted">{specs.certificateAuthority || 'BIS Hallmarked'}</p>
              </div>
            </div>
          </div>

          {/* Category-Specific Jewellery Specifications */}
          <div className="oz-card border oz-border p-4 sm:p-6">
            <h2 className="text-xs uppercase tracking-[0.2em] sm:tracking-[0.24em] text-[#C6A15B] font-sans font-semibold mb-4 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 shrink-0" /> Jewellery Specifications &amp; Provenance
            </h2>
            <dl className="divide-y divide-[var(--oz-border)] text-xs">
              {specRows.map(row => (
                <div key={row.label} className="py-2.5 flex items-start justify-between gap-3 sm:gap-4">
                  <dt className="oz-muted shrink-0">{row.label}</dt>
                  <dd className="font-medium oz-text text-right break-words min-w-0">{row.value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </div>

      {/* Verified Patron Reviews */}
      <section className="mt-12 sm:mt-16 pt-10 sm:pt-12 border-t oz-border">
        <h2 className="font-serif text-2xl sm:text-3xl oz-text mb-6">
          Patron Reviews ({product.ratingCount || 0})
        </h2>

        {canRate && (
          <form onSubmit={handleSubmitReview} className="oz-card border oz-border p-5 sm:p-6 mb-8 max-w-2xl">
            <p className="text-xs uppercase tracking-[0.2em] text-[#C6A15B] font-semibold mb-3">
              Share Your Verified Review
            </p>
            <div className="flex items-center gap-1.5 mb-4">
              {[1, 2, 3, 4, 5].map(n => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setRatingVal(n)}
                  aria-label={`Rate ${n} stars`}
                >
                  <Star
                    className={`w-5 h-5 ${
                      n <= ratingVal ? 'fill-[#C6A15B] text-[#C6A15B]' : 'text-[#E8D8B5] dark:text-white/20'
                    }`}
                  />
                </button>
              ))}
            </div>
            <textarea
              rows={3}
              value={reviewText}
              onChange={e => setReviewText(e.target.value)}
              placeholder="Describe craftsmanship, finish, and packaging..."
              className="w-full p-3 oz-input border text-sm sm:text-xs mb-4"
            />
            <button
              type="submit"
              disabled={submittingReview}
              className="px-6 py-2.5 bg-[#111111] dark:bg-[#C6A15B] text-[#D4AF76] dark:text-[#111111] text-xs uppercase tracking-[0.2em] font-semibold"
            >
              {submittingReview ? 'Submitting...' : 'Submit Review'}
            </button>
          </form>
        )}

        {product.ratings && product.ratings.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
            {product.ratings.map((r, i) => (
              <div key={i} className="oz-card border oz-border p-4 sm:p-5">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="text-xs font-semibold oz-text">
                    {typeof r.userId === 'object' ? r.userId?.name : 'Verified Patron'}
                  </span>
                  <span className="text-[11px] oz-muted shrink-0">{formatDate(r.createdAt)}</span>
                </div>
                <div className="flex items-center gap-0.5 mb-2">
                  {[1, 2, 3, 4, 5].map(s => (
                    <Star
                      key={s}
                      className={`w-3.5 h-3.5 ${
                        s <= r.rating ? 'fill-[#C6A15B] text-[#C6A15B]' : 'text-[#E8D8B5] dark:text-white/20'
                      }`}
                    />
                  ))}
                </div>
                {r.review && <p className="text-xs oz-muted leading-relaxed">{r.review}</p>}
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs oz-muted">No patron reviews have been submitted yet.</p>
        )}
      </section>

      {/* Related Creations */}
      {related.length > 0 && (
        <section className="mt-12 sm:mt-16 pt-10 sm:pt-12 border-t oz-border">
          <h2 className="font-serif text-2xl sm:text-3xl oz-text mb-6 sm:mb-8">Related Creations</h2>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-6">
            {related.map(item => (
              <JewelleryCard key={item._id} product={item} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
