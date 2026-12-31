'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiFetch, formatINR, formatDate } from '@/lib/api';
import { useAuth } from '@/components/providers/AppProviders';
import type { Order } from '@/types';

export default function AdminOrdersPage() {
  const { notify } = useAuth();
  const [tab, setTab] = useState<'orders' | 'refunds'>('orders');

  const { data: ordersData, refetch: refetchOrders } = useQuery({
    queryKey: ['admin-orders'],
    queryFn: () => apiFetch<{ success: boolean; orders: Order[] }>('/admin/orders')
  });

  const orders = ordersData?.orders || [];
  const refunds = orders.filter(o => o.refund?.status && o.refund.status !== 'None');

  const updateOrderStatus = async (orderId: string, status: string) => {
    try {
      const res = await apiFetch<{ success: boolean; message: string }>(`/admin/orders/${orderId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status })
      });
      if (res.success) {
        notify(res.message, 'success');
        refetchOrders();
      }
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : 'Status update failed', 'error');
    }
  };

  const handleRefund = async (orderId: string, decision: string) => {
    try {
      const res = await apiFetch<{ success: boolean; message: string }>(`/admin/orders/${orderId}/refund`, {
        method: 'POST',
        body: JSON.stringify({ decision })
      });
      if (res.success) {
        notify(res.message, 'success');
        refetchOrders();
      }
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : 'Refund action failed', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] uppercase tracking-[0.26em] text-[#C6A15B] font-semibold">Commerce Operations</p>
        <h2 className="font-serif text-3xl oz-text">Orders &amp; Refunds</h2>
      </div>

      <div className="flex flex-wrap gap-2">
        {[
          { id: 'orders' as const, label: `All Orders (${orders.length})` },
          { id: 'refunds' as const, label: `Refund Requests (${refunds.length})` }
        ].map(t => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-4 py-2 text-[11px] uppercase tracking-[0.16em] border transition-colors ${
              tab === t.id
                ? 'bg-[#C6A15B] text-[#111111] border-[#C6A15B] font-semibold'
                : 'oz-card oz-muted oz-border hover:border-[#C6A15B]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'orders' && (
        <div className="oz-card border oz-border overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[640px]">
            <thead className="border-b oz-border text-[10px] uppercase tracking-wider oz-muted">
              <tr>
                <th className="p-4">Order</th>
                <th className="p-4">Jewellery</th>
                <th className="p-4">Client</th>
                <th className="p-4">Total</th>
                <th className="p-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--oz-border)]">
              {orders.map(o => (
                <tr key={o._id}>
                  <td className="p-4">
                    <span className="text-[#C6A15B] font-medium">{o.orderNumber}</span>
                    <span className="block text-[10px] oz-muted">{formatDate(o.createdAt)}</span>
                  </td>
                  <td className="p-4 oz-text">{o.productDetails?.name} (×{o.quantity})</td>
                  <td className="p-4 oz-muted">
                    <span className="oz-text font-medium">{o.buyer?.name || 'Client'}</span>
                    {o.buyer?.email && <span className="block text-[10px] oz-muted">{o.buyer.email}</span>}
                  </td>
                  <td className="p-4">
                    <span className="font-semibold oz-text">{formatINR(o.totalPrice)}</span>
                  </td>
                  <td className="p-4 oz-text">
                    <div className="flex flex-col gap-1.5">
                      <select
                        value={o.status}
                        onChange={e => updateOrderStatus(o._id, e.target.value)}
                        aria-label={`Order ${o.orderNumber} status`}
                        className="px-2.5 py-1 oz-input border text-[11px] max-w-[140px]"
                      >
                        {['Pending', 'Confirmed', 'Processing', 'Shipped', 'Delivered', 'Cancelled'].map(st => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                      <span className="text-[10px] oz-muted">Payment: {o.paymentStatus}</span>
                    </div>
                  </td>
                </tr>
              ))}
              {orders.length === 0 && (
                <tr>
                  <td colSpan={5} className="p-10 text-center oz-muted">
                    No client orders yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'refunds' && (
        <div className="space-y-4">
          {refunds.length === 0 ? (
            <div className="oz-card border oz-border p-10 text-center text-xs oz-muted">
              No return or refund requests.
            </div>
          ) : (
            refunds.map(o => (
              <div key={o._id} className="oz-card border oz-border p-5 flex flex-wrap justify-between gap-4 items-center text-xs">
                <div>
                  <p className="text-[#C6A15B] font-semibold">
                    {o.orderNumber} · {formatINR(o.totalPrice)} · Refund: {o.refund?.status}
                  </p>
                  <p className="oz-text font-medium mt-1">{o.productDetails?.name}</p>
                  <p className="oz-muted mt-0.5">Reason: {o.refund?.reason}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => handleRefund(o._id, 'Approved')} className="px-3 py-1.5 bg-emerald-700 text-white text-[10.5px] uppercase">Approve</button>
                  <button type="button" onClick={() => handleRefund(o._id, 'Processed')} className="px-3 py-1.5 bg-[#C6A15B] text-[#111111] text-[10.5px] uppercase font-semibold">Mark Refunded</button>
                  <button type="button" onClick={() => handleRefund(o._id, 'Rejected')} className="px-3 py-1.5 bg-rose-700 text-white text-[10.5px] uppercase">Reject</button>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
