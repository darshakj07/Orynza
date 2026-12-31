'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { LayoutDashboard, Layers, PlusCircle } from 'lucide-react';
import { DashboardShell, type NavItem } from '@/components/dashboard/DashboardShell';
import { PageLoader } from '@/components/ui/PageLoader';
import { useAuth } from '@/components/providers/AppProviders';

export default function SubAdminLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { user, loading } = useAuth();

  useEffect(() => {
    if (!loading && (!user || user.role !== 'subadmin')) {
      router.replace('/login');
    }
  }, [user, loading, router]);

  if (loading || !user || user.role !== 'subadmin') {
    return <PageLoader label="Verifying Sub-Admin Permissions..." fullScreen />;
  }

  const perms = user.permissions || [];
  const navItems: NavItem[] = [
    { href: '/sub-admin/dashboard', label: 'My Desk', icon: LayoutDashboard },
    ...(perms.includes('productManagement')
      ? [{ href: '/sub-admin/products/new', label: 'Add Jewellery', icon: PlusCircle }]
      : []),
    { href: '/sub-admin/assigned-modules', label: 'Assigned Modules', icon: Layers }
  ];

  return (
    <DashboardShell portalTitle="Orynza Sub-Admin Desk" portalBadge="Sub-Admin" navItems={navItems}>
      {children}
    </DashboardShell>
  );
}
