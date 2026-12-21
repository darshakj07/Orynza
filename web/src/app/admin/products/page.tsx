'use client';

import { ProductModerationTable } from '@/components/dashboard/ProductModerationTable';

export default function AdminAllProductsPage() {
  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] uppercase tracking-[0.26em] text-[#C6A15B] font-semibold">Platform Catalogue</p>
        <h2 className="font-serif text-3xl oz-text">All Seller Jewellery Listings</h2>
      </div>
      <ProductModerationTable defaultStatus="All" />
    </div>
  );
}
