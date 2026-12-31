'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  Store,
  CheckSquare,
  Gem,
  PlusCircle,
  ShoppingBag,
  BarChart3,
  ShieldCheck,
  Mail,
  LifeBuoy
} from 'lucide-react';
import { DashboardShell, type NavItem } from '@/components/dashboard/DashboardShell';
import { PageLoader } from '@/components/ui/PageLoader';
import { useAuth } from '@/components/providers/AppProviders';

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { user, loading } = useAuth();

  useEffect(() => {
    if (!loading) {
      if (!user) router.replace('/login');
      else if (user.role === 'subadmin') router.replace('/sub-admin/dashboard');
      else if (user.role !== 'superadmin' && user.role !== 'admin') router.replace('/');
    }
  }, [user, loading, router]);

  if (loading || !user || (user.role !== 'superadmin' && user.role !== 'admin')) {
    return <PageLoader label="Verifying Administrative Credentials..." fullScreen />;
  }

  const isSuper = user.role === 'superadmin';
  const can = (p: string) => isSuper || user.permissions.includes(p);

  const navItems: NavItem[] = [
    ...(can('dashboardAccess') ? [{ href: '/admin/dashboard', label: 'Platform Overview', icon: LayoutDashboard }] : []),
    ...(can('productManagement') ? [{ href: '/admin/products/new', label: 'Add Jewellery', icon: PlusCircle }] : []),
    ...(can('productModeration') || can('productManagement')
      ? [{ href: '/admin/products', label: 'All Listings', icon: Gem }]
      : []),
    ...(can('productModeration') ? [{ href: '/admin/approvals', label: 'Approval Queue', icon: CheckSquare }] : []),
    ...(can('sellerManagement') ? [{ href: '/admin/sellers', label: 'Jewellery Houses', icon: Store }] : []),
    ...(can('orderManagement') || can('refundManagement') || can('payoutManagement')
      ? [{ href: '/admin/orders', label: 'Orders & Payouts', icon: ShoppingBag }]
      : []),
    ...(can('customerSupport') ? [{ href: '/admin/support', label: 'Support Tickets', icon: LifeBuoy }] : []),
    ...(can('contentManagement') ? [{ href: '/admin/newsletter', label: 'Newsletter', icon: Mail }] : []),
    ...(can('reportsAnalytics') || can('categoryManagement') || can('userManagement') || can('contentManagement')
      ? [{ href: '/admin/analytics', label: 'Audit & Settings', icon: BarChart3 }]
      : []),
    ...(isSuper ? [{ href: '/admin/permissions', label: 'Staff & RBAC', icon: ShieldCheck }] : [])
  ];

  return (
    <DashboardShell
      portalTitle="Orynza Governance Console"
      portalBadge={isSuper ? 'Super Admin' : 'Operations Admin'}
      navItems={navItems}
    >
      {children}
    </DashboardShell>
  );
}
