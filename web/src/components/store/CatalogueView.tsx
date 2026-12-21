'use client';

import { useState, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { SlidersHorizontal, Search, X, ChevronLeft, ChevronRight } from 'lucide-react';
import { apiFetch, JEWELLERY_METALS, JEWELLERY_PURITIES } from '@/lib/api';
import { JewelleryCard } from '@/components/store/JewelleryCard';
import { ProductCardSkeleton } from '@/components/ui/LuxuryMotion';
import type { Product, Category, SellerSummary } from '@/types';

interface CatalogueViewProps {
  initialCategorySlug?: string;
  heading?: string;
  subheading?: string;
}

export function CatalogueView({
  initialCategorySlug = '',
  heading = 'Fine Jewellery Collection',
  subheading = 'Every creation is individually moderated, hallmarked, and certified.'
}: CatalogueViewProps) {
  const searchParams = useSearchParams();
  const [q, setQ] = useState(searchParams.get('q') || '');
  const [cat, setCat] = useState(initialCategorySlug || searchParams.get('cat') || '');
  const [metalType, setMetalType] = useState(searchParams.get('metalType') || '');
  const [purity, setPurity] = useState(searchParams.get('purity') || '');
  const [seller, setSeller] = useState(searchParams.get('seller') || '');
  const [min, setMin] = useState(searchParams.get('min') || '');
  const [max, setMax] = useState(searchParams.get('max') || '');
  const [sort, setSort] = useState(searchParams.get('sort') || 'newest');
  const [page, setPage] = useState(1);
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);

  useEffect(() => {
    if (initialCategorySlug) setCat(initialCategorySlug);
  }, [initialCategorySlug]);

  const queryString = new URLSearchParams(
    Object.entries({
      q,
      cat,
      metalType,
      purity,
      seller,
      min,
      max,
      sort,
      page: String(page),
      limit: '12'
    }).filter(([, v]) => v !== '')
  ).toString();

  const { data, isLoading } = useQuery({
    queryKey: ['catalogue', queryString],
    queryFn: () =>
      apiFetch<{
        success: boolean;
        products: Product[];
        categories: Category[];
        sellers: SellerSummary[];
        pagination: { page: number; pages: number; total: number };
      }>(`/products/marketplace?${queryString}`)
  });

  const products = data?.products || [];
  const categories = data?.categories || [];
  const sellers = data?.sellers || [];
  const pagination = data?.pagination || { page: 1, pages: 1, total: 0 };

  const activeCategoryObj = categories.find(
    c => c.slug === cat || c._id === cat
  );

  const clearAll = () => {
    setQ('');
    if (!initialCategorySlug) setCat('');
    setMetalType('');
    setPurity('');
    setSeller('');
    setMin('');
    setMax('');
    setSort('newest');
    setPage(1);
  };

  const hasFilters = Boolean(
    q || (!initialCategorySlug && cat) || metalType || purity || seller || min || max
  );

  const FilterControls = (
    <div className="space-y-6">
      <div className="flex items-center justify-between pb-3 border-b oz-border">
        <span className="text-[11px] uppercase tracking-[0.24em] font-semibold oz-text">
          Filter Vault
        </span>
        {hasFilters && (
          <button
            type="button"
            onClick={clearAll}
            className="text-[11px] uppercase tracking-[0.16em] text-[#C6A15B] hover:opacity-80 font-semibold"
          >
            Reset
          </button>
        )}
      </div>

      {/* Category */}
      {!initialCategorySlug && (
        <div>
          <label className="block text-[10.5px] uppercase tracking-[0.2em] oz-muted font-semibold mb-2">
            Category
          </label>
          <select
            value={cat}
            onChange={e => {
              setCat(e.target.value);
              setPage(1);
            }}
            className="w-full px-3 py-2.5 oz-input border text-xs"
          >
            <option value="">All Jewellery Categories</option>
            {categories.map(c => (
              <option key={c._id} value={c.slug}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Metal Type */}
      <div>
        <label className="block text-[10.5px] uppercase tracking-[0.2em] oz-muted font-semibold mb-2">
          Precious Metal
        </label>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => {
              setMetalType('');
              setPage(1);
            }}
            className={`px-2.5 py-1 text-[11px] border transition-colors ${
              metalType === ''
                ? 'bg-[#111111] dark:bg-[#C6A15B] text-[#D4AF76] dark:text-[#111111] border-[#111111] dark:border-[#C6A15B] font-semibold'
                : 'oz-card oz-text oz-border hover:border-[#C6A15B]'
            }`}
          >
            All
          </button>
          {JEWELLERY_METALS.map(m => (
            <button
              key={m}
              type="button"
              onClick={() => {
                setMetalType(m === metalType ? '' : m);
                setPage(1);
              }}
              className={`px-2.5 py-1 text-[11px] border transition-colors ${
                metalType === m
                  ? 'bg-[#111111] dark:bg-[#C6A15B] text-[#D4AF76] dark:text-[#111111] border-[#111111] dark:border-[#C6A15B] font-semibold'
                  : 'oz-card oz-text oz-border hover:border-[#C6A15B]'
              }`}
            >
              {m}
            </button>
          ))}
        </div>
      </div>

      {/* Purity */}
      <div>
        <label className="block text-[10.5px] uppercase tracking-[0.2em] oz-muted font-semibold mb-2">
          Purity &amp; Fineness
        </label>
        <select
          value={purity}
          onChange={e => {
            setPurity(e.target.value);
            setPage(1);
          }}
          className="w-full px-3 py-2.5 oz-input border text-xs"
        >
          <option value="">All Purities</option>
          {JEWELLERY_PURITIES.filter(p => p !== 'N/A').map(p => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
      </div>

      {/* Jewellery House / Seller */}
      <div>
        <label className="block text-[10.5px] uppercase tracking-[0.2em] oz-muted font-semibold mb-2">
          Jewellery House
        </label>
        <select
          value={seller}
          onChange={e => {
            setSeller(e.target.value);
            setPage(1);
          }}
          className="w-full px-3 py-2.5 oz-input border text-xs"
        >
          <option value="">All Verified Houses</option>
          {sellers.map(s => (
            <option key={s._id} value={s.slug}>
              {s.businessName}
            </option>
          ))}
        </select>
      </div>

      {/* Price Range */}
      <div>
        <label className="block text-[10.5px] uppercase tracking-[0.2em] oz-muted font-semibold mb-2">
          Price Range (₹)
        </label>
        <div className="grid grid-cols-2 gap-2">
          <input
            type="number"
            min="0"
            value={min}
            onChange={e => {
              setMin(e.target.value);
              setPage(1);
            }}
            placeholder="Min ₹"
            className="w-full px-3 py-2 oz-input border text-xs"
          />
          <input
            type="number"
            min="0"
            value={max}
            onChange={e => {
              setMax(e.target.value);
              setPage(1);
            }}
            placeholder="Max ₹"
            className="w-full px-3 py-2 oz-input border text-xs"
          />
        </div>
      </div>
    </div>
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 lg:py-16">
      {/* Header */}
      <div className="border-b oz-border pb-6 sm:pb-8 mb-6 sm:mb-10 flex flex-col lg:flex-row lg:items-end justify-between gap-5 sm:gap-6">
        <div>
          <p className="text-[10.5px] sm:text-[11px] uppercase tracking-[0.26em] sm:tracking-[0.3em] text-[#C6A15B] font-semibold mb-1.5 sm:mb-2">
            Orynza Curated Vault
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl lg:text-5xl oz-text font-normal">
            {activeCategoryObj ? activeCategoryObj.name : heading}
          </h1>
          <p className="text-xs sm:text-sm oz-muted mt-2 max-w-xl">
            {activeCategoryObj?.description || subheading}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 sm:gap-3 w-full lg:w-auto">
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-[#C6A15B] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={q}
              onChange={e => {
                setQ(e.target.value);
                setPage(1);
              }}
              placeholder="Search piece, stone, purity..."
              className="w-full pl-9 pr-3 py-2.5 oz-input border text-base sm:text-xs"
            />
          </div>

          <div className="grid grid-cols-2 sm:flex items-center gap-2.5 sm:gap-3">
            <select
              value={sort}
              onChange={e => {
                setSort(e.target.value);
                setPage(1);
              }}
              aria-label="Sort jewellery"
              className="w-full sm:w-auto px-3 sm:px-3.5 py-2.5 oz-input border text-xs"
            >
              <option value="newest">New Arrivals</option>
              <option value="bestsellers">Bestsellers</option>
              <option value="popularity">Most Popular</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="rating">Highest Rated</option>
            </select>

            <button
              type="button"
              onClick={() => setMobileFilterOpen(true)}
              className="lg:hidden inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#111111] dark:bg-[#C6A15B] text-[#D4AF76] dark:text-[#111111] text-xs uppercase tracking-[0.16em] font-semibold"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" /> Filters
            </button>
          </div>
        </div>
      </div>

      {/* Grid Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:block lg:col-span-3">
          <div className="sticky top-28 oz-card border oz-border p-6">
            {FilterControls}
          </div>
        </aside>

        {/* Product List */}
        <div className="lg:col-span-9">
          <div className="flex items-center justify-between mb-4 sm:mb-5 text-xs oz-muted">
            <span>
              Showing <strong className="oz-text">{products.length}</strong> of{' '}
              <strong className="oz-text">{pagination.total}</strong> certified creations
            </span>
          </div>

          {isLoading ? (
            <ProductCardSkeleton count={6} />
          ) : products.length > 0 ? (
            <>
              <div className="grid grid-cols-2 xl:grid-cols-3 gap-3 sm:gap-6">
                {products.map(p => (
                  <JewelleryCard key={p._id} product={p} />
                ))}
              </div>

              {pagination.pages > 1 && (
                <div className="mt-10 sm:mt-12 flex items-center justify-center gap-2 sm:gap-3">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => setPage(p => Math.max(1, p - 1))}
                    className="inline-flex items-center gap-1 px-3.5 sm:px-4 py-2 border oz-border oz-card oz-text text-xs uppercase tracking-widest disabled:opacity-40"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" /> Prev
                  </button>
                  <span className="text-xs oz-muted px-2 sm:px-3">
                    Page {pagination.page} of {pagination.pages}
                  </span>
                  <button
                    type="button"
                    disabled={page >= pagination.pages}
                    onClick={() => setPage(p => p + 1)}
                    className="inline-flex items-center gap-1 px-3.5 sm:px-4 py-2 border oz-border oz-card oz-text text-xs uppercase tracking-widest disabled:opacity-40"
                  >
                    Next <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </>
          ) : (
            <div className="oz-card border oz-border p-8 sm:p-14 text-center">
              <p className="font-serif text-2xl oz-text mb-2">No Pieces Match Your Selection</p>
              <p className="text-xs oz-muted mb-6">
                Refine your metal, purity, or price filters to discover more creations.
              </p>
              {hasFilters && (
                <button
                  type="button"
                  onClick={clearAll}
                  className="px-6 py-3 bg-[#111111] dark:bg-[#C6A15B] text-[#D4AF76] dark:text-[#111111] text-xs uppercase tracking-[0.2em] font-semibold"
                >
                  Clear All Filters
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Mobile Filter Drawer */}
      {mobileFilterOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-black/60" onClick={() => setMobileFilterOpen(false)} />
          <div className="absolute right-0 inset-y-0 w-80 max-w-[88vw] oz-page shadow-2xl border-l oz-border flex flex-col">
            <div className="flex items-center justify-between px-5 py-4 border-b oz-border shrink-0">
              <span className="font-serif text-xl oz-text">Refine Vault</span>
              <button type="button" onClick={() => setMobileFilterOpen(false)} aria-label="Close filters" className="p-1 oz-text">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-5">{FilterControls}</div>
            <div className="p-4 border-t oz-border oz-card shrink-0">
              <button
                type="button"
                onClick={() => setMobileFilterOpen(false)}
                className="w-full py-3 bg-[#111111] dark:bg-[#C6A15B] text-[#D4AF76] dark:text-[#111111] text-xs uppercase tracking-[0.2em] font-semibold"
              >
                Show Results ({pagination.total})
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
