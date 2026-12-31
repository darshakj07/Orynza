'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { CheckCircle2, XCircle, Trash2, Star, ShieldAlert } from 'lucide-react';
import { apiFetch, formatINR, getAssetUrl, PLACEHOLDER_JEWEL } from '@/lib/api';
import { useAuth } from '@/components/providers/AppProviders';
import type { Product } from '@/types';

export function ProductModerationTable({ defaultStatus = 'Pending' }: { defaultStatus?: string }) {
  const { user, notify } = useAuth();
  const [statusFilter, setStatusFilter] = useState(defaultStatus);
  const [notesMap, setNotesMap] = useState<Record<string, string>>({});
  const [stockMap, setStockMap] = useState<Record<string, string>>({});

  const isSuper = user?.role === 'superadmin';
  const canModerate = isSuper || Boolean(user?.permissions?.includes('productModeration'));
  const canManage = isSuper || Boolean(user?.permissions?.includes('productManagement'));

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['admin-products', statusFilter],
    queryFn: () =>
      apiFetch<{ success: boolean; products: Product[] }>(
        `/admin/products?status=${encodeURIComponent(statusFilter)}`
      )
  });

  const products = data?.products || [];

  const updateStock = async (p: Product) => {
    const nextStock = parseInt(stockMap[p._id] ?? String(p.stock), 10);
    if (Number.isNaN(nextStock) || nextStock < 0) return;
    try {
      const res = await apiFetch<{ success: boolean; message: string }>(`/admin/products/${p._id}`, {
        method: 'PUT',
        body: JSON.stringify({ stock: nextStock })
      });
      if (res.success) {
        notify(res.message, 'success');
        refetch();
      }
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : 'Stock update failed', 'error');
    }
  };

  const moderate = async (
    p: Product,
    status: string,
    extra: { isFeatured?: boolean; isBestseller?: boolean } = {}
  ) => {
    try {
      const res = await apiFetch<{ success: boolean; message: string }>(`/admin/products/${p._id}/moderate`, {
        method: 'POST',
        body: JSON.stringify({
          status,
          moderationNote: notesMap[p._id] || '',
          ...extra
        })
      });
      if (res.success) {
        notify(res.message, 'success');
        refetch();
      }
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : 'Moderation failed', 'error');
    }
  };

  const remove = async (p: Product) => {
    if (!window.confirm(`Permanently remove "${p.name}" from the platform?`)) return;
    try {
      const res = await apiFetch<{ success: boolean; message: string }>(`/admin/products/${p._id}`, {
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
      <div className="p-4 oz-card-alt border border-[#C6A15B]/40 text-xs oz-muted flex items-center gap-3">
        <ShieldAlert className="w-4 h-4 text-[#C6A15B] shrink-0" />
        <span>
          <strong className="oz-text">Catalogue &amp; Governance:</strong> Super Admin, Admin, and Sub-Admin accounts
          with <code className="oz-text">productManagement</code> can create, update stock, and publish jewellery listings,
          while <code className="oz-text">productModeration</code> grants approval, rejection, and bestseller controls.
        </span>
      </div>

      <div className="flex flex-wrap gap-2">
        {['Pending', 'Approved', 'Rejected', 'Suspended', 'All'].map(st => (
          <button
            key={st}
            type="button"
            onClick={() => setStatusFilter(st)}
            className={`px-3.5 py-2 text-[11px] uppercase tracking-[0.16em] border transition-colors ${
              statusFilter === st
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
      ) : products.length === 0 ? (
        <div className="oz-card border oz-border p-12 text-center text-xs oz-muted">
          No jewellery listings in &ldquo;{statusFilter}&rdquo; status.
        </div>
      ) : (
        <div className="space-y-4">
          {products.map(p => (
            <div key={p._id} className="oz-card border oz-border p-5 flex flex-col lg:flex-row gap-5">
              <img
                src={getAssetUrl(p.images?.[0])}
                alt={p.name}
                className="w-24 h-24 object-cover border oz-border shrink-0"
                onError={e => {
                  e.currentTarget.src = PLACEHOLDER_JEWEL;
                }}
              />
              <div className="flex-1 min-w-0 space-y-1.5 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2 py-0.5 oz-card-alt border border-[#C6A15B]/45 text-[#C6A15B] text-[10px] uppercase font-semibold">
                    {p.approvalStatus}
                  </span>
                  <span className="text-[#C6A15B] uppercase tracking-widest text-[10px] font-semibold">
                    {typeof p.createdBy === 'object' && p.createdBy?.name ? p.createdBy.name : 'Maison Orynza'} · {p.category?.name}
                  </span>
                </div>
                <h3 className="font-serif text-xl oz-text">{p.name}</h3>
                <p className="oz-muted">
                  {formatINR(p.price)} · {p.metalType} ({p.purity}) · Weight: {p.metalWeightGrams || 0}g · Stock: {p.stock} ·{' '}
                  Cert: {p.specifications?.certificateAuthority || 'None'}
                </p>
                <div className="flex flex-wrap items-center gap-2 mt-2">
                  {canModerate && (
                    <input
                      value={notesMap[p._id] ?? p.moderationNote ?? ''}
                      onChange={e => setNotesMap(prev => ({ ...prev, [p._id]: e.target.value }))}
                      placeholder="Optional moderation note..."
                      className="flex-1 min-w-[200px] max-w-md px-3 py-1.5 oz-input border text-xs"
                    />
                  )}
                  {canManage && (
                    <div className="inline-flex items-center gap-1.5">
                      <span className="text-[10.5px] oz-muted uppercase tracking-wider">Stock:</span>
                      <input
                        type="number"
                        min={0}
                        value={stockMap[p._id] ?? String(p.stock)}
                        onChange={e => setStockMap(prev => ({ ...prev, [p._id]: e.target.value }))}
                        className="w-20 px-2.5 py-1.5 oz-input border text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => updateStock(p)}
                        className="px-2.5 py-1.5 border border-[#C6A15B]/60 text-[#C6A15B] hover:bg-[#C6A15B]/10 text-[10.5px] uppercase tracking-wider font-semibold"
                      >
                        Save
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap lg:flex-col gap-2 justify-end shrink-0">
                {canModerate && (
                  <>
                    <button
                      type="button"
                      onClick={() => moderate(p, 'Approved')}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-emerald-700 hover:bg-emerald-600 text-white text-[11px] uppercase tracking-wider"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => moderate(p, 'Rejected')}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-rose-700 hover:bg-rose-600 text-white text-[11px] uppercase tracking-wider"
                    >
                      <XCircle className="w-3.5 h-3.5" /> Reject
                    </button>
                    {p.approvalStatus === 'Approved' && (
                      <button
                        type="button"
                        onClick={() => moderate(p, 'Approved', { isBestseller: !p.isBestseller })}
                        className="inline-flex items-center justify-center gap-1.5 px-4 py-2 border border-[#C6A15B]/55 text-[#C6A15B] hover:bg-[#C6A15B]/10 text-[10.5px] uppercase tracking-wider font-semibold"
                      >
                        <Star className="w-3 h-3" /> {p.isBestseller ? 'Unset Bestseller' : 'Mark Bestseller'}
                      </button>
                    )}
                  </>
                )}
                <button
                  type="button"
                  onClick={() => remove(p)}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 border border-rose-500/40 text-rose-600 dark:text-rose-300 hover:bg-rose-500/10 text-[10.5px] uppercase tracking-wider"
                >
                  <Trash2 className="w-3 h-3" /> Remove
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
