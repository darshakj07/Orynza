'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiFetch, formatINR } from '@/lib/api';
import { useAuth } from '@/components/providers/AppProviders';
import type { Product } from '@/types';

export default function SellerInventoryPage() {
  const { notify } = useAuth();
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<string | null>(null);

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['seller-inventory'],
    queryFn: () => apiFetch<{ success: boolean; products: Product[] }>('/seller/products')
  });

  const products = data?.products || [];

  const updateStock = async (p: Product) => {
    const nextVal = edits[p._id] !== undefined ? Number(edits[p._id]) : p.stock;
    setSavingId(p._id);
    try {
      const res = await apiFetch<{ success: boolean; message: string }>(`/seller/inventory/${p._id}`, {
        method: 'PATCH',
        body: JSON.stringify({ stock: nextVal })
      });
      if (res.success) {
        notify('Vault stock updated', 'success');
        refetch();
      }
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : 'Update failed', 'error');
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] uppercase tracking-[0.26em] text-[#C6A15B] font-semibold">Vault Stock Control</p>
        <h2 className="font-serif text-3xl oz-text">Inventory Management</h2>
      </div>

      {isLoading ? (
        <div className="h-56 orynza-skeleton" />
      ) : (
        <div className="oz-card border oz-border overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[600px]">
            <thead className="border-b oz-border text-[10px] uppercase tracking-[0.18em] oz-muted">
              <tr>
                <th className="p-4">Piece &amp; SKU</th>
                <th className="p-4">Metal / Purity</th>
                <th className="p-4">Price</th>
                <th className="p-4">Status</th>
                <th className="p-4">Vault Stock</th>
                <th className="p-4 text-right">Save</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--oz-border)]">
              {products.map(p => (
                <tr key={p._id}>
                  <td className="p-4">
                    <p className="font-medium oz-text">{p.name}</p>
                    <span className="text-[10px] oz-muted">{p.sku}</span>
                  </td>
                  <td className="p-4 oz-muted">{p.metalType} · {p.purity}</td>
                  <td className="p-4 text-[#C6A15B] font-semibold">{formatINR(p.price)}</td>
                  <td className="p-4 text-[11px] oz-text">{p.approvalStatus}</td>
                  <td className="p-4">
                    <input
                      type="number"
                      min={0}
                      value={edits[p._id] !== undefined ? edits[p._id] : String(p.stock)}
                      onChange={e => setEdits(prev => ({ ...prev, [p._id]: e.target.value }))}
                      className="w-24 px-3 py-1.5 oz-input border text-xs"
                    />
                  </td>
                  <td className="p-4 text-right">
                    <button
                      type="button"
                      disabled={savingId === p._id}
                      onClick={() => updateStock(p)}
                      className="px-4 py-1.5 bg-[#111111] dark:bg-[#C6A15B] text-[#D4AF76] dark:text-[#111111] text-[10.5px] uppercase tracking-[0.16em] font-semibold"
                    >
                      {savingId === p._id ? '...' : 'Update'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
