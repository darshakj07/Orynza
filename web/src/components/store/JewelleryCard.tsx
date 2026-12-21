'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { Heart, ShoppingBag, ShieldCheck, Star } from 'lucide-react';
import { useAuth } from '@/components/providers/AppProviders';
import { apiFetch, formatINR, getAssetUrl, PLACEHOLDER_JEWEL } from '@/lib/api';
import type { Product } from '@/types';

export function JewelleryCard({ product }: { product: Product }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user, toggleWishlist, addToCart } = useAuth();
  const [adding, setAdding] = useState(false);

  const isWishlisted = Boolean(user?.wishlist?.includes(product._id));
  const primaryImg = getAssetUrl(product.images?.[0]);
  const secondaryImg = product.images?.[1] ? getAssetUrl(product.images[1]) : null;
  const slugOrId = product.slug || product._id;
  const href = `/products/${slugOrId}`;

  const handlePrefetch = () => {
    router.prefetch(href);
    queryClient.prefetchQuery({
      queryKey: ['product-detail', slugOrId],
      queryFn: () =>
        apiFetch<{ success: boolean; product: Product; canRate: boolean; relatedProducts: Product[] }>(
          `/products/${slugOrId}`
        ),
      staleTime: 60_000
    });
  };

  const handleQuickAdd = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setAdding(true);
    try {
      await addToCart(product, 1);
    } finally {
      setAdding(false);
    }
  };

  return (
    <motion.article
      whileHover={{ y: -4 }}
      transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
      onMouseEnter={handlePrefetch}
      className="group relative oz-card border hover:border-[#C6A15B] transition-colors duration-300 flex flex-col h-full overflow-hidden"
    >
      <Link href={href} className="relative block aspect-[4/5] oz-card-alt overflow-hidden">
        <img
          src={primaryImg}
          alt={product.name}
          loading="lazy"
          decoding="async"
          onError={e => {
            e.currentTarget.src = PLACEHOLDER_JEWEL;
          }}
          className={`w-full h-full object-cover transition-all duration-700 ease-out group-hover:scale-105 ${
            secondaryImg ? 'group-hover:opacity-0' : ''
          }`}
        />
        {secondaryImg && (
          <img
            src={secondaryImg}
            alt=""
            loading="lazy"
            decoding="async"
            onError={e => {
              e.currentTarget.style.display = 'none';
            }}
            className="absolute inset-0 w-full h-full object-cover opacity-0 group-hover:opacity-100 group-hover:scale-105 transition-all duration-700 ease-out"
          />
        )}

        <div className="absolute top-2 left-2 sm:top-3 sm:left-3 flex flex-col gap-1 sm:gap-1.5 max-w-[calc(100%-3.25rem)]">
          {product.specifications?.certificateAuthority &&
            product.specifications.certificateAuthority !== 'None' && (
              <span className="inline-flex items-center gap-1 px-1.5 sm:px-2.5 py-0.5 sm:py-1 bg-[#111111]/85 text-[#E8D8B5] text-[8.5px] sm:text-[10px] uppercase tracking-[0.1em] sm:tracking-[0.16em] backdrop-blur-xs truncate">
                <ShieldCheck className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-[#D4AF76] shrink-0" />
                <span className="truncate">{product.specifications.certificateAuthority}</span>
              </span>
            )}
          {product.isBestseller && (
            <span className="inline-flex items-center w-fit px-1.5 sm:px-2.5 py-0.5 bg-[#C6A15B] text-[#111111] text-[8.5px] sm:text-[10px] font-semibold uppercase tracking-[0.12em] sm:tracking-[0.16em]">
              Bestseller
            </span>
          )}
        </div>

        <button
          type="button"
          aria-label="Save to wishlist"
          onClick={e => {
            e.preventDefault();
            e.stopPropagation();
            toggleWishlist(product._id);
          }}
          className="absolute top-2 right-2 sm:top-3 sm:right-3 w-8 h-8 sm:w-9 sm:h-9 oz-card hover:bg-[#111111] hover:text-[#D4AF76] flex items-center justify-center transition-colors duration-200 border"
        >
          <Heart className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${isWishlisted ? 'fill-[#C6A15B] text-[#C6A15B]' : ''}`} />
        </button>

        {!product.isOwner && product.stock > 0 && (
          <div className="hidden sm:block absolute inset-x-3 bottom-3 translate-y-3 opacity-0 group-hover:translate-y-0 group-hover:opacity-100 transition-all duration-300">
            <button
              type="button"
              disabled={adding}
              onClick={handleQuickAdd}
              className="w-full py-2.5 px-4 bg-[#111111]/95 hover:bg-[#C6A15B] hover:text-[#111111] text-[#FAF7F0] text-[11px] font-semibold uppercase tracking-[0.2em] flex items-center justify-center gap-2 transition-colors"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              {adding ? 'Adding...' : 'Add to Bag'}
            </button>
          </div>
        )}
      </Link>

      <div className="p-3 sm:p-5 flex flex-col flex-1">
        <div className="flex items-center justify-between gap-1.5 sm:gap-2 mb-1 sm:mb-1.5">
          <span className="text-[9px] sm:text-[10px] uppercase tracking-[0.14em] sm:tracking-[0.2em] text-[#C6A15B] font-semibold truncate">
            {product.seller?.businessName || 'Orynza Atelier'}
          </span>
          {(product.avgRating || 0) > 0 && (
            <span className="inline-flex items-center gap-0.5 sm:gap-1 text-[10px] sm:text-[11px] oz-muted shrink-0">
              <Star className="w-2.5 h-2.5 sm:w-3 sm:h-3 fill-[#C6A15B] text-[#C6A15B]" />
              {product.avgRating}
            </span>
          )}
        </div>

        <Link href={href} className="block mb-1.5 sm:mb-2">
          <h3 className="font-serif text-[0.95rem] sm:text-[1.15rem] leading-snug oz-text group-hover:text-[#C6A15B] transition-colors line-clamp-2">
            {product.name}
          </h3>
        </Link>

        <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 sm:gap-2 text-[10px] sm:text-[11px] oz-muted mb-3 sm:mb-4">
          <span>{product.metalType}</span>
          {product.purity && product.purity !== 'N/A' && (
            <>
              <span className="text-[#C6A15B]">·</span>
              <span>{product.purity}</span>
            </>
          )}
          {(product.metalWeightGrams || 0) > 0 && (
            <>
              <span className="text-[#C6A15B]">·</span>
              <span>{product.metalWeightGrams}g</span>
            </>
          )}
        </div>

        <div className="mt-auto pt-2.5 sm:pt-3 border-t oz-border flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1">
          <div className="flex flex-wrap items-baseline gap-1.5 sm:gap-2 min-w-0">
            <span className="text-sm sm:text-base font-semibold tracking-tight oz-text">
              {formatINR(product.price)}
            </span>
            {product.compareAtPrice && product.compareAtPrice > product.price ? (
              <span className="text-[10.5px] sm:text-xs oz-muted line-through">
                {formatINR(product.compareAtPrice)}
              </span>
            ) : null}
          </div>
          <span className="hidden sm:inline text-[10px] uppercase tracking-[0.16em] oz-muted truncate max-w-[100px]">
            {product.category?.name || 'Fine'}
          </span>
        </div>

        {/* Always-accessible touch-friendly Add to Bag on mobile */}
        {!product.isOwner && product.stock > 0 && (
          <button
            type="button"
            disabled={adding}
            onClick={handleQuickAdd}
            className="sm:hidden mt-2.5 w-full py-2 px-2 bg-[#111111] dark:bg-[#C6A15B] text-[#FAF7F0] dark:text-[#111111] text-[10px] font-semibold uppercase tracking-[0.14em] flex items-center justify-center gap-1.5 active:opacity-85 disabled:opacity-50"
          >
            <ShoppingBag className="w-3 h-3 shrink-0" />
            {adding ? 'Adding...' : 'Add to Bag'}
          </button>
        )}
      </div>
    </motion.article>
  );
}
