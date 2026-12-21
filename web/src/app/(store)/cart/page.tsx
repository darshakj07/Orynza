'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Trash2, ShoppingBag, ShieldCheck, ArrowRight, Truck, UserPlus, LogIn, Loader2 } from 'lucide-react';
import { apiFetch, formatINR, getAssetUrl, PLACEHOLDER_JEWEL } from '@/lib/api';
import { useAuth } from '@/components/providers/AppProviders';
import type { CartItem } from '@/types';

export default function CartPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const {
    user,
    loading: authLoading,
    guestCart,
    setCartCount,
    updateGuestCartQty,
    removeGuestCartItem,
    clearGuestCart,
    invalidateCart,
    notify
  } = useAuth();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [clearing, setClearing] = useState(false);
  const [proceeding, setProceeding] = useState(false);

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['cart'],
    queryFn: () => apiFetch<{ success: boolean; cart: { items: CartItem[] }; cartCount: number }>('/cart'),
    enabled: Boolean(user),
    staleTime: 0
  });

  const serverItems = (data?.cart?.items || []).filter(i => i.productId);
  const items = user
    ? serverItems
    : guestCart.map(g => ({
        productId: g.product,
        quantity: g.quantity
      }));

  const totalUnits = items.reduce((sum, i) => sum + i.quantity, 0);
  const subtotal = items.reduce((sum, i) => sum + i.productId.price * i.quantity, 0);

  useEffect(() => {
    if (items.length > 0) {
      const target = user ? '/checkout' : '/login?next=/checkout';
      router.prefetch(target);
      if (user) {
        queryClient.prefetchQuery({
          queryKey: ['checkout-summary'],
          queryFn: () =>
            apiFetch<{
              success: boolean;
              items: CartItem[];
              subtotal: number;
              razorpay?: { enabled: boolean };
            }>('/cart/checkout'),
          staleTime: 30_000
        });
      }
    }
  }, [items.length, user, router, queryClient]);

  const updateQty = async (productId: string, quantity: number, stock: number) => {
    if (quantity < 1) return;
    if (quantity > stock) {
      notify(`Only ${stock} available in vault stock.`, 'error');
      return;
    }
    if (!user) {
      updateGuestCartQty(productId, quantity);
      return;
    }
    setBusyId(productId);
    try {
      const res = await apiFetch<{ success: boolean; cartCount: number }>('/cart/update', {
        method: 'POST',
        body: JSON.stringify({ productId, quantity })
      });
      if (res.success) {
        setCartCount(res.cartCount);
        await refetch();
      }
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : 'Update failed', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const removeItem = async (productId: string) => {
    if (!user) {
      removeGuestCartItem(productId);
      return;
    }
    setBusyId(productId);
    try {
      const res = await apiFetch<{ success: boolean; cartCount: number }>(`/cart/remove/${productId}`, {
        method: 'POST'
      });
      if (res.success) {
        setCartCount(res.cartCount);
        notify('Piece removed from your bag', 'info');
        await refetch();
      }
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : 'Failed to remove item', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleClearBag = async () => {
    if (!user) {
      clearGuestCart();
      notify('Shopping bag cleared', 'info');
      return;
    }
    setClearing(true);
    try {
      const res = await apiFetch<{ success: boolean; cartCount: number }>('/cart', {
        method: 'DELETE'
      });
      if (res.success) {
        setCartCount(0);
        invalidateCart();
        await refetch();
        notify('Shopping bag cleared', 'info');
      }
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : 'Failed to clear bag', 'error');
    } finally {
      setClearing(false);
    }
  };

  if (authLoading || (user && isLoading)) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-16 space-y-4">
        <div className="h-10 w-56 orynza-skeleton" />
        <div className="h-40 w-full orynza-skeleton" />
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 lg:py-16">
      <div className="border-b oz-border pb-5 sm:pb-6 mb-7 sm:mb-10 flex flex-wrap items-end justify-between gap-3 sm:gap-4">
        <div>
          <p className="text-[10.5px] sm:text-[11px] uppercase tracking-[0.24em] sm:tracking-[0.28em] text-[#C6A15B] font-semibold mb-1">
            Private Selection
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl oz-text">
            Shopping Bag ({totalUnits})
          </h1>
        </div>
        <div className="flex items-center gap-4 sm:gap-5">
          {items.length > 0 && (
            <button
              type="button"
              disabled={clearing}
              onClick={handleClearBag}
              className="text-xs uppercase tracking-[0.16em] text-rose-600 dark:text-rose-400 hover:underline disabled:opacity-50"
            >
              {clearing ? 'Clearing...' : 'Clear Bag'}
            </button>
          )}
          <Link
            href="/jewellery"
            className="text-xs uppercase tracking-[0.16em] sm:tracking-[0.18em] oz-muted hover:text-[#C6A15B] transition-colors"
          >
            Continue Exploring →
          </Link>
        </div>
      </div>

      {items.length === 0 ? (
        <div className="oz-card border oz-border p-8 sm:p-14 lg:p-16 text-center">
          <ShoppingBag className="w-10 h-10 text-[#C6A15B]/75 mx-auto mb-4" />
          <h2 className="font-serif text-2xl oz-text mb-2">Your Shopping Bag is Empty</h2>
          <p className="text-xs oz-muted mb-7 max-w-md mx-auto">
            Explore certified 22K gold, GIA solitaire diamonds, and heirloom bridal creations crafted by verified houses.
          </p>
          <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center justify-center gap-3">
            <Link
              href="/jewellery"
              className="inline-flex justify-center px-8 py-3.5 bg-[#111111] dark:bg-[#C6A15B] text-[#D4AF76] dark:text-[#111111] text-xs uppercase tracking-[0.2em] font-semibold"
            >
              Explore Collection
            </Link>
            {!user && (
              <>
                <Link
                  href="/login?next=/cart"
                  className="inline-flex items-center justify-center gap-1.5 px-6 py-3.5 border border-[#C6A15B] oz-text hover:bg-[#C6A15B]/15 text-xs uppercase tracking-[0.18em] font-semibold"
                >
                  <LogIn className="w-3.5 h-3.5" /> Sign In
                </Link>
                <Link
                  href="/register?next=/cart"
                  className="inline-flex items-center justify-center gap-1.5 px-6 py-3.5 border oz-border oz-muted hover:text-[#C6A15B] text-xs uppercase tracking-[0.18em] font-semibold"
                >
                  <UserPlus className="w-3.5 h-3.5" /> Create Buyer Account
                </Link>
              </>
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8">
          <div className="lg:col-span-8 space-y-3.5 sm:space-y-4">
            {!user && (
              <div className="oz-card-alt border border-[#C6A15B]/55 p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                <p className="oz-text">
                  Shopping as a guest — your selected pieces will sync automatically when you sign in or create a buyer account.
                </p>
                <div className="flex items-center gap-3">
                  <Link href="/login?next=/checkout" className="text-[#C6A15B] font-semibold hover:underline">
                    Sign In
                  </Link>
                  <span className="oz-muted">·</span>
                  <Link href="/register?next=/checkout" className="text-[#C6A15B] font-semibold hover:underline">
                    Register
                  </Link>
                </div>
              </div>
            )}

            {items.map(item => {
              const p = item.productId;
              return (
                <div
                  key={p._id}
                  className="oz-card border oz-border p-4 sm:p-5 flex flex-row gap-3.5 sm:gap-5 items-start sm:items-center"
                >
                  <Link
                    href={`/products/${p.slug || p._id}`}
                    className="w-20 h-24 sm:w-24 sm:h-28 oz-card-alt border oz-border shrink-0 overflow-hidden"
                  >
                    <img
                      src={getAssetUrl(p.images?.[0])}
                      alt={p.name}
                      className="w-full h-full object-cover"
                      onError={e => {
                        e.currentTarget.src = PLACEHOLDER_JEWEL;
                      }}
                    />
                  </Link>

                  <div className="flex-1 min-w-0">
                    <p className="text-[10px] uppercase tracking-[0.18em] text-[#C6A15B] font-semibold truncate">
                      {p.seller?.businessName || 'Verified House'}
                    </p>
                    <Link href={`/products/${p.slug || p._id}`}>
                      <h3 className="font-serif text-lg sm:text-xl oz-text hover:text-[#C6A15B] transition-colors leading-snug">
                        {p.name}
                      </h3>
                    </Link>
                    <p className="text-[11px] sm:text-xs oz-muted mt-0.5 sm:mt-1">
                      {p.metalType}
                      {p.purity && p.purity !== 'N/A' ? ` · ${p.purity}` : ''} · {formatINR(p.price)} each
                    </p>

                    <div className="flex flex-wrap items-center justify-between gap-3 mt-3 sm:mt-4">
                      <div className="flex items-center gap-3 sm:gap-4">
                        <div className="inline-flex items-center border oz-border oz-page">
                          <button
                            type="button"
                            disabled={busyId === p._id || item.quantity <= 1}
                            onClick={() => updateQty(p._id, item.quantity - 1, p.stock)}
                            aria-label="Decrease quantity"
                            className="px-2.5 sm:px-3 py-1 text-xs oz-text hover:bg-[#C6A15B]/15 disabled:opacity-40"
                          >
                            −
                          </button>
                          <span className="px-2.5 sm:px-3 py-1 text-xs font-semibold oz-text">{item.quantity}</span>
                          <button
                            type="button"
                            disabled={busyId === p._id || item.quantity >= p.stock}
                            onClick={() => updateQty(p._id, item.quantity + 1, p.stock)}
                            aria-label="Increase quantity"
                            className="px-2.5 sm:px-3 py-1 text-xs oz-text hover:bg-[#C6A15B]/15 disabled:opacity-40"
                          >
                            +
                          </button>
                        </div>
                        <button
                          type="button"
                          disabled={busyId === p._id}
                          onClick={() => removeItem(p._id)}
                          className="inline-flex items-center gap-1 text-[11px] uppercase tracking-[0.12em] text-rose-600 dark:text-rose-400 hover:underline"
                        >
                          <Trash2 className="w-3.5 h-3.5" /> Remove
                        </button>
                      </div>

                      <p className="sm:hidden text-base font-semibold oz-text">
                        {formatINR(p.price * item.quantity)}
                      </p>
                    </div>
                  </div>

                  <div className="hidden sm:block text-right shrink-0">
                    <p className="text-lg font-semibold oz-text">{formatINR(p.price * item.quantity)}</p>
                  </div>
                </div>
              );
            })}
          </div>

          <aside className="lg:col-span-4">
            <div className="oz-card border border-[#C6A15B]/45 p-5 sm:p-7 lg:sticky lg:top-28">
              <h2 className="font-serif text-2xl oz-text pb-4 mb-5 border-b oz-border">Order Summary</h2>
              <div className="space-y-3 text-xs">
                <div className="flex justify-between oz-muted">
                  <span>Subtotal ({totalUnits} {totalUnits === 1 ? 'item' : 'items'})</span>
                  <span className="oz-text font-medium">{formatINR(subtotal)}</span>
                </div>
                <div className="flex justify-between oz-muted">
                  <span>Insured Vault Logistics</span>
                  <span className="text-[#C6A15B] font-medium">Complimentary</span>
                </div>
                <div className="flex justify-between oz-muted">
                  <span>Certification &amp; Hallmarking</span>
                  <span className="text-[#C6A15B] font-medium">Included</span>
                </div>
              </div>

              <div className="border-t oz-border mt-5 pt-5 flex items-baseline justify-between mb-6">
                <span className="text-xs uppercase tracking-[0.2em] oz-muted font-semibold">Total</span>
                <span className="font-serif text-3xl text-[#C6A15B]">{formatINR(subtotal)}</span>
              </div>

              {user ? (
                <Link
                  href="/checkout"
                  prefetch={true}
                  onClick={() => setProceeding(true)}
                  className="w-full py-4 bg-[#111111] dark:bg-[#C6A15B] hover:bg-[#C6A15B] dark:hover:bg-[#D4AF76] text-[#FAF7F0] dark:text-[#111111] hover:text-[#111111] text-xs font-semibold uppercase tracking-[0.22em] flex items-center justify-center gap-2 transition-colors"
                >
                  {proceeding ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" /> Opening Checkout...
                    </>
                  ) : (
                    <>
                      Proceed to Checkout <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </Link>
              ) : (
                <div className="space-y-2.5">
                  <Link
                    href="/login?next=/checkout"
                    className="w-full py-4 bg-[#111111] dark:bg-[#C6A15B] hover:bg-[#C6A15B] dark:hover:bg-[#D4AF76] text-[#FAF7F0] dark:text-[#111111] hover:text-[#111111] text-xs font-semibold uppercase tracking-[0.2em] flex items-center justify-center gap-2 transition-colors"
                  >
                    Sign In to Checkout <ArrowRight className="w-4 h-4" />
                  </Link>
                  <Link
                    href="/register?next=/checkout"
                    className="w-full py-3.5 border border-[#C6A15B] oz-text hover:bg-[#C6A15B]/15 text-xs font-semibold uppercase tracking-[0.18em] flex items-center justify-center gap-2 transition-colors"
                  >
                    <UserPlus className="w-3.5 h-3.5" /> Create Buyer Account
                  </Link>
                </div>
              )}

              <div className="mt-6 space-y-2 text-[11px] oz-muted">
                <p className="flex items-center gap-2">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#C6A15B]" />
                  Tamper-evident sealed luxury packaging
                </p>
                <p className="flex items-center gap-2">
                  <Truck className="w-3.5 h-3.5 text-[#C6A15B]" />
                  100% transit insurance until signed delivery
                </p>
              </div>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
