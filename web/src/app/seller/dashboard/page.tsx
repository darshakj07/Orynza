'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Gem, Clock, IndianRupee, Wallet, PlusCircle, AlertTriangle } from 'lucide-react';
import { apiFetch, formatINR, formatDate } from '@/lib/api';
import type { Order, Product } from '@/types';

interface OverviewRes {
  success: boolean;
  stats: {
    totalProducts: number;
    approvedProducts: number;
    pendingProducts: number;
    rejectedProducts: number;
    lowStockCount: number;
    totalOrders: number;
    pendingOrders: number;
    deliveredOrders: number;
    grossRevenue: number;
    totalCommission: number;
    netEarnings: number;
    availableBalance: number;
    commissionRate: number;
  };
  lowStockProducts: Product[];
  recentOrders: Order[];
  salesTrend: Array<{ label: string; total: number }>;
}

export default function SellerDashboardPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['seller-overview'],
    queryFn: () => apiFetch<OverviewRes>('/seller/overview')
  });

  if (isLoading || !data) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map(i => (
          <div key={i} className="h-28 orynza-skeleton" />
        ))}
      </div>
    );
  }

  const { stats, recentOrders, lowStockProducts, salesTrend } = data;
  const maxTrend = Math.max(1, ...salesTrend.map(t => t.total));

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-[11px] uppercase tracking-[0.26em] text-[#C6A15B] font-semibold">Atelier Performance</p>
          <h2 className="font-serif text-3xl oz-text">Seller Command Overview</h2>
        </div>
        <Link
          href="/seller/products/new"
          className="inline-flex items-center gap-2 px-5 py-3 bg-[#111111] dark:bg-[#C6A15B] hover:bg-[#C6A15B] dark:hover:bg-[#D4AF76] text-[#FAF7F0] dark:text-[#111111] hover:text-[#111111] text-xs font-semibold uppercase tracking-[0.2em] transition-colors"
        >
          <PlusCircle className="w-4 h-4" /> List New Jewellery
        </Link>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {[
          { label: 'Gross Sales Revenue', value: formatINR(stats.grossRevenue), sub: `Net: ${formatINR(stats.netEarnings)}`, icon: IndianRupee },
          { label: 'Available Payout', value: formatINR(stats.availableBalance), sub: `Commission: ${stats.commissionRate}%`, icon: Wallet },
          { label: 'Active Jewellery', value: `${stats.approvedProducts} / ${stats.totalProducts}`, sub: `${stats.pendingProducts} Pending Approval`, icon: Gem },
          { label: 'Active Orders', value: String(stats.pendingOrders), sub: `${stats.deliveredOrders} Delivered Total`, icon: Clock }
        ].map(k => (
          <div key={k.label} className="oz-card border oz-border p-5 flex items-start justify-between">
            <div>
              <p className="text-[10.5px] uppercase tracking-[0.18em] oz-muted font-semibold">{k.label}</p>
              <p className="font-serif text-3xl oz-text mt-2">{k.value}</p>
              <p className="text-[11px] text-[#C6A15B] font-medium mt-1">{k.sub}</p>
            </div>
            <div className="w-10 h-10 oz-card-alt border border-[#C6A15B]/45 flex items-center justify-center text-[#C6A15B]">
              <k.icon className="w-4 h-4" />
            </div>
          </div>
        ))}
      </div>

      {/* Revenue Chart + Low Stock */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 oz-card border oz-border p-6">
          <h3 className="font-serif text-2xl oz-text mb-5">14-Day Sales Trend</h3>
          {salesTrend.length > 0 ? (
            <div className="flex items-end gap-3 h-48 pt-4 overflow-x-auto">
              {salesTrend.map(pt => (
                <div key={pt.label} className="flex-1 min-w-[46px] h-full flex flex-col items-center justify-end">
                  <span className="text-[10px] oz-muted mb-1">{formatINR(pt.total)}</span>
                  <div
                    className="w-full max-w-[36px] bg-[#C6A15B]"
                    style={{ height: `${Math.max(10, Math.round((pt.total / maxTrend) * 100))}%` }}
                  />
                  <span className="text-[10px] oz-muted mt-2">{pt.label}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs oz-muted py-12 text-center">No sales recorded in the last 14 days.</p>
          )}
        </div>

        <div className="lg:col-span-4 oz-card border oz-border p-6">
          <h3 className="font-serif text-2xl oz-text mb-4 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-[#C6A15B]" /> Low Vault Stock
          </h3>
          {lowStockProducts.length === 0 ? (
            <p className="text-xs oz-muted">All listings have healthy stock levels.</p>
          ) : (
            <div className="space-y-3">
              {lowStockProducts.map(p => (
                <div key={p._id} className="flex items-center justify-between text-xs pb-2.5 border-b oz-border">
                  <span className="truncate pr-2 oz-text">{p.name}</span>
                  <span className="px-2 py-0.5 bg-rose-50 dark:bg-rose-950 text-rose-700 dark:text-rose-300 border border-rose-300 dark:border-rose-500/30 shrink-0 font-semibold">
                    {p.stock} left
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Recent Orders */}
      <div className="oz-card border oz-border p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-serif text-2xl oz-text">Recent Orders</h3>
          <Link href="/seller/orders" className="text-xs uppercase tracking-[0.18em] text-[#C6A15B] font-semibold hover:underline">
            Manage All →
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[600px]">
            <thead className="border-b oz-border text-[10px] uppercase tracking-[0.18em] oz-muted">
              <tr>
                <th className="py-3">Order #</th>
                <th className="py-3">Jewellery Piece</th>
                <th className="py-3">Buyer</th>
                <th className="py-3">Total / Net</th>
                <th className="py-3">Status</th>
                <th className="py-3">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--oz-border)]">
              {recentOrders.map(o => (
                <tr key={o._id}>
                  <td className="py-3 font-medium text-[#C6A15B]">{o.orderNumber}</td>
                  <td className="py-3 oz-text">{o.productDetails?.name} (×{o.quantity})</td>
                  <td className="py-3 oz-muted">{o.buyer?.name}</td>
                  <td className="py-3">
                    <span className="font-semibold oz-text">{formatINR(o.totalPrice)}</span>
                    <span className="block text-[10px] oz-muted">Net: {formatINR(o.sellerNetAmount)}</span>
                  </td>
                  <td className="py-3">
                    <span className="px-2 py-0.5 oz-card-alt border border-[#C6A15B]/40 text-[#C6A15B] text-[10px] uppercase font-semibold">
                      {o.status}
                    </span>
                  </td>
                  <td className="py-3 oz-muted">{formatDate(o.createdAt)}</td>
                </tr>
              ))}
              {recentOrders.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-8 text-center oz-muted">
                    No customer orders yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
