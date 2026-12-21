'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { CheckCircle2, XCircle, Ban, ShieldCheck } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/components/providers/AppProviders';
import type { SellerSummary } from '@/types';

interface AdminSeller extends SellerSummary {
  user?: { name: string; email: string; phone: string };
  productStats?: { total: number; approved: number };
}

export default function AdminSellersPage() {
  const { user, notify } = useAuth();
  const [statusFilter, setStatusFilter] = useState('All');
  const [commEdits, setCommEdits] = useState<Record<string, string>>({});

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['admin-sellers', statusFilter],
    queryFn: () =>
      apiFetch<{ success: boolean; sellers: AdminSeller[] }>(
        `/admin/sellers?status=${encodeURIComponent(statusFilter)}`
      )
  });

  const sellers = data?.sellers || [];

  const updateSeller = async (
    sellerId: string,
    payload: { status: string; notes?: string; commissionRate?: number; isFeaturedHouse?: boolean }
  ) => {
    try {
      const res = await apiFetch<{ success: boolean; message: string }>(`/admin/sellers/${sellerId}/verify`, {
        method: 'POST',
        body: JSON.stringify(payload)
      });
      if (res.success) {
        notify(res.message, 'success');
        refetch();
      }
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : 'Action failed', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] uppercase tracking-[0.26em] text-[#C6A15B] font-semibold">Partner Governance</p>
          <h2 className="font-serif text-3xl oz-text">Seller Houses &amp; KYC Verification</h2>
        </div>
        <div className="flex flex-wrap gap-2">
          {['All', 'Pending', 'Approved', 'Rejected', 'Suspended'].map(st => (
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
      </div>

      {isLoading ? (
        <div className="h-64 orynza-skeleton" />
      ) : (
        <div className="space-y-4">
          {sellers.map(s => (
            <div key={s._id} className="oz-card border oz-border p-6">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 mb-4 border-b oz-border">
                <div>
                  <div className="flex flex-wrap items-center gap-3">
                    <h3 className="font-serif text-2xl oz-text">{s.businessName}</h3>
                    <span
                      className={`px-2.5 py-0.5 text-[10px] uppercase tracking-wider border font-semibold ${
                        s.verificationStatus === 'Approved'
                          ? 'bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-500/30'
                          : s.verificationStatus === 'Pending'
                          ? 'bg-amber-50 dark:bg-amber-950 text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-500/30'
                          : 'bg-rose-50 dark:bg-rose-950 text-rose-700 dark:text-rose-300 border-rose-300 dark:border-rose-500/30'
                      }`}
                    >
                      {s.verificationStatus}
                    </span>
                  </div>
                  <p className="text-xs oz-muted mt-1">
                    Owner: {s.user?.name} ({s.user?.email}) · {s.businessAddress?.city}, {s.businessAddress?.state}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {s.verificationStatus !== 'Approved' && (
                    <button
                      type="button"
                      onClick={() => updateSeller(s._id, { status: 'Approved', notes: 'KYC & Hallmark verified' })}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-700 hover:bg-emerald-600 text-white text-[11px] uppercase tracking-wider"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                    </button>
                  )}
                  {s.verificationStatus === 'Pending' && (
                    <button
                      type="button"
                      onClick={() => updateSeller(s._id, { status: 'Rejected', notes: 'Incomplete verification documents' })}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-rose-700 hover:bg-rose-600 text-white text-[11px] uppercase tracking-wider"
                    >
                      <XCircle className="w-3.5 h-3.5" /> Reject
                    </button>
                  )}
                  {s.verificationStatus === 'Approved' && (
                    <button
                      type="button"
                      onClick={() => updateSeller(s._id, { status: 'Suspended', notes: 'Suspended by compliance' })}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-rose-500/40 text-rose-600 dark:text-rose-300 hover:bg-rose-500/10 text-[11px] uppercase tracking-wider"
                    >
                      <Ban className="w-3.5 h-3.5" /> Suspend
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs oz-muted">
                <div>
                  <span className="text-[10px] uppercase text-[#C6A15B] font-semibold block">GST / PAN</span>
                  <span className="oz-text">{s.gstNumber || '—'} / {s.panNumber || '—'}</span>
                </div>
                <div>
                  <span className="text-[10px] uppercase text-[#C6A15B] font-semibold block">BIS Hallmark License</span>
                  <ShieldCheck className="w-3.5 h-3.5 inline mr-1 text-[#C6A15B]" />
                  <span className="oz-text">{s.hallmarkLicenseNo || 'Not provided'}</span>
                </div>
                <div>
                  <span className="text-[10px] uppercase text-[#C6A15B] font-semibold block">Catalogue &amp; Bank</span>
                  <span className="oz-text">{s.productStats?.approved || 0} live / {s.productStats?.total || 0} total</span> · Bank{' '}
                  <code className="oz-text">{s.bankDetails?.accountNumberMasked || '—'}</code>
                </div>
                {user?.role === 'superadmin' && (
                  <div className="flex items-end gap-2">
                    <div>
                      <span className="text-[10px] uppercase text-[#C6A15B] font-semibold block">Commission %</span>
                      <input
                        type="number"
                        min={0}
                        max={40}
                        value={commEdits[s._id] ?? String(s.commissionRate ?? 8)}
                        onChange={e => setCommEdits(prev => ({ ...prev, [s._id]: e.target.value }))}
                        className="w-20 px-2 py-1 oz-input border text-xs"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        updateSeller(s._id, {
                          status: s.verificationStatus,
                          commissionRate: Number(commEdits[s._id] ?? s.commissionRate ?? 8)
                        })
                      }
                      className="px-3 py-1 bg-[#111111] dark:bg-[#C6A15B] text-[#D4AF76] dark:text-[#111111] text-[10px] uppercase font-semibold"
                    >
                      Save %
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
          {sellers.length === 0 && (
            <div className="oz-card border oz-border p-12 text-center text-xs oz-muted">
              No seller houses in this filter.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
