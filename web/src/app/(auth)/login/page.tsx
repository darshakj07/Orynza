'use client';

import { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff, ArrowRight, ShoppingBag, AlertCircle } from 'lucide-react';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { ThemeToggleButton } from '@/components/ui/ThemeToggleButton';
import { PageEnter } from '@/components/ui/LuxuryMotion';
import { useAuth } from '@/components/providers/AppProviders';
import { apiFetch } from '@/lib/api';
import { loginSchema } from '@/lib/schemas';
import type { z } from 'zod';

type LoginValues = z.infer<typeof loginSchema>;

function getSafeNext(raw: string | null): string | null {
  if (!raw) return null;
  if (raw.startsWith('/') && !raw.startsWith('//')) return raw;
  return null;
}

function LoginFormContent() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const searchParams = useSearchParams();
  const nextUrl = getSafeNext(searchParams.get('next'));
  const { login, guestCart } = useAuth();
  const [showPwd, setShowPwd] = useState(false);
  const [serverError, setServerError] = useState('');

  useEffect(() => {
    const routes = [
      nextUrl || '/jewellery',
      '/cart',
      '/admin/dashboard',
      '/seller/dashboard',
      '/sub-admin/dashboard'
    ];
    const t = setTimeout(() => {
      routes.forEach(r => router.prefetch(r));
    }, 150);
    return () => clearTimeout(t);
  }, [router, nextUrl]);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting }
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema)
  });

  const onSubmit = async (values: LoginValues) => {
    setServerError('');
    const res = await login(values.email, values.password);
    if (res.success && res.user) {
      const role = res.user.role;
      if (role === 'buyer' && nextUrl) {
        router.replace(nextUrl);
      } else if (role === 'superadmin' || role === 'admin') {
        void queryClient.prefetchQuery({
          queryKey: ['admin-dashboard'],
          queryFn: () => apiFetch('/admin/dashboard')
        });
        router.replace('/admin/dashboard');
      } else if (role === 'subadmin') {
        router.replace('/sub-admin/dashboard');
      } else if (role === 'seller') {
        void queryClient.prefetchQuery({
          queryKey: ['seller-overview'],
          queryFn: () => apiFetch('/seller/overview')
        });
        router.replace('/seller/dashboard');
      } else {
        router.replace(nextUrl || '/jewellery');
      }
    } else if (res.message) {
      setServerError(res.message);
    }
  };

  const guestCount = guestCart.reduce((acc, i) => acc + i.quantity, 0);
  const registerHref = nextUrl ? `/register?next=${encodeURIComponent(nextUrl)}` : '/register';

  return (
    <PageEnter>
      <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 oz-page relative">
        <div className="absolute top-5 right-5 z-20">
          <ThemeToggleButton showLabel />
        </div>

        {/* Left Editorial Visual */}
        <div className="hidden lg:block lg:col-span-6 relative bg-[#111111]">
          <img
            src="/images/jewellery/bridal-collection.jpg"
            alt="Orynza Fine Jewellery"
            className="w-full h-full object-cover opacity-80"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#111111] via-[#111111]/40 to-transparent" />
          <div className="absolute top-10 left-10">
            <BrandLogo variant="light" />
          </div>
          <div className="absolute bottom-12 left-10 right-10 text-[#FAF7F0]">
            <p className="text-[11px] uppercase tracking-[0.3em] text-[#D4AF76] mb-3">Maison Orynza</p>
            <h2 className="font-serif text-4xl leading-tight font-normal">
              Timeless Craftsmanship, Transparent Provenance.
            </h2>
          </div>
        </div>

        {/* Right Form */}
        <div className="lg:col-span-6 flex items-center justify-center px-4 py-16 sm:p-12">
          <div className="w-full max-w-md">
            <div className="lg:hidden mb-7">
              <BrandLogo variant="auto" />
            </div>

            <p className="text-[11px] uppercase tracking-[0.26em] sm:tracking-[0.3em] text-[#C6A15B] font-semibold mb-2">
              Client &amp; Partner Access
            </p>
            <h1 className="font-serif text-3xl sm:text-4xl oz-text font-normal mb-2">Sign In to Orynza</h1>
            <p className="text-xs oz-muted mb-6">
              Access your buyer vault, jewellery house atelier, or administrative console.
            </p>

            {guestCount > 0 && (
              <div className="mb-5 p-3.5 oz-card-alt border border-[#C6A15B]/55 flex items-center gap-3 text-xs">
                <ShoppingBag className="w-4 h-4 text-[#C6A15B] shrink-0" />
                <p className="oz-text leading-relaxed">
                  <strong>{guestCount}</strong> {guestCount === 1 ? 'piece is' : 'pieces are'} waiting in your bag — sign
                  in to transfer {guestCount === 1 ? 'it' : 'them'} seamlessly to insured checkout.
                </p>
              </div>
            )}

            {serverError && (
              <div className="mb-5 p-3.5 border border-rose-500/40 bg-rose-500/10 flex items-center gap-2.5 text-xs text-rose-700 dark:text-rose-300">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{serverError}</span>
              </div>
            )}

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
              <div>
                <label className="block text-[11px] uppercase tracking-[0.18em] oz-muted font-semibold mb-1.5">
                  Email Address
                </label>
                <input
                  type="email"
                  autoComplete="email"
                  {...register('email')}
                  placeholder="you@example.com"
                  className="w-full px-4 py-3 oz-input border text-sm"
                />
                {errors.email && <p className="text-xs text-rose-600 dark:text-rose-400 mt-1">{errors.email.message}</p>}
              </div>

              <div>
                <label className="block text-[11px] uppercase tracking-[0.18em] oz-muted font-semibold mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <input
                    type={showPwd ? 'text' : 'password'}
                    autoComplete="current-password"
                    {...register('password')}
                    placeholder="Enter your password"
                    className="w-full px-4 py-3 pr-11 oz-input border text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPwd(v => !v)}
                    aria-label="Toggle password visibility"
                    className="absolute right-3 top-1/2 -translate-y-1/2 oz-muted"
                  >
                    {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {errors.password && (
                  <p className="text-xs text-rose-600 dark:text-rose-400 mt-1">{errors.password.message}</p>
                )}
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-4 bg-[#111111] dark:bg-[#C6A15B] hover:bg-[#C6A15B] dark:hover:bg-[#D4AF76] text-[#FAF7F0] dark:text-[#111111] hover:text-[#111111] text-xs font-semibold uppercase tracking-[0.22em] flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
              >
                {isSubmitting ? 'Authenticating...' : 'Sign In'}
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>

            <div className="mt-8 pt-6 border-t oz-border space-y-3 text-xs text-center oz-muted">
              <p>
                New to Orynza?{' '}
                <Link href={registerHref} className="text-[#C6A15B] font-semibold hover:underline">
                  Create a Buyer Account
                </Link>
              </p>
              <p>
                Are you a certified jeweller?{' '}
                <Link href="/seller-register" className="oz-text font-semibold underline hover:text-[#C6A15B]">
                  Register Your Jewellery House
                </Link>
              </p>
            </div>
          </div>
        </div>
      </div>
    </PageEnter>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen oz-page" />}>
      <LoginFormContent />
    </Suspense>
  );
}
