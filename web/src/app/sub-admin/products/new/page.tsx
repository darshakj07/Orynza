'use client';

import { useAuth } from '@/components/providers/AppProviders';
import { AddProductForm } from '@/components/dashboard/AddProductForm';

export default function SubAdminAddProductPage() {
  const { user } = useAuth();
  const allowed = Boolean(user?.permissions?.includes('productManagement'));

  if (!allowed) {
    return (
      <div className="oz-card border oz-border p-8 text-xs oz-muted">
        Your Sub-Admin account does not currently have the{' '}
        <code className="oz-text font-semibold">productManagement</code> permission. Ask your Super Admin to enable{' '}
        <strong className="oz-text">productManagement</strong> in Staff &amp; RBAC.
      </div>
    );
  }

  return <AddProductForm redirectTo="/sub-admin/assigned-modules" portalLabel="Sub-Admin Product Management" />;
}
