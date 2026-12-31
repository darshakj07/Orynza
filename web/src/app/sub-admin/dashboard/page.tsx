'use client';

import Link from 'next/link';
import { ShieldCheck, ArrowRight, PlusCircle } from 'lucide-react';
import { useAuth } from '@/components/providers/AppProviders';

export default function SubAdminDashboardPage() {
  const { user } = useAuth();
  const perms = user?.permissions || [];
  const canAddProduct = perms.includes('productManagement');

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] uppercase tracking-[0.26em] text-[#C6A15B] font-semibold">Permission-Scoped Console</p>
        <h2 className="font-serif text-3xl oz-text">Welcome, {user?.name}</h2>
        <p className="text-xs oz-muted mt-1">
          Your workspace grants access strictly to modules assigned by Super Admin, including product creation
          when <strong className="oz-text">productManagement</strong> is enabled.
        </p>
      </div>

      <div className="oz-card border oz-border p-6">
        <h3 className="font-serif text-2xl oz-text mb-4 flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-[#C6A15B]" /> Your Active Permissions ({perms.length})
        </h3>
        {perms.length === 0 ? (
          <p className="text-xs oz-muted">No modules have been assigned yet. Contact Super Admin.</p>
        ) : (
          <div className="flex flex-wrap gap-2 mb-6">
            {perms.map(p => (
              <span key={p} className="px-3 py-1.5 oz-card-alt border border-[#C6A15B]/50 text-[#C6A15B] text-xs font-semibold">
                {p}
              </span>
            ))}
          </div>
        )}
        <div className="flex flex-wrap gap-3">
          {canAddProduct && (
            <Link
              href="/sub-admin/products/new"
              className="inline-flex items-center gap-2 px-6 py-3 bg-[#C6A15B] text-[#111111] text-xs font-semibold uppercase tracking-[0.2em] hover:opacity-90 transition-opacity"
            >
              <PlusCircle className="w-4 h-4" /> Add New Jewellery
            </Link>
          )}
          <Link
            href="/sub-admin/assigned-modules"
            className="inline-flex items-center gap-2 px-6 py-3 bg-[#111111] dark:bg-[#C6A15B]/20 border border-[#C6A15B]/50 text-[#D4AF76] dark:text-[#C6A15B] text-xs font-semibold uppercase tracking-[0.2em]"
          >
            Open Assigned Modules <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}
