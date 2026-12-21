'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { LayoutDashboard, Layers } from 'lucide-react';
import { DashboardShell, type NavItem } from '@/components/dashboard/DashboardShell';
import { PageLoader } from '@/components/ui/PageLoader';
import { useAuth } from '@/components/providers/AppProviders';

const SUBADMIN_NAV: NavItem[] = [
  { href: '/sub-admin/dashboard', label: 'My Desk', icon: LayoutDashboard },
  { href: '/sub-admin/assigned-modules', label: 'Assigned Modules', icon: Layers }
];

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

  return (
    <DashboardShell portalTitle="Orynza Sub-Admin Desk" portalBadge="Sub-Admin" navItems={SUBADMIN_NAV}>
      {children}
    </DashboardShell>
  );
}
