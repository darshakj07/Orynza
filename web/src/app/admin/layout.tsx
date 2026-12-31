'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {
  LayoutDashboard,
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
    ...(can('dashboardAccess') ? [{ href: '/admin/dashboard', label: 'Store Overview', icon: LayoutDashboard }] : []),
    ...(can('productManagement') ? [{ href: '/admin/products/new', label: 'Add Jewellery', icon: PlusCircle }] : []),
    ...(can('productModeration') || can('productManagement')
      ? [{ href: '/admin/products', label: 'All Listings', icon: Gem }]
      : []),
    ...(can('productModeration') ? [{ href: '/admin/approvals', label: 'Review Queue', icon: CheckSquare }] : []),
    ...(can('orderManagement') || can('refundManagement')
      ? [{ href: '/admin/orders', label: 'Orders & Refunds', icon: ShoppingBag }]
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
      portalTitle="Maison Orynza Admin Console"
      portalBadge={isSuper ? 'Super Admin' : 'Operations Admin'}
      navItems={navItems}
    >
      {children}
    </DashboardShell>
  );
}
