'use client';

import Link from 'next/link';
import { PlusCircle } from 'lucide-react';
import { ProductModerationTable } from '@/components/dashboard/ProductModerationTable';
import { useAuth } from '@/components/providers/AppProviders';

export default function AdminAllProductsPage() {
  const { user } = useAuth();
  const canAdd = user?.role === 'superadmin' || Boolean(user?.permissions?.includes('productManagement'));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] uppercase tracking-[0.26em] text-[#C6A15B] font-semibold">Platform Catalogue</p>
          <h2 className="font-serif text-3xl oz-text">All Jewellery Listings</h2>
        </div>
        {canAdd && (
          <Link
            href="/admin/products/new"
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#111111] dark:bg-[#C6A15B] text-[#D4AF76] dark:text-[#111111] text-[11px] uppercase tracking-[0.18em] font-semibold hover:opacity-90 transition-opacity"
          >
            <PlusCircle className="w-4 h-4" /> Add New Jewellery
          </Link>
        )}
      </div>
      <ProductModerationTable defaultStatus="All" />
    </div>
  );
}
