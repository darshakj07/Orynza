'use client';

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ShoppingBag,
  Heart,
  User,
  Menu,
  X,
  Search,
  LogOut,
  LayoutDashboard,
  Store,
  Shield,
  LifeBuoy
} from 'lucide-react';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { ThemeToggleButton } from '@/components/ui/ThemeToggleButton';
import { useAuth } from '@/components/providers/AppProviders';
import { apiFetch } from '@/lib/api';
import type { PlatformSettings } from '@/types';

const PRIMARY_NAV = [
  { href: '/jewellery', label: 'All Jewellery' },
  { href: '/collections/gold-jewellery', label: 'Gold' },
  { href: '/collections/diamond-jewellery', label: 'Diamonds' },
  { href: '/collections/bridal-jewellery', label: 'Bridal' },
  { href: '/collections/rings', label: 'Rings' },
  { href: '/collections/necklaces', label: 'Necklaces' }
];

export function StoreHeader({ announcement }: { announcement?: string }) {
  const { user, cartCount, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [scrolled, setScrolled] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const { data: settingsData } = useQuery({
    queryKey: ['platform-settings'],
    queryFn: () => apiFetch<{ success: boolean; settings: PlatformSettings }>('/products/settings'),
    staleTime: 5 * 60_000,
    enabled: !announcement
  });
  const bannerText =
    announcement ||
    settingsData?.settings?.announcementText ||
    'Complimentary Insured Vault Delivery Across India · 100% BIS Hallmarked & GIA Certified';

  // Eagerly prefetch primary routes in background for near-instant redirects on click
  useEffect(() => {
    const routesToWarm = [
      '/jewellery',
      '/cart',
      '/collections/gold-jewellery',
      '/collections/diamond-jewellery',
      '/collections/bridal-jewellery',
      user ? '/account' : '/login',
      user ? '/checkout' : '/register'
    ];
    const timer = setTimeout(() => {
      routesToWarm.forEach(r => router.prefetch(r));
    }, 300);
    return () => clearTimeout(timer);
  }, [router, user]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
    setMenuOpen(false);
    setSearchOpen(false);
  }, [pathname]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchTerm.trim()) return;
    router.push(`/jewellery?q=${encodeURIComponent(searchTerm.trim())}`);
    setSearchOpen(false);
  };

  const portalLink =
    user?.role === 'superadmin' || user?.role === 'admin'
      ? { href: '/admin/dashboard', label: 'Admin Console', icon: Shield }
      : user?.role === 'subadmin'
      ? { href: '/sub-admin/dashboard', label: 'Sub-Admin Desk', icon: LayoutDashboard }
      : user?.role === 'seller'
      ? { href: '/seller/dashboard', label: 'Seller Atelier', icon: Store }
      : null;

  return (
    <header className="sticky top-0 z-40 w-full">
      {/* Luxury Announcement Bar */}
      <div className="bg-[#F3EBDD] dark:bg-[#111111] text-[#24211D] dark:text-[#E8D8B5] border-b oz-border">
        <div className="max-w-[1400px] mx-auto px-3 sm:px-6 lg:px-8 py-1.5 sm:py-2 flex items-center justify-center md:justify-between gap-3">
          <p className="text-[9.5px] sm:text-[11px] leading-snug tracking-[0.1em] sm:tracking-[0.18em] uppercase text-center md:text-left">
            {bannerText}
          </p>
          {!user && (
            <Link
              href="/seller-register"
              className="hidden md:inline-flex items-center gap-1 text-[10px] uppercase tracking-[0.2em] font-semibold text-[#9C7832] dark:text-[#D4AF76] hover:underline whitespace-nowrap shrink-0"
            >
              Sell on Orynza →
            </Link>
          )}
        </div>
      </div>

      {/* Main Nav Bar */}
      <div
        className={`oz-topbar backdrop-blur-md border-b transition-all duration-300 ${
          scrolled ? 'shadow-md py-2 sm:py-2.5' : 'py-2.5 sm:py-3.5'
        }`}
      >
        <div className="max-w-[1400px] mx-auto px-3 sm:px-6 lg:px-8 flex items-center justify-between gap-2 sm:gap-3 xl:gap-6">
          {/* Left: Mobile Trigger + Brand */}
          <div className="flex items-center gap-1.5 sm:gap-3 min-w-0 shrink-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
              className="lg:hidden inline-flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 -ml-1 oz-text hover:text-[#C6A15B] transition-colors shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
            <BrandLogo variant="auto" />
          </div>

          {/* Center: Editorial Navigation (never wraps) */}
          <nav
            className="hidden lg:flex items-center justify-center gap-4 xl:gap-6 2xl:gap-7 min-w-0"
            aria-label="Main jewellery collections"
          >
            {PRIMARY_NAV.map(item => {
              const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`relative whitespace-nowrap text-[11px] xl:text-[11.5px] uppercase tracking-[0.14em] xl:tracking-[0.18em] font-medium transition-colors py-1.5 ${
                    active ? 'text-[#C6A15B]' : 'oz-text hover:text-[#C6A15B]'
                  }`}
                >
                  {item.label}
                  {active && (
                    <motion.span
                      layoutId="orynza-nav-underline"
                      className="absolute left-0 right-0 -bottom-0.5 h-[1.5px] bg-[#C6A15B]"
                    />
                  )}
                </Link>
              );
            })}
          </nav>

          {/* Right: Consistent Utility Icons + Auth Actions (cleanly fits 320px+ phones) */}
          <div className="flex items-center gap-0.5 sm:gap-1.5 xl:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setSearchOpen(v => !v)}
              aria-label="Search jewellery"
              title="Search"
              className="inline-flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-sm oz-text hover:text-[#C6A15B] transition-colors shrink-0"
            >
              <Search className="w-[17px] h-[17px] sm:w-[18px] sm:h-[18px]" />
            </button>

            <ThemeToggleButton className="hidden sm:inline-flex" />

            <Link
              href={user ? '/account?tab=wishlist' : '/login'}
              aria-label="Wishlist"
              title="Wishlist"
              className="hidden sm:inline-flex relative items-center justify-center w-9 h-9 rounded-sm oz-text hover:text-[#C6A15B] transition-colors shrink-0"
            >
              <Heart className="w-[18px] h-[18px]" />
              {user && user.wishlist.length > 0 && (
                <span className="absolute top-1 right-1 w-4 h-4 rounded-full bg-[#C6A15B] text-[#111111] text-[9px] font-bold flex items-center justify-center leading-none">
                  {user.wishlist.length}
                </span>
              )}
            </Link>

            <Link
              href="/cart"
              aria-label="Shopping Bag"
              title="Shopping Bag"
              className="relative inline-flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-sm oz-text hover:text-[#C6A15B] transition-colors shrink-0"
            >
              <ShoppingBag className="w-[17px] h-[17px] sm:w-[18px] sm:h-[18px]" />
              {cartCount > 0 && (
                <span className="absolute top-0.5 right-0.5 sm:top-1 sm:right-1 w-4 h-4 rounded-full bg-[#C6A15B] text-[#111111] text-[9px] font-bold flex items-center justify-center leading-none">
                  {cartCount}
                </span>
              )}
            </Link>

            {portalLink && (
              <Link
                href={portalLink.href}
                className="hidden xl:inline-flex items-center gap-1.5 h-9 px-3.5 whitespace-nowrap bg-[#111111] dark:bg-[#C6A15B] text-[#D4AF76] dark:text-[#111111] text-[10.5px] uppercase tracking-[0.16em] font-semibold hover:opacity-90 transition-opacity shrink-0"
              >
                <portalLink.icon className="w-3.5 h-3.5 shrink-0" />
                {portalLink.label}
              </Link>
            )}

            {user ? (
              <div className="relative ml-0.5 shrink-0" ref={dropdownRef}>
                <button
                  type="button"
                  onClick={() => setMenuOpen(v => !v)}
                  className="inline-flex items-center gap-1.5 sm:gap-2 h-8 sm:h-9 px-1.5 sm:pl-1.5 sm:pr-3 border oz-card hover:border-[#C6A15B] transition-colors whitespace-nowrap"
                >
                  <span className="w-6 h-6 rounded-full bg-[#111111] dark:bg-[#C6A15B] text-[#D4AF76] dark:text-[#111111] text-[11px] font-serif font-semibold flex items-center justify-center shrink-0">
                    {user.name.charAt(0).toUpperCase()}
                  </span>
                  <span className="hidden sm:inline text-xs font-medium oz-text max-w-[96px] truncate">
                    {user.name}
                  </span>
                </button>

                <AnimatePresence>
                  {menuOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 6 }}
                      transition={{ duration: 0.18 }}
                      className="absolute right-0 mt-2 w-60 max-w-[calc(100vw-1.5rem)] oz-card border shadow-2xl py-2 z-50"
                    >
                      <div className="px-4 py-3 border-b oz-border">
                        <p className="text-xs font-semibold oz-text truncate">{user.name}</p>
                        <p className="text-[11px] oz-muted truncate">{user.email}</p>
                        <span className="inline-block mt-1.5 px-2 py-0.5 bg-[#111111] dark:bg-[#C6A15B] text-[#D4AF76] dark:text-[#111111] text-[9.5px] uppercase tracking-[0.18em] font-semibold">
                          {user.role}
                        </span>
                      </div>
                      {portalLink && (
                        <Link
                          href={portalLink.href}
                          className="flex items-center gap-2.5 px-4 py-2.5 text-xs font-medium oz-text hover:bg-[var(--oz-surface-alt)]"
                        >
                          <portalLink.icon className="w-3.5 h-3.5 text-[#C6A15B]" />
                          {portalLink.label}
                        </Link>
                      )}
                      <Link
                        href="/account"
                        className="flex items-center gap-2.5 px-4 py-2.5 text-xs font-medium oz-text hover:bg-[var(--oz-surface-alt)]"
                      >
                        <User className="w-3.5 h-3.5 text-[#C6A15B]" />
                        My Account &amp; Orders
                      </Link>
                      <Link
                        href="/account?tab=wishlist"
                        className="flex items-center gap-2.5 px-4 py-2.5 text-xs font-medium oz-text hover:bg-[var(--oz-surface-alt)]"
                      >
                        <Heart className="w-3.5 h-3.5 text-[#C6A15B]" />
                        Saved Wishlist
                      </Link>
                      <Link
                        href="/contact"
                        className="flex items-center gap-2.5 px-4 py-2.5 text-xs font-medium oz-text hover:bg-[var(--oz-surface-alt)]"
                      >
                        <LifeBuoy className="w-3.5 h-3.5 text-[#C6A15B]" />
                        Contact &amp; Support
                      </Link>
                      <div className="border-t oz-border mt-1 pt-1">
                        <button
                          type="button"
                          onClick={async () => {
                            await logout();
                            router.push('/');
                          }}
                          className="w-full flex items-center gap-2.5 px-4 py-2.5 text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-500/10"
                        >
                          <LogOut className="w-3.5 h-3.5" />
                          Sign Out
                        </button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            ) : (
              <div className="flex items-center gap-1.5 sm:gap-2 ml-0.5 shrink-0">
                <Link
                  href="/register"
                  className="hidden md:inline-flex items-center justify-center h-9 px-3.5 whitespace-nowrap border border-[#C6A15B]/70 oz-text hover:bg-[#C6A15B] hover:text-[#111111] text-[10.5px] uppercase tracking-[0.16em] font-semibold transition-colors"
                >
                  Register
                </Link>
                <Link
                  href="/login"
                  className="inline-flex items-center justify-center h-8 sm:h-9 px-2.5 sm:px-4 whitespace-nowrap bg-[#111111] dark:bg-[#C6A15B] text-[#FAF7F0] dark:text-[#111111] hover:opacity-90 text-[10px] sm:text-[10.5px] uppercase tracking-[0.12em] sm:tracking-[0.16em] font-semibold transition-opacity"
                >
                  Sign In
                </Link>
              </div>
            )}
          </div>
        </div>

        {/* Expandable Search Bar */}
        <AnimatePresence>
          {searchOpen && (
            <motion.form
              onSubmit={handleSearch}
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="overflow-hidden border-t oz-border mt-2.5 sm:mt-3"
            >
              <div className="max-w-3xl mx-auto px-3 sm:px-4 pt-2.5 pb-1 flex items-center gap-2 sm:gap-3">
                <Search className="w-4 h-4 text-[#C6A15B] shrink-0" />
                <input
                  type="text"
                  autoFocus
                  value={searchTerm}
                  onChange={e => setSearchTerm(e.target.value)}
                  placeholder="Search solitaire rings, 22K gold, bridal..."
                  className="flex-1 bg-transparent py-2 text-base sm:text-sm oz-text placeholder:opacity-50 focus:outline-none min-w-0"
                />
                <button
                  type="submit"
                  className="h-9 px-3.5 sm:px-4 whitespace-nowrap bg-[#111111] dark:bg-[#C6A15B] text-[#D4AF76] dark:text-[#111111] text-[10.5px] uppercase tracking-[0.16em] font-semibold shrink-0"
                >
                  Search
                </button>
              </div>
            </motion.form>
          )}
        </AnimatePresence>
      </div>

      {/* Mobile & Tablet Editorial Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileOpen(false)}
              className="fixed inset-0 bg-black/60 backdrop-blur-xs z-50 lg:hidden"
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
              className="fixed top-0 left-0 bottom-0 w-80 max-w-[85vw] oz-sidebar border-r z-50 flex flex-col p-5 sm:p-6 overflow-y-auto shadow-2xl"
            >
              <div className="flex items-center justify-between gap-2 pb-4 border-b oz-border">
                <BrandLogo variant="auto" compact />
                <div className="flex items-center gap-2">
                  <ThemeToggleButton />
                  <button
                    type="button"
                    onClick={() => setMobileOpen(false)}
                    aria-label="Close navigation"
                    className="p-1.5 oz-muted hover:text-[#C6A15B]"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              <div className="py-5 flex flex-col gap-1 flex-1">
                <p className="text-[10px] uppercase tracking-[0.26em] text-[#C6A15B] mb-2 font-semibold">
                  Collections
                </p>
                {PRIMARY_NAV.map(item => {
                  const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={`py-2.5 text-sm tracking-[0.14em] uppercase border-b oz-border transition-colors ${
                        active ? 'text-[#C6A15B] font-semibold' : 'oz-text hover:text-[#C6A15B]'
                      }`}
                    >
                      {item.label}
                    </Link>
                  );
                })}
                <Link
                  href={user ? '/account?tab=wishlist' : '/login'}
                  className="py-2.5 text-sm tracking-[0.14em] uppercase border-b oz-border oz-text hover:text-[#C6A15B] transition-colors flex items-center justify-between"
                >
                  <span className="inline-flex items-center gap-2">
                    <Heart className="w-4 h-4 text-[#C6A15B]" />
                    Saved Wishlist
                  </span>
                  {user && user.wishlist.length > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-[#C6A15B] text-[#111111] text-[10px] font-bold">
                      {user.wishlist.length}
                    </span>
                  )}
                </Link>
                <Link
                  href="/contact"
                  className={`py-2.5 text-sm tracking-[0.14em] uppercase border-b oz-border transition-colors ${
                    pathname === '/contact' ? 'text-[#C6A15B] font-semibold' : 'oz-text hover:text-[#C6A15B]'
                  }`}
                >
                  Contact &amp; Support
                </Link>

                {portalLink && (
                  <Link
                    href={portalLink.href}
                    className="mt-4 py-3 px-4 bg-[#C6A15B] text-[#111111] text-xs font-semibold uppercase tracking-[0.2em] text-center"
                  >
                    Open {portalLink.label}
                  </Link>
                )}

                {user && (
                  <Link
                    href="/account"
                    className="mt-3 py-3 px-4 border oz-border oz-text text-xs uppercase tracking-[0.2em] text-center font-semibold"
                  >
                    My Account &amp; Orders
                  </Link>
                )}

                {!user && (
                  <div className="mt-6 flex flex-col gap-2.5">
                    <Link
                      href="/login"
                      className="py-3 bg-[#111111] dark:bg-[#C6A15B] text-[#D4AF76] dark:text-[#111111] text-xs font-semibold uppercase tracking-[0.2em] text-center"
                    >
                      Sign In
                    </Link>
                    <Link
                      href="/register"
                      className="py-3 border border-[#C6A15B] oz-text text-xs uppercase tracking-[0.2em] text-center font-semibold"
                    >
                      Create Buyer Account
                    </Link>
                    <Link
                      href="/seller-register"
                      className="py-3 border oz-border oz-muted text-xs uppercase tracking-[0.2em] text-center"
                    >
                      Sell on Orynza
                    </Link>
                  </div>
                )}
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </header>
  );
}
