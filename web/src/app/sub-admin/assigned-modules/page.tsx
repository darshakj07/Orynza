'use client';

import Link from 'next/link';
import { PlusCircle } from 'lucide-react';
import { useAuth } from '@/components/providers/AppProviders';
import { ProductModerationTable } from '@/components/dashboard/ProductModerationTable';

export default function SubAdminAssignedModulesPage() {
  const { user } = useAuth();
  const perms = user?.permissions || [];
  const canManage = perms.includes('productManagement');
  const canModerate = perms.includes('productModeration');

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] uppercase tracking-[0.26em] text-[#C6A15B] font-semibold">Authorized Operations</p>
          <h2 className="font-serif text-3xl oz-text">Assigned Modules</h2>
        </div>
        {canManage && (
          <Link
            href="/sub-admin/products/new"
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#111111] dark:bg-[#C6A15B] text-[#D4AF76] dark:text-[#111111] text-[11px] uppercase tracking-[0.18em] font-semibold hover:opacity-90 transition-opacity"
          >
            <PlusCircle className="w-4 h-4" /> Add New Jewellery
          </Link>
        )}
      </div>

      {canManage || canModerate ? (
        <ProductModerationTable defaultStatus={canManage ? 'All' : 'Pending'} />
      ) : (
        <div className="oz-card border oz-border p-8 text-xs oz-muted">
          Your active permissions: <strong className="oz-text">{perms.join(', ') || 'None assigned'}</strong>.
          Contact Super Admin if you require <code className="oz-text">productManagement</code>,{' '}
          <code className="oz-text">productModeration</code>, or additional module privileges.
        </div>
      )}
    </div>
  );
}
