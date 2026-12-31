'use client';

import { useAuth } from '@/components/providers/AppProviders';
import { AddProductForm } from '@/components/dashboard/AddProductForm';

export default function AdminAddProductPage() {
  const { user } = useAuth();
  const allowed = user?.role === 'superadmin' || Boolean(user?.permissions?.includes('productManagement'));

  if (!allowed) {
    return (
      <div className="oz-card border oz-border p-8 text-xs oz-muted">
        You require the <code className="oz-text font-semibold">productManagement</code> permission to add new jewellery products. Contact Super Admin to grant access.
      </div>
    );
  }

  return <AddProductForm redirectTo="/admin/products" portalLabel="Admin Catalogue Management" />;
}
