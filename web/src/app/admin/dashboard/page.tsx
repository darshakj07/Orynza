'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import {
  IndianRupee,
  Percent,
  Store,
  CheckSquare,
  Users,
  ShoppingBag,
  ShieldAlert,
  Activity
} from 'lucide-react';
import { apiFetch, formatINR, formatDate } from '@/lib/api';
import type { Order } from '@/types';

interface AdminDashRes {
  success: boolean;
  stats: {
    totalProducts: number;
    pendingProducts: number;
    approvedProducts: number;
    totalSellers: number;
    pendingSellers: number;
    approvedSellers: number;
    totalBuyers: number;
    totalOrders: number;
    pendingRefunds: number;
    pendingPayouts: number;
    gmv: number;
    platformCommissions: number;
  };
  salesByDay: Array<{ _id: string; label: string; total: number; orders: number }>;
  categoryStats: Array<{ category: string; count: number }>;
  recentOrders: Order[];
  recentAudits: Array<{
    _id: string;
    actorName: string;
    actorRole: string;
    action: string;
    module: string;
    details: string;
    createdAt: string;
  }>;
}

export default function AdminDashboardPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['admin-dashboard'],
    queryFn: () => apiFetch<AdminDashRes>('/admin/dashboard')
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

  const { stats, salesByDay, categoryStats, recentOrders, recentAudits } = data;
  const maxSales = Math.max(1, ...salesByDay.map(s => s.total));
  const maxCat = Math.max(1, ...categoryStats.map(c => c.count));

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] uppercase tracking-[0.28em] text-[#C6A15B] font-semibold">Live Platform Telemetry</p>
          <h2 className="font-serif text-3xl sm:text-4xl oz-text">Marketplace Analytics</h2>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Link
            href="/admin/approvals"
            className="px-4 py-2.5 bg-[#111111] dark:bg-[#C6A15B] text-[#D4AF76] dark:text-[#111111] text-[11px] uppercase tracking-[0.18em] font-semibold"
          >
            Pending Approvals ({stats.pendingProducts})
          </Link>
          <Link
            href="/admin/sellers"
            className="px-4 py-2.5 border border-[#C6A15B]/55 text-[#C6A15B] text-[11px] uppercase tracking-[0.18em] font-semibold hover:bg-[#C6A15B]/10 transition-colors"
          >
            Seller Requests ({stats.pendingSellers})
          </Link>
        </div>
      </div>

      {/* KPI Row 1 */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {[
          { label: 'Gross Merchandise Value', value: formatINR(stats.gmv), sub: `${stats.totalOrders} total orders`, icon: IndianRupee },
          { label: 'Platform Commissions', value: formatINR(stats.platformCommissions), sub: `${stats.pendingPayouts} payouts pending`, icon: Percent },
          { label: 'Verified Houses', value: `${stats.approvedSellers} / ${stats.totalSellers}`, sub: `${stats.pendingSellers} awaiting KYC`, icon: Store },
          { label: 'Registered Buyers', value: String(stats.totalBuyers), sub: `${stats.approvedProducts} live pieces`, icon: Users }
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

      {/* Action Queues Banner */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Link href="/admin/approvals" className="oz-card border oz-border hover:border-[#C6A15B] p-5 flex items-center justify-between transition-colors">
          <div className="flex items-center gap-3">
            <CheckSquare className="w-5 h-5 text-[#C6A15B]" />
            <div>
              <p className="text-xs font-semibold oz-text">Pending Product Approvals</p>
              <p className="text-[11px] oz-muted">Moderate seller-submitted jewellery</p>
            </div>
          </div>
          <span className="font-serif text-3xl text-[#C6A15B]">{stats.pendingProducts}</span>
        </Link>

        <Link href="/admin/sellers" className="oz-card border oz-border hover:border-[#C6A15B] p-5 flex items-center justify-between transition-colors">
          <div className="flex items-center gap-3">
            <Store className="w-5 h-5 text-[#C6A15B]" />
            <div>
              <p className="text-xs font-semibold oz-text">Seller Verifications</p>
              <p className="text-[11px] oz-muted">Approve or suspend jewellery houses</p>
            </div>
          </div>
          <span className="font-serif text-3xl text-[#C6A15B]">{stats.pendingSellers}</span>
        </Link>

        <Link href="/admin/orders" className="oz-card border oz-border hover:border-[#C6A15B] p-5 flex items-center justify-between transition-colors">
          <div className="flex items-center gap-3">
            <ShieldAlert className="w-5 h-5 text-[#C6A15B]" />
            <div>
              <p className="text-xs font-semibold oz-text">Refund Requests</p>
              <p className="text-[11px] oz-muted">Review buyer return disputes</p>
            </div>
          </div>
          <span className="font-serif text-3xl text-[#C6A15B]">{stats.pendingRefunds}</span>
        </Link>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 oz-card border oz-border p-6">
          <h3 className="font-serif text-2xl oz-text mb-5">30-Day Revenue Performance</h3>
          {salesByDay.length > 0 ? (
            <div className="flex items-end gap-3 h-52 pt-4 overflow-x-auto">
              {salesByDay.map(day => (
                <div key={day._id} className="flex-1 min-w-[48px] h-full flex flex-col items-center justify-end">
                  <span className="text-[10px] oz-muted mb-1">{formatINR(day.total)}</span>
                  <div
                    className="w-full max-w-[36px] bg-[#C6A15B]"
                    style={{ height: `${Math.max(8, Math.round((day.total / maxSales) * 100))}%` }}
                  />
                  <span className="text-[10px] oz-muted mt-2">{day.label}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs oz-muted py-14 text-center">
              No transactions recorded in the last 30 days.
            </p>
          )}
        </div>

        <div className="lg:col-span-5 oz-card border oz-border p-6">
          <h3 className="font-serif text-2xl oz-text mb-5">Approved Catalogue by Category</h3>
          <div className="space-y-3.5">
            {categoryStats.slice(0, 7).map(c => (
              <div key={c.category}>
                <div className="flex justify-between text-xs mb-1">
                  <span className="oz-text">{c.category}</span>
                  <span className="text-[#C6A15B] font-semibold">{c.count}</span>
                </div>
                <div className="h-2 oz-card-alt overflow-hidden">
                  <div
                    className="h-full bg-[#C6A15B]"
                    style={{ width: `${Math.round((c.count / maxCat) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Recent Transactions + Audit Log */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 oz-card border oz-border p-6">
          <h3 className="font-serif text-2xl oz-text mb-4 flex items-center gap-2">
            <ShoppingBag className="w-4 h-4 text-[#C6A15B]" /> Recent Transactions
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b oz-border text-[10px] uppercase tracking-wider oz-muted">
                <tr>
                  <th className="py-2.5">Order</th>
                  <th className="py-2.5">House</th>
                  <th className="py-2.5">Value</th>
                  <th className="py-2.5">Fee</th>
                  <th className="py-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--oz-border)]">
                {recentOrders.map(o => (
                  <tr key={o._id}>
                    <td className="py-3 text-[#C6A15B] font-medium">{o.orderNumber}</td>
                    <td className="py-3 oz-muted">{o.sellerProfile?.businessName || 'House'}</td>
                    <td className="py-3 font-semibold oz-text">{formatINR(o.totalPrice)}</td>
                    <td className="py-3 text-[#C6A15B]">{formatINR(o.commissionAmount)}</td>
                    <td className="py-3 oz-text">{o.status}</td>
                  </tr>
                ))}
                {recentOrders.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-8 text-center oz-muted">No recent orders.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-5 oz-card border oz-border p-6">
          <h3 className="font-serif text-2xl oz-text mb-4 flex items-center gap-2">
            <Activity className="w-4 h-4 text-[#C6A15B]" /> Recent Audit Activity
          </h3>
          <div className="space-y-3 max-h-72 overflow-y-auto">
            {recentAudits.map(log => (
              <div key={log._id} className="pb-2.5 border-b oz-border text-xs">
                <div className="flex justify-between gap-2">
                  <span className="font-semibold text-[#C6A15B]">{log.action}</span>
                  <span className="text-[10px] oz-muted">{formatDate(log.createdAt)}</span>
                </div>
                <p className="text-[11px] oz-muted mt-0.5">
                  {log.actorName} ({log.actorRole}) · {log.details}
                </p>
              </div>
            ))}
            {recentAudits.length === 0 && (
              <p className="text-xs oz-muted">No audit logs recorded yet.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
