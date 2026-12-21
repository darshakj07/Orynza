'use client';

import { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff, ArrowRight, ShoppingBag, ShieldCheck, AlertCircle } from 'lucide-react';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { ThemeToggleButton } from '@/components/ui/ThemeToggleButton';
import { PageEnter } from '@/components/ui/LuxuryMotion';
import { useAuth } from '@/components/providers/AppProviders';
import { buyerRegisterSchema } from '@/lib/schemas';
import type { z } from 'zod';

type RegisterValues = z.infer<typeof buyerRegisterSchema>;

function getSafeNext(raw: string | null): string | null {
  if (!raw) return null;
  if (raw.startsWith('/') && !raw.startsWith('//')) return raw;
  return null;
}

function BuyerRegisterContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextUrl = getSafeNext(searchParams.get('next'));
  const { registerBuyer, guestCart } = useAuth();
  const [showPwd, setShowPwd] = useState(false);
  const [serverError, setServerError] = useState('');

  useEffect(() => {
    router.prefetch(nextUrl || '/jewellery');
    router.prefetch('/checkout');
  }, [router, nextUrl]);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting }
  } = useForm<RegisterValues>({
    resolver: zodResolver(buyerRegisterSchema)
  });

  const onSubmit = async (values: RegisterValues) => {
    setServerError('');
    const res = await registerBuyer({
      name: values.name,
      email: values.email,
      phone: values.phone,
      password: values.password
    });
    if (res.success) {
      router.push(nextUrl || '/jewellery');
    } else if (res.message) {
      setServerError(res.message);
    }
  };

  const guestCount = guestCart.reduce((acc, i) => acc + i.quantity, 0);
  const loginHref = nextUrl ? `/login?next=${encodeURIComponent(nextUrl)}` : '/login';

  return (
    <PageEnter>
      <div className="min-h-screen oz-page flex items-center justify-center px-4 pt-16 pb-10 sm:py-12 relative">
        <div className="absolute top-4 right-4 sm:top-5 sm:right-5">
          <ThemeToggleButton showLabel />
        </div>

        <div className="w-full max-w-md oz-card border oz-border p-6 sm:p-10 shadow-sm">
          <div className="mb-7 flex justify-center">
            <BrandLogo variant="auto" />
          </div>

          <p className="text-[11px] uppercase tracking-[0.28em] text-[#C6A15B] font-semibold text-center mb-1">
            Private Client Enrollment
          </p>
          <h1 className="font-serif text-3xl text-center oz-text mb-2">Create Buyer Account</h1>
          <p className="text-xs oz-muted text-center mb-6">
            Enjoy insured vault shipping, saved addresses, wishlist curation, and live order tracking.
          </p>

          {guestCount > 0 && (
            <div className="mb-5 p-3.5 oz-card-alt border border-[#C6A15B]/55 flex items-center gap-3 text-xs">
              <ShoppingBag className="w-4 h-4 text-[#C6A15B] shrink-0" />
              <p className="oz-text leading-relaxed">
                <strong>{guestCount}</strong> {guestCount === 1 ? 'piece' : 'pieces'} in your bag will automatically
                sync to your new account.
              </p>
            </div>
          )}

          {serverError && (
            <div className="mb-5 p-3.5 border border-rose-500/40 bg-rose-500/10 flex items-center gap-2.5 text-xs text-rose-700 dark:text-rose-300">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{serverError}</span>
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div>
              <label className="block text-[11px] uppercase tracking-[0.16em] oz-muted font-semibold mb-1">
                Full Name
              </label>
              <input
                autoComplete="name"
                placeholder="e.g. Ananya Sharma"
                {...register('name')}
                className="w-full px-3.5 py-2.5 oz-input border text-sm"
              />
              {errors.name && <p className="text-xs text-rose-600 dark:text-rose-400 mt-1">{errors.name.message}</p>}
            </div>

            <div>
              <label className="block text-[11px] uppercase tracking-[0.16em] oz-muted font-semibold mb-1">
                Email Address
              </label>
              <input
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                {...register('email')}
                className="w-full px-3.5 py-2.5 oz-input border text-sm"
              />
              {errors.email && <p className="text-xs text-rose-600 dark:text-rose-400 mt-1">{errors.email.message}</p>}
            </div>

            <div>
              <label className="block text-[11px] uppercase tracking-[0.16em] oz-muted font-semibold mb-1">
                Mobile Number (10 digits)
              </label>
              <input
                type="tel"
                inputMode="numeric"
                autoComplete="tel"
                placeholder="9876543210"
                {...register('phone')}
                maxLength={10}
                className="w-full px-3.5 py-2.5 oz-input border text-sm"
              />
              {errors.phone && <p className="text-xs text-rose-600 dark:text-rose-400 mt-1">{errors.phone.message}</p>}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] uppercase tracking-[0.16em] oz-muted font-semibold mb-1">
                  Password
                </label>
                <div className="relative">
                  <input
                    type={showPwd ? 'text' : 'password'}
                    autoComplete="new-password"
                    placeholder="Min 6 chars"
                    {...register('password')}
                    className="w-full px-3.5 py-2.5 pr-9 oz-input border text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPwd(v => !v)}
                    aria-label="Toggle password visibility"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 oz-muted"
                  >
                    {showPwd ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>
                {errors.password && (
                  <p className="text-xs text-rose-600 dark:text-rose-400 mt-1">{errors.password.message}</p>
                )}
              </div>
              <div>
                <label className="block text-[11px] uppercase tracking-[0.16em] oz-muted font-semibold mb-1">
                  Confirm
                </label>
                <input
                  type={showPwd ? 'text' : 'password'}
                  autoComplete="new-password"
                  placeholder="Repeat password"
                  {...register('confirmPassword')}
                  className="w-full px-3.5 py-2.5 oz-input border text-sm"
                />
                {errors.confirmPassword && (
                  <p className="text-xs text-rose-600 dark:text-rose-400 mt-1">{errors.confirmPassword.message}</p>
                )}
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-3.5 bg-[#111111] dark:bg-[#C6A15B] hover:bg-[#C6A15B] dark:hover:bg-[#D4AF76] text-[#FAF7F0] dark:text-[#111111] hover:text-[#111111] text-xs font-semibold uppercase tracking-[0.22em] transition-colors mt-2 flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {isSubmitting ? 'Creating Account...' : 'Create Account & Start Shopping'}
              <ArrowRight className="w-4 h-4" />
            </button>

            <p className="flex items-center justify-center gap-1.5 text-[11px] oz-muted pt-1">
              <ShieldCheck className="w-3.5 h-3.5 text-[#C6A15B]" />
              100% BIS Hallmarked &amp; Insured Vault Protection
            </p>
          </form>

          <div className="mt-6 pt-5 border-t oz-border text-center text-xs oz-muted space-y-2">
            <p>
              Already registered?{' '}
              <Link href={loginHref} className="text-[#C6A15B] font-semibold hover:underline">
                Sign In
              </Link>
            </p>
            <p>
              Looking to sell jewellery?{' '}
              <Link href="/seller-register" className="oz-text font-semibold underline hover:text-[#C6A15B]">
                Apply as a Verified Seller House
              </Link>
            </p>
          </div>
        </div>
      </div>
    </PageEnter>
  );
}

export default function BuyerRegisterPage() {
  return (
    <Suspense fallback={<div className="min-h-screen oz-page" />}>
      <BuyerRegisterContent />
    </Suspense>
  );
}
