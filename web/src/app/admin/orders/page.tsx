'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiFetch, formatINR, formatDate } from '@/lib/api';
import { useAuth } from '@/components/providers/AppProviders';
import type { Order } from '@/types';

interface AdminPayout {
  _id: string;
  amount: number;
  status: string;
  referenceId?: string;
  seller?: { businessName: string; bankDetails?: { bankName: string; accountNumberMasked: string; ifscCode: string } };
  createdAt: string;
}

export default function AdminOrdersPayoutsPage() {
  const { notify } = useAuth();
  const [tab, setTab] = useState<'orders' | 'refunds' | 'payouts'>('orders');
  const [refMap, setRefMap] = useState<Record<string, string>>({});

  const { data: ordersData, refetch: refetchOrders } = useQuery({
    queryKey: ['admin-orders'],
    queryFn: () => apiFetch<{ success: boolean; orders: Order[] }>('/admin/orders')
  });

  const { data: payoutsData, refetch: refetchPayouts } = useQuery({
    queryKey: ['admin-payouts'],
    queryFn: () => apiFetch<{ success: boolean; payouts: AdminPayout[] }>('/admin/payouts')
  });

  const orders = ordersData?.orders || [];
  const refunds = orders.filter(o => o.refund?.status && o.refund.status !== 'None');
  const payouts = payoutsData?.payouts || [];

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

  const handlePayout = async (payoutId: string, status: string) => {
    try {
      const res = await apiFetch<{ success: boolean; message: string }>(`/admin/payouts/${payoutId}/process`, {
        method: 'POST',
        body: JSON.stringify({ status, referenceId: refMap[payoutId] || '' })
      });
      if (res.success) {
        notify(res.message, 'success');
        refetchPayouts();
      }
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : 'Payout update failed', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] uppercase tracking-[0.26em] text-[#C6A15B] font-semibold">Commerce Operations</p>
        <h2 className="font-serif text-3xl oz-text">Orders, Refunds &amp; Seller Payouts</h2>
      </div>

      <div className="flex flex-wrap gap-2">
        {[
          { id: 'orders' as const, label: `All Orders (${orders.length})` },
          { id: 'refunds' as const, label: `Refund Requests (${refunds.length})` },
          { id: 'payouts' as const, label: `Seller Payouts (${payouts.length})` }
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
          <table className="w-full text-left text-xs min-w-[700px]">
            <thead className="border-b oz-border text-[10px] uppercase tracking-wider oz-muted">
              <tr>
                <th className="p-4">Order</th>
                <th className="p-4">Jewellery</th>
                <th className="p-4">Buyer / Seller</th>
                <th className="p-4">Total / Commission</th>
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
                    Buyer: <span className="oz-text">{o.buyer?.name}</span>
                    <span className="block text-[10px] text-[#C6A15B] font-medium">
                      House: {o.sellerProfile?.businessName || o.seller?.name}
                    </span>
                  </td>
                  <td className="p-4">
                    <span className="font-semibold oz-text">{formatINR(o.totalPrice)}</span>
                    <span className="block text-[10px] text-[#C6A15B]">Fee: {formatINR(o.commissionAmount)}</span>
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
                <div className="flex gap-2">
                  <button type="button" onClick={() => handleRefund(o._id, 'Approved')} className="px-3 py-1.5 bg-emerald-700 text-white text-[10.5px] uppercase">Approve</button>
                  <button type="button" onClick={() => handleRefund(o._id, 'Processed')} className="px-3 py-1.5 bg-[#C6A15B] text-[#111111] text-[10.5px] uppercase font-semibold">Mark Refunded</button>
                  <button type="button" onClick={() => handleRefund(o._id, 'Rejected')} className="px-3 py-1.5 bg-rose-700 text-white text-[10.5px] uppercase">Reject</button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'payouts' && (
        <div className="space-y-4">
          {payouts.length === 0 ? (
            <div className="oz-card border oz-border p-10 text-center text-xs oz-muted">
              No seller withdrawal requests.
            </div>
          ) : (
            payouts.map(p => (
              <div key={p._id} className="oz-card border oz-border p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 text-xs">
                <div>
                  <p className="font-serif text-xl text-[#C6A15B]">{formatINR(p.amount)}</p>
                  <p className="oz-text">{p.seller?.businessName} · Status: <strong>{p.status}</strong></p>
                  <p className="text-[11px] oz-muted">
                    Bank: {p.seller?.bankDetails?.bankName} ({p.seller?.bankDetails?.accountNumberMasked} / {p.seller?.bankDetails?.ifscCode})
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    value={refMap[p._id] ?? p.referenceId ?? ''}
                    onChange={e => setRefMap(prev => ({ ...prev, [p._id]: e.target.value }))}
                    placeholder="UTR / Transfer Reference #"
                    className="px-3 py-1.5 oz-input border text-xs"
                  />
                  <button type="button" onClick={() => handlePayout(p._id, 'Paid')} className="px-3.5 py-1.5 bg-emerald-700 text-white text-[10.5px] uppercase">Mark Paid</button>
                  <button type="button" onClick={() => handlePayout(p._id, 'Rejected')} className="px-3.5 py-1.5 bg-rose-700 text-white text-[10.5px] uppercase">Reject</button>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
