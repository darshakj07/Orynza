'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiFetch, formatINR, formatDate } from '@/lib/api';
import { useAuth } from '@/components/providers/AppProviders';

interface PayoutRes {
  success: boolean;
  summary: {
    commissionRate: number;
    totalCommission: number;
    deliveredNet: number;
    totalPaid: number;
    pendingWithdrawal: number;
    availableBalance: number;
  };
  payouts: Array<{
    _id: string;
    amount: number;
    status: string;
    referenceId?: string;
    notes?: string;
    createdAt: string;
  }>;
}

export default function SellerPaymentsPage() {
  const { notify } = useAuth();
  const [amount, setAmount] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['seller-payouts'],
    queryFn: () => apiFetch<PayoutRes>('/seller/payouts')
  });

  const requestPayout = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await apiFetch<{ success: boolean; message: string }>('/seller/payouts/request', {
        method: 'POST',
        body: JSON.stringify({ amount: Number(amount), notes })
      });
      if (res.success) {
        notify(res.message, 'success');
        setAmount('');
        setNotes('');
        refetch();
      }
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : 'Withdrawal failed', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (isLoading || !data) return <div className="h-64 orynza-skeleton" />;

  const { summary, payouts } = data;

  return (
    <div className="space-y-8">
      <div>
        <p className="text-[11px] uppercase tracking-[0.26em] text-[#C6A15B] font-semibold">Financial Settlements</p>
        <h2 className="font-serif text-3xl oz-text">Revenue, Commissions &amp; Payouts</h2>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Available to Withdraw', value: formatINR(summary.availableBalance) },
          { label: 'Settled Net Earnings', value: formatINR(summary.deliveredNet) },
          { label: `Platform Commission (${summary.commissionRate}%)`, value: formatINR(summary.totalCommission) },
          { label: 'Total Paid Out', value: formatINR(summary.totalPaid) }
        ].map(card => (
          <div key={card.label} className="oz-card border oz-border p-5">
            <p className="text-[10.5px] uppercase tracking-[0.18em] oz-muted font-semibold">{card.label}</p>
            <p className="font-serif text-3xl text-[#C6A15B] mt-2">{card.value}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form onSubmit={requestPayout} className="lg:col-span-5 oz-card border oz-border p-6 space-y-4">
          <h3 className="font-serif text-2xl oz-text">Request Bank Withdrawal</h3>
          <p className="text-xs oz-muted">
            Minimum withdrawal ₹500. Transfers settle to your encrypted verified bank account.
          </p>
          <div>
            <label className="block text-[11px] oz-muted mb-1 font-medium">Withdrawal Amount (₹)</label>
            <input
              type="number"
              min={500}
              max={summary.availableBalance}
              required
              value={amount}
              onChange={e => setAmount(e.target.value)}
              className="w-full px-3.5 py-2.5 oz-input border text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] oz-muted mb-1 font-medium">Settlement Note (optional)</label>
            <input
              value={notes}
              onChange={e => setNotes(e.target.value)}
              className="w-full px-3.5 py-2.5 oz-input border text-xs"
            />
          </div>
          <button
            type="submit"
            disabled={submitting || summary.availableBalance < 500}
            className="w-full py-3 bg-[#111111] dark:bg-[#C6A15B] text-[#D4AF76] dark:text-[#111111] text-xs font-semibold uppercase tracking-[0.2em] disabled:opacity-40"
          >
            {submitting ? 'Submitting...' : 'Request Payout'}
          </button>
        </form>

        <div className="lg:col-span-7 oz-card border oz-border p-6">
          <h3 className="font-serif text-2xl oz-text mb-4">Payout Ledger</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b oz-border text-[10px] uppercase tracking-wider oz-muted">
                <tr>
                  <th className="py-2.5">Date</th>
                  <th className="py-2.5">Amount</th>
                  <th className="py-2.5">Status</th>
                  <th className="py-2.5">Reference</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--oz-border)]">
                {payouts.map(p => (
                  <tr key={p._id}>
                    <td className="py-3 oz-muted">{formatDate(p.createdAt)}</td>
                    <td className="py-3 font-semibold text-[#C6A15B]">{formatINR(p.amount)}</td>
                    <td className="py-3 oz-text">{p.status}</td>
                    <td className="py-3 oz-muted">{p.referenceId || 'Pending transfer'}</td>
                  </tr>
                ))}
                {payouts.length === 0 && (
                  <tr>
                    <td colSpan={4} className="py-8 text-center oz-muted">
                      No withdrawal requests yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
