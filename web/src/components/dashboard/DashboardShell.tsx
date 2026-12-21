'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Menu, X, LogOut, ExternalLink } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { ThemeToggleButton } from '@/components/ui/ThemeToggleButton';
import { PageEnter } from '@/components/ui/LuxuryMotion';
import { useAuth } from '@/components/providers/AppProviders';

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  badge?: number;
}

export function DashboardShell({
  portalTitle,
  portalBadge,
  navItems,
  children
}: {
  portalTitle: string;
  portalBadge: string;
  navItems: NavItem[];
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Eagerly prefetch all portal sidebar routes so switching dashboard tabs is instant
  useEffect(() => {
    const timer = setTimeout(() => {
      navItems.forEach(item => router.prefetch(item.href));
    }, 150);
    return () => clearTimeout(timer);
  }, [navItems, router]);

  const SidebarContent = (
    <div className="flex flex-col h-full oz-sidebar border-r oz-border">
      <div className="p-6 border-b oz-border flex items-center justify-between">
        <BrandLogo variant="auto" href="/" compact />
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="lg:hidden oz-muted"
          aria-label="Close sidebar"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="px-6 pt-5 pb-2">
        <span className="inline-block px-2.5 py-1 oz-card border border-[#C6A15B]/45 text-[#C6A15B] text-[10px] uppercase tracking-[0.22em] font-semibold">
          {portalBadge}
        </span>
      </div>

      <nav className="flex-1 px-4 py-4 space-y-1 overflow-y-auto">
        {navItems.map(item => {
          const active = pathname === item.href || (item.href !== '/' && pathname.startsWith(`${item.href}/`));
          return (
            <Link
              key={item.href}
              href={item.href}
              prefetch={true}
              onClick={() => setSidebarOpen(false)}
              className={`flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs uppercase tracking-[0.15em] font-medium transition-colors ${
                active
                  ? 'bg-[#C6A15B] text-[#111111] font-semibold'
                  : 'oz-muted hover:bg-[#C6A15B]/15 hover:oz-text'
              }`}
            >
              <span className="flex items-center gap-3">
                <item.icon className="w-4 h-4 shrink-0" />
                {item.label}
              </span>
              {item.badge && item.badge > 0 ? (
                <span
                  className={`px-2 py-0.5 text-[10px] font-bold ${
                    active ? 'bg-[#111111] text-[#D4AF76]' : 'bg-[#C6A15B]/20 text-[#C6A15B]'
                  }`}
                >
                  {item.badge}
                </span>
              ) : null}
            </Link>
          );
        })}
      </nav>

      <div className="p-4 border-t oz-border space-y-2">
        <Link
          href="/jewellery"
          className="flex items-center justify-center gap-2 w-full py-2.5 border oz-border oz-muted hover:border-[#C6A15B] hover:text-[#C6A15B] text-[11px] uppercase tracking-[0.18em] transition-colors"
        >
          <ExternalLink className="w-3.5 h-3.5" /> View Storefront
        </Link>
        <button
          type="button"
          onClick={async () => {
            await logout();
            router.push('/login');
          }}
          className="flex items-center justify-center gap-2 w-full py-2.5 bg-rose-50 dark:bg-rose-950/60 border border-rose-300 dark:border-rose-500/30 text-rose-700 dark:text-rose-200 hover:bg-rose-100 dark:hover:bg-rose-900 text-[11px] uppercase tracking-[0.18em] transition-colors"
        >
          <LogOut className="w-3.5 h-3.5" /> Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen oz-page flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-68 shrink-0 sticky top-0 h-screen">{SidebarContent}</aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-black/60" onClick={() => setSidebarOpen(false)} />
          <aside className="absolute left-0 top-0 bottom-0 w-72 max-w-[85vw]">{SidebarContent}</aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-15 sm:h-16 oz-topbar backdrop-blur-md border-b oz-border px-3.5 sm:px-8 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 -ml-1.5 text-[#C6A15B] shrink-0"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="font-serif text-lg sm:text-2xl oz-text font-normal tracking-wide truncate">
              {portalTitle}
            </h1>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <ThemeToggleButton showLabel />
            <div className="text-right hidden sm:block">
              <p className="text-xs font-medium oz-text">{user?.name}</p>
              <p className="text-[10px] uppercase tracking-[0.18em] text-[#C6A15B] font-semibold">{user?.role}</p>
            </div>
            <div className="w-8 h-8 sm:w-9 sm:h-9 oz-card border border-[#C6A15B]/50 text-[#C6A15B] font-serif flex items-center justify-center font-semibold shrink-0">
              {user?.name?.charAt(0).toUpperCase() || 'O'}
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          <PageEnter>{children}</PageEnter>
        </main>
      </div>
    </div>
  );
}
