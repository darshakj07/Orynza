'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  Gem,
  PlusCircle,
  Boxes,
  ShoppingBag,
  Wallet,
  BarChart3,
  Store
} from 'lucide-react';
import { DashboardShell, type NavItem } from '@/components/dashboard/DashboardShell';
import { PageLoader } from '@/components/ui/PageLoader';
import { useAuth } from '@/components/providers/AppProviders';

const SELLER_NAV: NavItem[] = [
  { href: '/seller/dashboard', label: 'Overview', icon: LayoutDashboard },
  { href: '/seller/products', label: 'My Jewellery', icon: Gem },
  { href: '/seller/products/new', label: 'Add Listing', icon: PlusCircle },
  { href: '/seller/inventory', label: 'Inventory', icon: Boxes },
  { href: '/seller/orders', label: 'Orders & Transit', icon: ShoppingBag },
  { href: '/seller/payments', label: 'Payouts & Fees', icon: Wallet },
  { href: '/seller/analytics', label: 'Store & Reviews', icon: BarChart3 }
];

export default function SellerLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { user, loading } = useAuth();

  useEffect(() => {
    if (!loading && (!user || user.role !== 'seller')) {
      router.replace('/login');
    }
  }, [user, loading, router]);

  if (loading || !user || user.role !== 'seller') {
    return <PageLoader label="Verifying Seller Atelier Session..." fullScreen />;
  }

  return (
    <DashboardShell
      portalTitle={user.sellerProfile?.businessName || 'Seller Atelier'}
      portalBadge={`Seller · ${user.sellerProfile?.verificationStatus || 'Pending'}`}
      navItems={SELLER_NAV}
    >
      {user.sellerProfile?.verificationStatus !== 'Approved' && (
        <div className="mb-6 p-4 bg-amber-50 dark:bg-amber-950/50 border border-[#C6A15B]/60 oz-text text-xs flex items-center gap-3">
          <Store className="w-5 h-5 text-[#C6A15B] shrink-0" />
          <div>
            <strong>Verification Status: {user.sellerProfile?.verificationStatus}</strong> — Once
            Orynza Super Admin approves your jewellery house, you can publish new jewellery listings for moderation.
          </div>
        </div>
      )}
      {children}
    </DashboardShell>
  );
}
