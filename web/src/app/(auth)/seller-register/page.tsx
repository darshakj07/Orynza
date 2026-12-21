'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ShieldCheck, Upload } from 'lucide-react';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { ThemeToggleButton } from '@/components/ui/ThemeToggleButton';
import { PageEnter } from '@/components/ui/LuxuryMotion';
import { useAuth } from '@/components/providers/AppProviders';
import { apiFetch } from '@/lib/api';
import { sellerRegisterSchema } from '@/lib/schemas';
import type { z } from 'zod';
import type { AuthUser } from '@/types';

type SellerRegValues = z.infer<typeof sellerRegisterSchema>;

const SPECIALTIES = [
  'Gold Jewellery',
  'Diamond Jewellery',
  'Bridal Jewellery',
  'Platinum Jewellery',
  'Silver Jewellery',
  'Gemstone Jewellery',
  'Rings',
  'Necklaces',
  'Mangalsutra'
];

export default function SellerRegisterPage() {
  const router = useRouter();
  const { setUser, notify } = useAuth();
  const [selectedSpecs, setSelectedSpecs] = useState<string[]>(['Gold Jewellery', 'Diamond Jewellery']);
  const [docs, setDocs] = useState<File[]>([]);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting }
  } = useForm<SellerRegValues>({
    resolver: zodResolver(sellerRegisterSchema),
    defaultValues: { yearsInBusiness: 5 }
  });

  const toggleSpec = (s: string) => {
    setSelectedSpecs(prev => (prev.includes(s) ? prev.filter(x => x !== s) : [...prev, s]));
  };

  const onSubmit = async (values: SellerRegValues) => {
    const fd = new FormData();
    Object.entries(values).forEach(([k, v]) => {
      if (v !== undefined && v !== null) fd.append(k, String(v));
    });
    fd.append('jewellerySpecialties', selectedSpecs.join(','));
    docs.forEach(file => fd.append('documents', file));

    try {
      const res = await apiFetch<{ success: boolean; user: AuthUser; message: string }>('/auth/register-seller', {
        method: 'POST',
        body: fd
      });
      if (res.success) {
        setUser(res.user);
        notify(res.message, 'success');
        router.push('/seller/dashboard');
      }
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : 'Seller application failed', 'error');
    }
  };

  return (
    <PageEnter>
      <div className="min-h-screen oz-page py-12 px-4">
        <div className="max-w-4xl mx-auto">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-10">
            <BrandLogo variant="auto" />
            <div className="flex items-center gap-3">
              <ThemeToggleButton showLabel />
              <Link href="/login" className="text-xs uppercase tracking-[0.2em] text-[#C6A15B] font-semibold hover:underline">
                Partner Sign In →
              </Link>
            </div>
          </div>

          <div className="oz-card border oz-border p-6 sm:p-10 shadow-sm">
            <div className="border-b oz-border pb-6 mb-8">
              <p className="inline-flex items-center gap-2 text-[11px] uppercase tracking-[0.28em] text-[#C6A15B] font-semibold mb-2">
                <ShieldCheck className="w-4 h-4" /> Jewellery House Onboarding
              </p>
              <h1 className="font-serif text-3xl sm:text-4xl oz-text font-normal">
                Apply to Sell on Orynza
              </h1>
              <p className="text-xs oz-muted mt-2 max-w-2xl leading-relaxed">
                Orynza exclusively partners with verified jewellers. Only approved seller houses can
                list jewellery; bank account numbers are AES-256 encrypted at rest and never exposed publicly.
              </p>
            </div>

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-8">
              {/* Section 1: Owner Credentials */}
              <div>
                <h2 className="text-xs uppercase tracking-[0.22em] text-[#C6A15B] font-sans font-semibold mb-4">
                  1. Authorized Representative
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[11px] oz-muted mb-1 font-medium">Full Name *</label>
                    <input {...register('name')} className="w-full px-3.5 py-2.5 oz-input border text-xs" />
                    {errors.name && <p className="text-[11px] text-rose-600 dark:text-rose-400 mt-1">{errors.name.message}</p>}
                  </div>
                  <div>
                    <label className="block text-[11px] oz-muted mb-1 font-medium">Business Email *</label>
                    <input type="email" {...register('email')} className="w-full px-3.5 py-2.5 oz-input border text-xs" />
                    {errors.email && <p className="text-[11px] text-rose-600 dark:text-rose-400 mt-1">{errors.email.message}</p>}
                  </div>
                  <div>
                    <label className="block text-[11px] oz-muted mb-1 font-medium">Phone (10 digits) *</label>
                    <input {...register('phone')} maxLength={10} className="w-full px-3.5 py-2.5 oz-input border text-xs" />
                    {errors.phone && <p className="text-[11px] text-rose-600 dark:text-rose-400 mt-1">{errors.phone.message}</p>}
                  </div>
                  <div>
                    <label className="block text-[11px] oz-muted mb-1 font-medium">Portal Password *</label>
                    <input type="password" {...register('password')} className="w-full px-3.5 py-2.5 oz-input border text-xs" />
                    {errors.password && <p className="text-[11px] text-rose-600 dark:text-rose-400 mt-1">{errors.password.message}</p>}
                  </div>
                </div>
              </div>

              {/* Section 2: Jewellery House & Tax */}
              <div>
                <h2 className="text-xs uppercase tracking-[0.22em] text-[#C6A15B] font-sans font-semibold mb-4">
                  2. Jewellery House &amp; Compliance
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[11px] oz-muted mb-1 font-medium">Jewellery House / Business Name *</label>
                    <input {...register('businessName')} placeholder="e.g. Royal Jewels Jaipur" className="w-full px-3.5 py-2.5 oz-input border text-xs" />
                    {errors.businessName && <p className="text-[11px] text-rose-600 dark:text-rose-400 mt-1">{errors.businessName.message}</p>}
                  </div>
                  <div>
                    <label className="block text-[11px] oz-muted mb-1 font-medium">Atelier Tagline</label>
                    <input {...register('tagline')} placeholder="e.g. BIS Hallmarked Bridal & Solitaire House" className="w-full px-3.5 py-2.5 oz-input border text-xs" />
                  </div>
                  <div>
                    <label className="block text-[11px] oz-muted mb-1 font-medium">GSTIN (where applicable)</label>
                    <input {...register('gstNumber')} placeholder="27AABCM8812F1Z9" className="w-full px-3.5 py-2.5 oz-input border text-xs uppercase" />
                  </div>
                  <div>
                    <label className="block text-[11px] oz-muted mb-1 font-medium">PAN Number</label>
                    <input {...register('panNumber')} placeholder="AABCM8812F" className="w-full px-3.5 py-2.5 oz-input border text-xs uppercase" />
                  </div>
                  <div>
                    <label className="block text-[11px] oz-muted mb-1 font-medium">BIS Hallmark License No.</label>
                    <input {...register('hallmarkLicenseNo')} placeholder="BIS-HM-..." className="w-full px-3.5 py-2.5 oz-input border text-xs" />
                  </div>
                  <div>
                    <label className="block text-[11px] oz-muted mb-1 font-medium">Years in Jewellery Business</label>
                    <input type="number" {...register('yearsInBusiness')} className="w-full px-3.5 py-2.5 oz-input border text-xs" />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] oz-muted mb-1 font-medium">Showroom / Registered Address *</label>
                    <input {...register('addressLine1')} className="w-full px-3.5 py-2.5 oz-input border text-xs" />
                    {errors.addressLine1 && <p className="text-[11px] text-rose-600 dark:text-rose-400 mt-1">{errors.addressLine1.message}</p>}
                  </div>
                  <div>
                    <label className="block text-[11px] oz-muted mb-1 font-medium">City *</label>
                    <input {...register('city')} className="w-full px-3.5 py-2.5 oz-input border text-xs" />
                    {errors.city && <p className="text-[11px] text-rose-600 dark:text-rose-400 mt-1">{errors.city.message}</p>}
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] oz-muted mb-1 font-medium">State *</label>
                      <input {...register('state')} className="w-full px-3.5 py-2.5 oz-input border text-xs" />
                    </div>
                    <div>
                      <label className="block text-[11px] oz-muted mb-1 font-medium">Pincode *</label>
                      <input {...register('pincode')} maxLength={6} className="w-full px-3.5 py-2.5 oz-input border text-xs" />
                    </div>
                  </div>
                </div>

                <div className="mt-4">
                  <label className="block text-[11px] oz-muted mb-2 font-medium">Jewellery Specialties</label>
                  <div className="flex flex-wrap gap-2">
                    {SPECIALTIES.map(s => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => toggleSpec(s)}
                        className={`px-3 py-1.5 text-[11px] border transition-colors ${
                          selectedSpecs.includes(s)
                            ? 'bg-[#111111] dark:bg-[#C6A15B] text-[#D4AF76] dark:text-[#111111] border-[#111111] dark:border-[#C6A15B] font-semibold'
                            : 'oz-input oz-muted hover:border-[#C6A15B]'
                        }`}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Section 3: Encrypted Bank Details & Documents */}
              <div>
                <h2 className="text-xs uppercase tracking-[0.22em] text-[#C6A15B] font-sans font-semibold mb-4">
                  3. Settlement Bank Account (AES-256 Encrypted) &amp; KYC
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[11px] oz-muted mb-1 font-medium">Account Holder Name *</label>
                    <input {...register('accountHolderName')} className="w-full px-3.5 py-2.5 oz-input border text-xs" />
                    {errors.accountHolderName && <p className="text-[11px] text-rose-600 dark:text-rose-400 mt-1">{errors.accountHolderName.message}</p>}
                  </div>
                  <div>
                    <label className="block text-[11px] oz-muted mb-1 font-medium">Bank Name *</label>
                    <input {...register('bankName')} className="w-full px-3.5 py-2.5 oz-input border text-xs" />
                    {errors.bankName && <p className="text-[11px] text-rose-600 dark:text-rose-400 mt-1">{errors.bankName.message}</p>}
                  </div>
                  <div>
                    <label className="block text-[11px] oz-muted mb-1 font-medium">Account Number *</label>
                    <input {...register('accountNumber')} className="w-full px-3.5 py-2.5 oz-input border text-xs" />
                    {errors.accountNumber && <p className="text-[11px] text-rose-600 dark:text-rose-400 mt-1">{errors.accountNumber.message}</p>}
                  </div>
                  <div>
                    <label className="block text-[11px] oz-muted mb-1 font-medium">IFSC Code *</label>
                    <input {...register('ifscCode')} className="w-full px-3.5 py-2.5 oz-input border text-xs uppercase" />
                    {errors.ifscCode && <p className="text-[11px] text-rose-600 dark:text-rose-400 mt-1">{errors.ifscCode.message}</p>}
                  </div>
                </div>

                <div className="mt-4">
                  <label className="block text-[11px] oz-muted mb-1.5 font-medium">
                    Business Verification Documents (GST / BIS License images, optional up to 3)
                  </label>
                  <label className="flex items-center gap-3 px-4 py-3 oz-input border border-dashed border-[#C6A15B]/60 cursor-pointer text-xs oz-muted">
                    <Upload className="w-4 h-4 text-[#C6A15B]" />
                    <span>{docs.length > 0 ? `${docs.length} file(s) selected` : 'Upload verification documents (JPG/PNG/WEBP)'}</span>
                    <input
                      type="file"
                      multiple
                      accept="image/*"
                      className="hidden"
                      onChange={e => setDocs(Array.from(e.target.files || []).slice(0, 3))}
                    />
                  </label>
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-4 bg-[#111111] dark:bg-[#C6A15B] hover:bg-[#C6A15B] dark:hover:bg-[#D4AF76] text-[#FAF7F0] dark:text-[#111111] hover:text-[#111111] text-xs font-semibold uppercase tracking-[0.24em] transition-colors disabled:opacity-50"
              >
                {isSubmitting ? 'Submitting Application...' : 'Submit Jewellery House Application'}
              </button>
            </form>
          </div>
        </div>
      </div>
    </PageEnter>
  );
}
