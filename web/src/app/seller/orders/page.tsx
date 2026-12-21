'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Truck } from 'lucide-react';
import { apiFetch, formatINR, formatDate } from '@/lib/api';
import { useAuth } from '@/components/providers/AppProviders';
import type { Order } from '@/types';

export default function SellerOrdersPage() {
  const { notify } = useAuth();
  const [trackingMap, setTrackingMap] = useState<Record<string, string>>({});
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['seller-orders'],
    queryFn: () => apiFetch<{ success: boolean; orders: Order[] }>('/seller/orders')
  });

  const orders = data?.orders || [];

  const updateOrder = async (orderId: string, payload: Record<string, string>) => {
    setUpdatingId(orderId);
    try {
      const res = await apiFetch<{ success: boolean; message: string }>(`/seller/orders/${orderId}/shipping`, {
        method: 'PATCH',
        body: JSON.stringify(payload)
      });
      if (res.success) {
        notify(res.message, 'success');
        refetch();
      }
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : 'Update failed', 'error');
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] uppercase tracking-[0.26em] text-[#C6A15B] font-semibold">Fulfillment &amp; Insured Logistics</p>
        <h2 className="font-serif text-3xl oz-text">Customer Orders ({orders.length})</h2>
      </div>

      {isLoading ? (
        <div className="h-64 orynza-skeleton" />
      ) : orders.length === 0 ? (
        <div className="oz-card border oz-border p-12 text-center text-xs oz-muted">
          No customer orders have been received yet.
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map(order => (
            <div key={order._id} className="oz-card border oz-border p-5 space-y-4">
              <div className="flex flex-wrap justify-between items-center gap-3 pb-3 border-b oz-border text-xs">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="font-semibold text-[#C6A15B]">{order.orderNumber}</span>
                  <span className="oz-muted">{formatDate(order.createdAt)}</span>
                  <span className="px-2 py-0.5 oz-card-alt border border-[#C6A15B]/40 oz-text text-[10px] uppercase font-medium">
                    {order.paymentMethod} · {order.paymentStatus}
                  </span>
                </div>
                <div className="text-right">
                  <span className="font-semibold text-sm oz-text">{formatINR(order.totalPrice)}</span>
                  <span className="block text-[10px] text-[#C6A15B] font-medium">
                    Your Net: {formatINR(order.sellerNetAmount)} (Fee: {order.commissionRate}%)
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center text-xs">
                <div className="lg:col-span-5">
                  <p className="font-serif text-lg oz-text">{order.productDetails?.name} (×{order.quantity})</p>
                  <p className="oz-muted mt-1">
                    Buyer: <strong className="oz-text">{order.buyer?.name}</strong> · {order.phone}
                  </p>
                  <p className="text-[11px] oz-muted mt-0.5">{order.shippingAddress}</p>
                </div>

                <div className="lg:col-span-3">
                  <label className="block text-[10px] uppercase tracking-wider oz-muted mb-1 font-semibold">
                    Order Status
                  </label>
                  <select
                    disabled={updatingId === order._id}
                    value={order.status}
                    onChange={e => updateOrder(order._id, { status: e.target.value })}
                    className="w-full px-3 py-2 oz-input border text-xs"
                  >
                    {['Pending', 'Confirmed', 'Processing', 'Shipped', 'Delivered', 'Cancelled'].map(s => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>

                <div className="lg:col-span-4">
                  <label className="block text-[10px] uppercase tracking-wider oz-muted mb-1 font-semibold">
                    <Truck className="w-3 h-3 inline mr-1 text-[#C6A15B]" /> Insured Tracking #
                  </label>
                  <div className="flex gap-2">
                    <input
                      value={
                        trackingMap[order._id] !== undefined
                          ? trackingMap[order._id]
                          : order.shipping?.trackingNumber || ''
                      }
                      onChange={e => setTrackingMap(prev => ({ ...prev, [order._id]: e.target.value }))}
                      placeholder="AWB / Sequel Vault #"
                      className="flex-1 px-3 py-2 oz-input border text-xs"
                    />
                    <button
                      type="button"
                      disabled={updatingId === order._id}
                      onClick={() =>
                        updateOrder(order._id, {
                          trackingNumber: trackingMap[order._id] ?? order.shipping?.trackingNumber ?? ''
                        })
                      }
                      className="px-3.5 py-2 bg-[#111111] dark:bg-[#C6A15B] text-[#D4AF76] dark:text-[#111111] text-[10.5px] uppercase font-semibold"
                    >
                      Save
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
