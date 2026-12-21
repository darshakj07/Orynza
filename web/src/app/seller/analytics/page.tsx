'use client';

import { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Star } from 'lucide-react';
import { apiFetch, formatDate } from '@/lib/api';
import { useAuth } from '@/components/providers/AppProviders';
import type { SellerSummary } from '@/types';

export default function SellerAnalyticsAndStorePage() {
  const { notify } = useAuth();
  const { data: profileData, refetch } = useQuery({
    queryKey: ['seller-profile'],
    queryFn: () => apiFetch<{ success: boolean; seller: SellerSummary }>('/seller/profile')
  });
  const { data: reviewsData } = useQuery({
    queryKey: ['seller-reviews'],
    queryFn: () =>
      apiFetch<{
        success: boolean;
        reviews: Array<{ _id: string; productName: string; buyerName: string; rating: number; review?: string; createdAt: string }>;
      }>('/seller/reviews')
  });

  const [form, setForm] = useState({ businessName: '', tagline: '', description: '', hallmarkLicenseNo: '' });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (profileData?.seller) {
      setForm({
        businessName: profileData.seller.businessName || '',
        tagline: profileData.seller.tagline || '',
        description: profileData.seller.description || '',
        hallmarkLicenseNo: profileData.seller.hallmarkLicenseNo || ''
      });
    }
  }, [profileData]);

  const saveStore = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await apiFetch<{ success: boolean; message: string }>('/seller/profile', {
        method: 'PUT',
        body: JSON.stringify(form)
      });
      if (res.success) {
        notify(res.message, 'success');
        refetch();
      }
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : 'Save failed', 'error');
    } finally {
      setSaving(false);
    }
  };

  const seller = profileData?.seller;
  const reviews = reviewsData?.reviews || [];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
      <form onSubmit={saveStore} className="lg:col-span-6 oz-card border oz-border p-6 space-y-4">
        <p className="text-[11px] uppercase tracking-[0.26em] text-[#C6A15B] font-semibold">Atelier Identity</p>
        <h2 className="font-serif text-3xl oz-text">Storefront Profile</h2>
        <div>
          <label className="block text-[11px] oz-muted mb-1 font-medium">Jewellery House Name</label>
          <input
            value={form.businessName}
            onChange={e => setForm({ ...form, businessName: e.target.value })}
            className="w-full px-3.5 py-2.5 oz-input border text-xs"
          />
        </div>
        <div>
          <label className="block text-[11px] oz-muted mb-1 font-medium">Tagline</label>
          <input
            value={form.tagline}
            onChange={e => setForm({ ...form, tagline: e.target.value })}
            className="w-full px-3.5 py-2.5 oz-input border text-xs"
          />
        </div>
        <div>
          <label className="block text-[11px] oz-muted mb-1 font-medium">BIS Hallmark License</label>
          <input
            value={form.hallmarkLicenseNo}
            onChange={e => setForm({ ...form, hallmarkLicenseNo: e.target.value })}
            className="w-full px-3.5 py-2.5 oz-input border text-xs"
          />
        </div>
        <div>
          <label className="block text-[11px] oz-muted mb-1 font-medium">House Heritage Story</label>
          <textarea
            rows={4}
            value={form.description}
            onChange={e => setForm({ ...form, description: e.target.value })}
            className="w-full px-3.5 py-2.5 oz-input border text-xs"
          />
        </div>
        {seller?.bankDetails?.accountNumberMasked && (
          <div className="p-3 oz-card-alt border oz-border text-[11px] oz-muted">
            Verified Bank: <strong className="oz-text">{seller.bankDetails.bankName}</strong> · Account{' '}
            <code className="oz-text">{seller.bankDetails.accountNumberMasked}</code> (AES-256 Encrypted)
          </div>
        )}
        <button
          type="submit"
          disabled={saving}
          className="px-6 py-3 bg-[#111111] dark:bg-[#C6A15B] text-[#D4AF76] dark:text-[#111111] text-xs font-semibold uppercase tracking-[0.2em]"
        >
          {saving ? 'Saving...' : 'Save Atelier Profile'}
        </button>
      </form>

      <div className="lg:col-span-6 oz-card border oz-border p-6">
        <p className="text-[11px] uppercase tracking-[0.26em] text-[#C6A15B] font-semibold">Patron Feedback</p>
        <h2 className="font-serif text-3xl oz-text mb-5">Customer Reviews ({reviews.length})</h2>
        {reviews.length === 0 ? (
          <p className="text-xs oz-muted">No customer reviews yet.</p>
        ) : (
          <div className="space-y-4">
            {reviews.map(r => (
              <div key={r._id} className="p-4 oz-card-alt border oz-border">
                <div className="flex justify-between items-center mb-1">
                  <span className="text-xs font-semibold text-[#C6A15B]">{r.productName}</span>
                  <span className="text-[10px] oz-muted">{formatDate(r.createdAt)}</span>
                </div>
                <div className="flex items-center gap-1 mb-2">
                  {[1, 2, 3, 4, 5].map(s => (
                    <Star key={s} className={`w-3 h-3 ${s <= r.rating ? 'fill-[#C6A15B] text-[#C6A15B]' : 'text-[#E8D8B5] dark:text-white/20'}`} />
                  ))}
                  <span className="text-[11px] oz-muted ml-2">{r.buyerName}</span>
                </div>
                {r.review && <p className="text-xs oz-text">{r.review}</p>}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
