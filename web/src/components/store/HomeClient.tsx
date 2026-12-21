'use client';

import { useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  ShieldCheck,
  Award,
  Sparkles,
  Gem,
  MapPin,
  CheckCircle2,
  Quote
} from 'lucide-react';
import { apiFetch, getAssetUrl } from '@/lib/api';
import { useAuth } from '@/components/providers/AppProviders';
import { JewelleryCard } from '@/components/store/JewelleryCard';
import { FadeUp, ProductCardSkeleton } from '@/components/ui/LuxuryMotion';
import type { Product, Category, SellerSummary } from '@/types';

const SIGNATURE_COLLECTIONS = [
  {
    title: 'Gold Collection',
    subtitle: '22K & 24K BIS Hallmarked Sovereign Heirloom Craft',
    slug: 'gold-jewellery',
    image: '/images/jewellery/gold-collection.jpg',
    tag: '22K Sovereign'
  },
  {
    title: 'Diamond Collection',
    subtitle: 'GIA & IGI Certified Natural Solitaires & Fine Pavé',
    slug: 'diamond-jewellery',
    image: '/images/jewellery/diamond-collection.jpg',
    tag: 'GIA Certified'
  },
  {
    title: 'Bridal Collection',
    subtitle: 'Ceremonial Jadau, Polki & Royal Wedding Ensembles',
    slug: 'bridal-jewellery',
    image: '/images/jewellery/bridal-collection.jpg',
    tag: 'Royal Bridal'
  }
];

const TESTIMONIALS = [
  {
    quote:
      'My 1.50ct GIA solitaire arrived in tamper-evident insured vault packaging with every laboratory certificate intact. The craftsmanship rivals heritage houses in Paris.',
    author: 'Nandini Malhotra',
    city: 'New Delhi',
    piece: 'Lumiere GIA Solitaire Ring'
  },
  {
    quote:
      'We curated my entire bridal trousseau from Aurelia Atelier on Orynza. Knowing every gram of 22K gold carried verified HUID hallmarking gave our family complete peace of mind.',
    author: 'Kavya & Siddharth Rao',
    city: 'Bengaluru',
    piece: 'Maharani 22K Bridal Choker'
  },
  {
    quote:
      'Rarely do you find a multi-vendor jewellery marketplace this disciplined. Every seller house feels genuinely vetted and the concierge response was effortless.',
    author: 'Dr. Rohini Deshmukh',
    city: 'Mumbai',
    piece: 'Riviera Diamond Tennis Bracelet'
  }
];

interface HomeClientProps {
  initialProducts: Product[];
  initialCategories: Category[];
  initialHouses: SellerSummary[];
}

export function HomeClient({
  initialProducts,
  initialCategories,
  initialHouses
}: HomeClientProps) {
  const { notify } = useAuth();
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [subscribing, setSubscribing] = useState(false);
  const [subscribed, setSubscribed] = useState(false);

  const { data: marketData, isLoading: loadingMarket } = useQuery({
    queryKey: ['home-marketplace'],
    queryFn: () =>
      apiFetch<{ success: boolean; products: Product[]; categories: Category[] }>(
        '/products/marketplace?limit=12'
      ),
    initialData:
      initialProducts.length > 0
        ? { success: true, products: initialProducts, categories: initialCategories }
        : undefined
  });

  const { data: housesData } = useQuery({
    queryKey: ['home-houses'],
    queryFn: () => apiFetch<{ success: boolean; houses: SellerSummary[] }>('/products/houses'),
    initialData: initialHouses.length > 0 ? { success: true, houses: initialHouses } : undefined
  });

  const products = marketData?.products || [];
  const categories = marketData?.categories || initialCategories || [];
  const houses = housesData?.houses || [];

  const bestsellers = products.filter(p => p.isBestseller).slice(0, 4);
  const displayBestsellers = bestsellers.length > 0 ? bestsellers : products.slice(0, 4);
  const newArrivals = products.slice(0, 4);

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newsletterEmail.trim()) return;
    setSubscribing(true);
    try {
      const res = await apiFetch<{ success: boolean; message: string }>('/newsletter', {
        method: 'POST',
        body: JSON.stringify({ email: newsletterEmail.trim() })
      });
      if (res.success) {
        setSubscribed(true);
        setNewsletterEmail('');
        notify(res.message, 'success');
      }
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : 'Subscription failed', 'error');
    } finally {
      setSubscribing(false);
    }
  };

  return (
    <div>
      {/* ================= 1. CINEMATIC JEWELLERY HERO ================= */}
      <section className="relative bg-[#111111] text-[#FAF7F0] overflow-hidden">
        <div className="relative min-h-[70svh] sm:min-h-[78vh] lg:min-h-[84vh] flex items-center">
          <motion.img
            initial={{ scale: 1.07, opacity: 0.7 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 1.2, ease: [0.22, 1, 0.36, 1] }}
            src="/images/jewellery/hero-jewellery.jpg"
            alt="Orynza High Jewellery Collection"
            className="absolute inset-0 w-full h-full object-cover object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#111111]/95 via-[#111111]/75 to-[#111111]/45 md:bg-gradient-to-r md:from-[#111111]/92 md:via-[#111111]/65 md:to-[#111111]/25" />

          <div className="relative z-10 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-14 sm:py-20 lg:py-24">
            <div className="max-w-2xl">
              <motion.p
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: 0.1 }}
                className="inline-flex items-center gap-2 text-[10px] sm:text-[11px] uppercase tracking-[0.2em] sm:tracking-[0.34em] text-[#D4AF76] font-medium mb-4 sm:mb-6"
              >
                <span className="w-6 sm:w-8 h-[1px] bg-[#C6A15B] shrink-0" />
                Maison Orynza · Curated Fine Jewellery
              </motion.p>

              <motion.h1
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.8, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
                className="font-serif text-[2.5rem] sm:text-6xl lg:text-7xl font-normal leading-[1.08] sm:leading-[1.06] text-[#FAF7F0] mb-5 sm:mb-6"
              >
                Elegance That <span className="italic text-[#D4AF76]">Lasts Forever</span>
              </motion.h1>

              <motion.p
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.7, delay: 0.35 }}
                className="text-sm sm:text-base text-[#E8D8B5]/90 leading-relaxed max-w-lg mb-8 sm:mb-10 font-light"
              >
                Discover exceptional jewellery crafted for life&apos;s most precious moments.
                Every creation is hallmarked, independently certified, and sourced directly from
                India&apos;s finest verified jewellery houses.
              </motion.p>

              <motion.div
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.7, delay: 0.48 }}
                className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-3 sm:gap-4"
              >
                <Link
                  href="/jewellery"
                  className="inline-flex items-center justify-center gap-3 px-6 sm:px-8 py-3.5 sm:py-4 bg-[#C6A15B] hover:bg-[#D4AF76] text-[#111111] text-xs font-semibold uppercase tracking-[0.2em] sm:tracking-[0.22em] transition-colors"
                >
                  Explore Collection
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <a
                  href="#our-story"
                  className="inline-flex items-center justify-center gap-2 px-6 sm:px-8 py-3.5 sm:py-4 border border-[#E8D8B5]/60 hover:border-[#D4AF76] hover:bg-white/5 text-[#FAF7F0] text-xs font-medium uppercase tracking-[0.2em] sm:tracking-[0.22em] transition-colors"
                >
                  Discover Our Story
                </a>
              </motion.div>
            </div>
          </div>
        </div>
      </section>

      {/* ================= 2. FEATURED COLLECTIONS: GOLD, DIAMOND, BRIDAL ================= */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20 lg:py-28">
        <FadeUp className="text-center max-w-2xl mx-auto mb-10 sm:mb-14">
          <p className="text-[10.5px] sm:text-[11px] uppercase tracking-[0.26em] sm:tracking-[0.3em] text-[#C6A15B] font-semibold mb-2.5 sm:mb-3">
            Signature Curations
          </p>
          <h2 className="font-serif text-3xl sm:text-4xl lg:text-5xl oz-text font-normal">
            Gold, Diamond &amp; Bridal Masterpieces
          </h2>
          <div className="gold-rule max-w-[120px] mx-auto mt-4 sm:mt-5" />
        </FadeUp>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 sm:gap-7">
          {SIGNATURE_COLLECTIONS.map((col, i) => (
            <FadeUp key={col.slug} delay={i * 0.1}>
              <Link
                href={`/collections/${col.slug}`}
                className="group relative block aspect-[4/3] sm:aspect-[4/4] md:aspect-[3/4] overflow-hidden bg-[#111111] border oz-border"
              >
                <img
                  src={col.image}
                  alt={col.title}
                  loading="lazy"
                  className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-105 opacity-90 group-hover:opacity-100"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#111111]/92 via-[#111111]/30 to-transparent" />
                <div className="absolute top-3.5 left-3.5 sm:top-4 sm:left-4">
                  <span className="px-2.5 sm:px-3 py-1 bg-[#111111]/80 border border-[#C6A15B]/50 text-[#D4AF76] text-[10px] uppercase tracking-[0.2em]">
                    {col.tag}
                  </span>
                </div>
                <div className="absolute inset-x-0 bottom-0 p-5 sm:p-7 text-[#FAF7F0]">
                  <h3 className="font-serif text-2xl sm:text-3xl font-normal mb-1.5 sm:mb-2">{col.title}</h3>
                  <p className="text-xs text-[#E8D8B5]/85 leading-relaxed mb-3 sm:mb-4">{col.subtitle}</p>
                  <span className="inline-flex items-center gap-2 text-[11px] uppercase tracking-[0.2em] text-[#D4AF76] group-hover:gap-3 transition-all">
                    Explore Suite <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </Link>
            </FadeUp>
          ))}
        </div>
      </section>

      {/* ================= 3. BESTSELLING JEWELLERY ================= */}
      <section className="oz-card-alt border-y oz-border py-14 sm:py-20 lg:py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <FadeUp className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 sm:gap-4 mb-8 sm:mb-12">
            <div>
              <p className="text-[10.5px] sm:text-[11px] uppercase tracking-[0.26em] sm:tracking-[0.3em] text-[#C6A15B] font-semibold mb-1.5 sm:mb-2">
                Most Coveted
              </p>
              <h2 className="font-serif text-3xl sm:text-4xl oz-text font-normal">
                Bestselling Jewellery
              </h2>
            </div>
            <Link
              href="/jewellery?sort=bestsellers"
              className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.18em] oz-text hover:text-[#C6A15B] font-semibold transition-colors"
            >
              View All Bestsellers <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </FadeUp>

          {loadingMarket ? (
            <ProductCardSkeleton count={4} />
          ) : (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-6">
              {displayBestsellers.map(product => (
                <JewelleryCard key={product._id} product={product} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* ================= 4. SHOP BY JEWELLERY CATEGORY (14 CATEGORIES) ================= */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20 lg:py-24">
        <FadeUp className="text-center max-w-2xl mx-auto mb-8 sm:mb-12">
          <p className="text-[10.5px] sm:text-[11px] uppercase tracking-[0.26em] sm:tracking-[0.3em] text-[#C6A15B] font-semibold mb-1.5 sm:mb-2">
            Curated Departments
          </p>
          <h2 className="font-serif text-3xl sm:text-4xl oz-text font-normal">
            Shop by Jewellery Category
          </h2>
        </FadeUp>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-7 gap-3 sm:gap-3.5">
          {categories.map((cat, idx) => (
            <FadeUp key={cat._id} delay={Math.min(idx * 0.03, 0.25)}>
              <Link
                href={`/collections/${cat.slug}`}
                className="group block oz-card border oz-border hover:border-[#C6A15B] p-3 sm:p-4 text-center transition-all duration-300 hover:-translate-y-1 h-full"
              >
                <div className="aspect-square mb-2.5 sm:mb-3 overflow-hidden oz-card-alt">
                  <img
                    src={getAssetUrl(cat.image)}
                    alt={cat.name}
                    loading="lazy"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                </div>
                <p className="font-serif text-sm font-medium oz-text group-hover:text-[#C6A15B] transition-colors leading-snug">
                  {cat.name}
                </p>
                {(cat.productCount || 0) > 0 && (
                  <p className="text-[10px] oz-muted mt-0.5 uppercase tracking-wider">
                    {cat.productCount} {cat.productCount === 1 ? 'Piece' : 'Pieces'}
                  </p>
                )}
              </Link>
            </FadeUp>
          ))}
        </div>
      </section>

      {/* ================= 5. NEW ARRIVALS ================= */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-14 sm:pb-20 lg:pb-24">
        <FadeUp className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 sm:gap-4 mb-8 sm:mb-12">
          <div>
            <p className="text-[10.5px] sm:text-[11px] uppercase tracking-[0.26em] sm:tracking-[0.3em] text-[#C6A15B] font-semibold mb-1.5 sm:mb-2">
              Fresh From The Ateliers
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl oz-text font-normal">New Arrivals</h2>
          </div>
          <Link
            href="/jewellery?sort=newest"
            className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.18em] oz-text hover:text-[#C6A15B] font-semibold transition-colors"
          >
            Explore All Pieces <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </FadeUp>

        {loadingMarket ? (
          <ProductCardSkeleton count={4} />
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-6">
            {newArrivals.map(product => (
              <JewelleryCard key={product._id} product={product} />
            ))}
          </div>
        )}
      </section>

      {/* ================= 6. FEATURED SELLERS & JEWELLERY HOUSES ================= */}
      <section className="oz-card-alt py-14 sm:py-20 lg:py-24 border-y oz-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <FadeUp className="flex flex-col md:flex-row md:items-end justify-between gap-5 sm:gap-6 mb-10 sm:mb-14">
            <div className="max-w-xl">
              <p className="text-[10.5px] sm:text-[11px] uppercase tracking-[0.26em] sm:tracking-[0.3em] text-[#C6A15B] font-semibold mb-1.5 sm:mb-2">
                Verified Maisons
              </p>
              <h2 className="font-serif text-3xl sm:text-4xl lg:text-5xl oz-text font-normal">
                Featured Jewellery Houses
              </h2>
              <p className="text-xs sm:text-sm oz-muted mt-3 leading-relaxed">
                Every house on Orynza undergoes strict KYC, BIS hallmark license inspection, and
                individual product curation before their pieces appear in our catalogue.
              </p>
            </div>
            <Link
              href="/seller-register"
              className="inline-flex items-center justify-center gap-2 px-6 py-3.5 border border-[#C6A15B] text-[#C6A15B] hover:bg-[#C6A15B] hover:text-[#111111] text-[11px] uppercase tracking-[0.2em] font-semibold transition-colors self-start"
            >
              Partner With Orynza <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </FadeUp>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 sm:gap-7">
            {houses.map((house, i) => (
              <FadeUp key={house._id} delay={i * 0.1}>
                <div className="oz-card border oz-border p-5 sm:p-8 flex flex-col h-full">
                  <div className="flex items-start justify-between gap-3 mb-3 sm:mb-4">
                    <div className="min-w-0">
                      <span className="inline-flex items-center gap-1.5 text-[10px] uppercase tracking-[0.18em] sm:tracking-[0.22em] text-[#C6A15B] font-semibold mb-1.5 sm:mb-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#C6A15B] shrink-0" />
                        Verified Jewellery House
                      </span>
                      <h3 className="font-serif text-2xl sm:text-3xl oz-text leading-snug">
                        {house.businessName}
                      </h3>
                    </div>
                    {house.yearsInBusiness ? (
                      <span className="px-2.5 sm:px-3 py-1 border border-[#C6A15B]/45 text-[10px] uppercase tracking-[0.14em] oz-muted shrink-0">
                        {house.yearsInBusiness}+ Yrs
                      </span>
                    ) : null}
                  </div>

                  <p className="text-xs text-[#C6A15B] italic mb-2.5 sm:mb-3">{house.tagline}</p>
                  <p className="text-xs oz-muted leading-relaxed mb-5 sm:mb-6 flex-1">
                    {house.description}
                  </p>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-4 sm:pt-5 border-t oz-border">
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] oz-muted">
                      {house.businessAddress?.city && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-[#C6A15B] shrink-0" />
                          {house.businessAddress.city}, {house.businessAddress.state}
                        </span>
                      )}
                      {house.hallmarkLicenseNo && (
                        <span className="inline-flex items-center gap-1">
                          <ShieldCheck className="w-3.5 h-3.5 text-[#C6A15B] shrink-0" />
                          {house.hallmarkLicenseNo}
                        </span>
                      )}
                    </div>
                    <Link
                      href={`/jewellery?seller=${house.slug}`}
                      className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.18em] text-[#C6A15B] hover:opacity-80 font-semibold"
                    >
                      View Atelier ({house.productCount || 0}) <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              </FadeUp>
            ))}
          </div>
        </div>
      </section>

      {/* ================= 7. CRAFTSMANSHIP & AUTHENTICITY STORY ================= */}
      <section id="our-story" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20 lg:py-28">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          <FadeUp className="lg:col-span-6">
            <div className="relative aspect-[4/3] oz-card-alt border border-[#C6A15B]/45 p-2.5 sm:p-3">
              <img
                src="/images/jewellery/necklace-royal.jpg"
                alt="Orynza Craftsmanship and Certification"
                loading="lazy"
                className="w-full h-full object-cover"
              />
            </div>
          </FadeUp>

          <FadeUp delay={0.12} className="lg:col-span-6">
            <p className="text-[10.5px] sm:text-[11px] uppercase tracking-[0.26em] sm:tracking-[0.3em] text-[#C6A15B] font-semibold mb-2.5 sm:mb-3">
              The Orynza Standard
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl lg:text-5xl oz-text font-normal leading-tight mb-4 sm:mb-5">
              Uncompromising Craftsmanship &amp; Verified Provenance
            </h2>
            <p className="text-sm oz-muted leading-relaxed mb-6 sm:mb-8">
              Unlike general e-commerce marketplaces, Orynza exists solely for fine jewellery.
              Administrators never compete with sellers — our sole mandate is strict gemological
              moderation, transparent pricing, and insured white-glove delivery.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-5">
              {[
                { icon: ShieldCheck, title: 'BIS HUID Hallmarking', desc: 'Laser-etched 6-digit purity certification on gold.' },
                { icon: Gem, title: 'GIA & IGI Grading', desc: 'Independent 4Cs laboratory dossiers on natural diamonds.' },
                { icon: Award, title: 'Curated Moderation', desc: 'Every seller listing is manually reviewed before launch.' },
                { icon: Sparkles, title: '15-Day Assured Returns', desc: 'Tamper-evident insured return transit & full transparency.' }
              ].map(f => (
                <div key={f.title} className="p-4 oz-card border oz-border">
                  <f.icon className="w-5 h-5 text-[#C6A15B] mb-2" />
                  <h4 className="font-serif text-lg oz-text mb-1">{f.title}</h4>
                  <p className="text-xs oz-muted leading-relaxed">{f.desc}</p>
                </div>
              ))}
            </div>
          </FadeUp>
        </div>
      </section>

      {/* ================= 8. CUSTOMER TESTIMONIALS ================= */}
      <section className="oz-card-alt border-y oz-border py-14 sm:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <FadeUp className="text-center max-w-xl mx-auto mb-8 sm:mb-12">
            <p className="text-[10.5px] sm:text-[11px] uppercase tracking-[0.26em] sm:tracking-[0.3em] text-[#C6A15B] font-semibold mb-1.5 sm:mb-2">
              Patron Stories
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl oz-text font-normal">
              Treasured Across Generations
            </h2>
          </FadeUp>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 sm:gap-7">
            {TESTIMONIALS.map((t, i) => (
              <FadeUp key={t.author} delay={i * 0.1}>
                <div className="oz-card border oz-border p-5 sm:p-7 h-full flex flex-col">
                  <Quote className="w-5 h-5 sm:w-6 sm:h-6 text-[#C6A15B]/60 mb-3 sm:mb-4" />
                  <p className="font-serif text-base sm:text-lg italic oz-text leading-relaxed mb-5 sm:mb-6 flex-1">
                    &ldquo;{t.quote}&rdquo;
                  </p>
                  <div className="pt-4 border-t oz-border">
                    <p className="text-xs font-semibold uppercase tracking-[0.14em] sm:tracking-[0.16em] oz-text">
                      {t.author} · <span className="oz-muted font-normal">{t.city}</span>
                    </p>
                    <p className="text-[11px] text-[#C6A15B] mt-0.5">{t.piece}</p>
                  </div>
                </div>
              </FadeUp>
            ))}
          </div>
        </div>
      </section>

      {/* ================= 9. NEWSLETTER SUBSCRIPTION ================= */}
      <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20 text-center">
        <FadeUp>
          <p className="text-[10.5px] sm:text-[11px] uppercase tracking-[0.26em] sm:tracking-[0.3em] text-[#C6A15B] font-semibold mb-2">
            The Private Circle
          </p>
          <h2 className="font-serif text-3xl sm:text-4xl oz-text font-normal mb-3">
            Receive Private Preview Invitations
          </h2>
          <p className="text-xs sm:text-sm oz-muted max-w-lg mx-auto mb-7 sm:mb-8 leading-relaxed">
            Be the first to view limited-edition bridal releases, rare gemstone acquisitions, and
            curated exhibitions from Orynza partner houses.
          </p>

          {subscribed ? (
            <div className="inline-flex items-center gap-2 px-5 sm:px-6 py-3.5 bg-[#111111] dark:bg-[#C6A15B] text-[#D4AF76] dark:text-[#111111] text-xs uppercase tracking-[0.16em] sm:tracking-[0.2em] font-semibold">
              <CheckCircle2 className="w-4 h-4 shrink-0" /> You are enrolled in the Orynza Private Circle
            </div>
          ) : (
            <form onSubmit={handleSubscribe} className="max-w-md mx-auto flex flex-col sm:flex-row gap-3">
              <input
                type="email"
                required
                value={newsletterEmail}
                onChange={e => setNewsletterEmail(e.target.value)}
                placeholder="Enter your email address"
                className="flex-1 px-4 py-3.5 oz-input border text-base sm:text-xs"
              />
              <button
                type="submit"
                disabled={subscribing}
                className="px-7 py-3.5 bg-[#111111] dark:bg-[#C6A15B] hover:bg-[#C6A15B] dark:hover:bg-[#D4AF76] text-[#FAF7F0] dark:text-[#111111] hover:text-[#111111] text-xs font-semibold uppercase tracking-[0.2em] transition-colors disabled:opacity-50"
              >
                {subscribing ? 'Joining...' : 'Subscribe'}
              </button>
            </form>
          )}
        </FadeUp>
      </section>
    </div>
  );
}
