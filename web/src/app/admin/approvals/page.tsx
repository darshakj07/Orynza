'use client';

import { ProductModerationTable } from '@/components/dashboard/ProductModerationTable';

export default function AdminApprovalsPage() {
  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] uppercase tracking-[0.26em] text-[#C6A15B] font-semibold">Gemological Curation</p>
        <h2 className="font-serif text-3xl oz-text">Product Approval Queue</h2>
      </div>
      <ProductModerationTable defaultStatus="Pending" />
    </div>
  );
}
