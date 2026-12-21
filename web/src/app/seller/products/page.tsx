'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { PlusCircle, Trash2, CheckCircle2, Clock, XCircle } from 'lucide-react';
import { apiFetch, formatINR, getAssetUrl, PLACEHOLDER_JEWEL } from '@/lib/api';
import { useAuth } from '@/components/providers/AppProviders';
import type { Product } from '@/types';

export default function SellerProductsPage() {
  const { notify } = useAuth();
  const [filter, setFilter] = useState('All');

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['seller-products'],
    queryFn: () => apiFetch<{ success: boolean; products: Product[] }>('/seller/products')
  });

  const products = (data?.products || []).filter(p => filter === 'All' || p.approvalStatus === filter);

  const remove = async (p: Product) => {
    if (!window.confirm(`Delete "${p.name}" from your store?`)) return;
    try {
      const res = await apiFetch<{ success: boolean; message: string }>(`/products/${p._id}`, {
        method: 'DELETE'
      });
      if (res.success) {
        notify(res.message, 'info');
        refetch();
      }
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : 'Delete failed', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-[11px] uppercase tracking-[0.26em] text-[#C6A15B] font-semibold">Approval &amp; Catalogue</p>
          <h2 className="font-serif text-3xl oz-text">My Jewellery Listings</h2>
        </div>
        <Link
          href="/seller/products/new"
          className="inline-flex items-center gap-2 px-5 py-3 bg-[#111111] dark:bg-[#C6A15B] hover:bg-[#C6A15B] dark:hover:bg-[#D4AF76] text-[#FAF7F0] dark:text-[#111111] hover:text-[#111111] text-xs font-semibold uppercase tracking-[0.2em] transition-colors"
        >
          <PlusCircle className="w-4 h-4" /> Submit New Jewellery
        </Link>
      </div>

      <div className="flex flex-wrap gap-2">
        {['All', 'Approved', 'Pending', 'Rejected', 'Suspended'].map(st => (
          <button
            key={st}
            type="button"
            onClick={() => setFilter(st)}
            className={`px-3.5 py-2 text-[11px] uppercase tracking-[0.18em] border transition-colors ${
              filter === st
                ? 'bg-[#C6A15B] text-[#111111] border-[#C6A15B] font-semibold'
                : 'oz-card oz-muted oz-border hover:border-[#C6A15B]'
            }`}
          >
            {st}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="h-64 orynza-skeleton" />
      ) : (
        <div className="oz-card border oz-border overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[700px]">
            <thead className="border-b oz-border text-[10px] uppercase tracking-[0.18em] oz-muted">
              <tr>
                <th className="p-4">Piece</th>
                <th className="p-4">Category &amp; Metal</th>
                <th className="p-4">Price</th>
                <th className="p-4">Stock</th>
                <th className="p-4">Approval Status</th>
                <th className="p-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--oz-border)]">
              {products.map(p => (
                <tr key={p._id}>
                  <td className="p-4">
                    <div className="flex items-center gap-3">
                      <img
                        src={getAssetUrl(p.images?.[0])}
                        alt={p.name}
                        className="w-12 h-12 object-cover border oz-border shrink-0"
                        onError={e => {
                          e.currentTarget.src = PLACEHOLDER_JEWEL;
                        }}
                      />
                      <div>
                        <p className="font-medium oz-text">{p.name}</p>
                        <p className="text-[10px] oz-muted">SKU: {p.sku || '—'}</p>
                      </div>
                    </div>
                  </td>
                  <td className="p-4 oz-muted">
                    {p.category?.name}
                    <span className="block text-[10px] text-[#C6A15B] font-semibold">{p.metalType} · {p.purity}</span>
                  </td>
                  <td className="p-4 font-semibold text-[#C6A15B]">{formatINR(p.price)}</td>
                  <td className="p-4 oz-text">{p.stock}</td>
                  <td className="p-4">
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-1 text-[10px] uppercase tracking-wider border font-semibold ${
                        p.approvalStatus === 'Approved'
                          ? 'bg-emerald-50 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-500/30'
                          : p.approvalStatus === 'Pending'
                          ? 'bg-amber-50 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-500/30'
                          : 'bg-rose-50 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300 border-rose-300 dark:border-rose-500/30'
                      }`}
                    >
                      {p.approvalStatus === 'Approved' && <CheckCircle2 className="w-3 h-3" />}
                      {p.approvalStatus === 'Pending' && <Clock className="w-3 h-3" />}
                      {p.approvalStatus !== 'Approved' && p.approvalStatus !== 'Pending' && <XCircle className="w-3 h-3" />}
                      {p.approvalStatus}
                    </span>
                    {p.moderationNote && (
                      <p className="text-[10px] oz-muted mt-1 max-w-[200px]">{p.moderationNote}</p>
                    )}
                  </td>
                  <td className="p-4 text-right">
                    <button
                      type="button"
                      onClick={() => remove(p)}
                      className="p-2 text-rose-600 dark:text-rose-400 hover:bg-rose-500/10"
                      aria-label="Delete listing"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
              {products.length === 0 && (
                <tr>
                  <td colSpan={6} className="p-10 text-center oz-muted">
                    No jewellery listings in this status.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
