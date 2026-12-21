'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ShieldCheck, Lock, CreditCard, Truck, MapPin, Check, Loader2 } from 'lucide-react';
import { useAuth } from '@/components/providers/AppProviders';
import { apiFetch, formatINR, getAssetUrl, PLACEHOLDER_JEWEL } from '@/lib/api';
import { checkoutSchema } from '@/lib/schemas';
import type { z } from 'zod';
import type { Address, CartItem } from '@/types';

type CheckoutValues = z.infer<typeof checkoutSchema>;

interface CheckoutSummaryResponse {
  success: boolean;
  items: CartItem[];
  subtotal: number;
  razorpay?: { enabled: boolean };
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
}

function loadRazorpayScript(): Promise<boolean> {
  return new Promise(resolve => {
    if (typeof window === 'undefined') return resolve(false);
    if (window.Razorpay) return resolve(true);
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export default function CheckoutPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user, loading: authLoading, setCartCount, invalidateCart, invalidateOrders, refreshUser, notify } = useAuth();
  const [selectedAddressId, setSelectedAddressId] = useState<string | null>(null);
  const [saveAddress, setSaveAddress] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Instant seed from already-cached shopping bag (0ms render, zero blank skeleton wait!)
  const cachedCart = queryClient.getQueryData<{ success: boolean; cart: { items: CartItem[] } }>(['cart']);
  const cachedItems = (cachedCart?.cart?.items || []).filter(i => i.productId);
  const cachedSubtotal = cachedItems.reduce((sum, i) => sum + i.productId.price * i.quantity, 0);

  const {
    data: checkoutData,
    isLoading: loadingCheckout,
    isError: checkoutError
  } = useQuery({
    queryKey: ['checkout-summary'],
    queryFn: () => apiFetch<CheckoutSummaryResponse>('/cart/checkout'),
    enabled: Boolean(user),
    staleTime: 15_000,
    placeholderData:
      cachedItems.length > 0
        ? {
            success: true,
            items: cachedItems,
            subtotal: cachedSubtotal,
            razorpay: { enabled: false }
          }
        : undefined
  });

  const items = checkoutData?.items || cachedItems;
  const subtotal = checkoutData?.subtotal ?? cachedSubtotal;
  const razorpayEnabled = Boolean(checkoutData?.razorpay?.enabled);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors }
  } = useForm<CheckoutValues>({
    resolver: zodResolver(checkoutSchema),
    defaultValues: {
      paymentMethod: 'COD',
      phone: ''
    }
  });

  const selectedPayment = watch('paymentMethod');

  const applySavedAddress = (addr: Address) => {
    setSelectedAddressId(addr._id);
    setValue('flatNo', addr.line1);
    setValue('street', addr.line2 || addr.label || 'Main Street');
    setValue('area', addr.city);
    setValue('city', addr.city);
    setValue('state', addr.state);
    setValue('pincode', addr.pincode);
    setValue('phone', addr.phone);
    setSaveAddress(false);
  };

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      router.replace('/login?next=/checkout');
      return;
    }
    setValue('phone', user.phone || '');
    const defaultAddr = user.addresses?.find(a => a.isDefault) || user.addresses?.[0];
    if (defaultAddr) {
      applySavedAddress(defaultAddr);
    }
    router.prefetch('/account?tab=orders&placed=1');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?._id, authLoading, router]);

  useEffect(() => {
    if (checkoutError && cachedItems.length === 0) {
      notify('Your shopping bag is empty', 'error');
      router.replace('/cart');
    }
  }, [checkoutError, cachedItems.length, notify, router]);

  const completeCheckoutOrder = async (
    values: CheckoutValues,
    paymentExtras?: { razorpayOrderId?: string; razorpayPaymentId?: string }
  ) => {
    const address = `${values.flatNo}, ${values.street}, ${values.area}, ${values.city}, ${values.state} - ${values.pincode}`;
    const res = await apiFetch<{ success: boolean; message: string }>('/cart/checkout', {
      method: 'POST',
      body: JSON.stringify({
        address,
        phone: values.phone,
        paymentMethod: values.paymentMethod,
        razorpayOrderId: paymentExtras?.razorpayOrderId || '',
        razorpayPaymentId: paymentExtras?.razorpayPaymentId || '',
        saveAddress,
        addressMeta: saveAddress
          ? {
              label: 'Delivery',
              fullName: user?.name || 'Client',
              line1: values.flatNo,
              line2: `${values.street}, ${values.area}`,
              city: values.city,
              state: values.state,
              pincode: values.pincode
            }
          : null
      })
    });
    if (res.success) {
      setCartCount(0);
      queryClient.removeQueries({ queryKey: ['checkout-summary'] });
      invalidateCart();
      invalidateOrders();
      if (saveAddress) void refreshUser();
      notify(res.message, 'success');
      router.push('/account?tab=orders&placed=1');
    }
  };

  const onSubmit = async (values: CheckoutValues) => {
    setSubmitting(true);
    try {
      if (values.paymentMethod === 'Razorpay' && razorpayEnabled) {
        const loaded = await loadRazorpayScript();
        if (!loaded || !window.Razorpay) {
          notify('Unable to load Razorpay gateway. Please try Cash on Insured Delivery.', 'error');
          setSubmitting(false);
          return;
        }
        const orderRes = await apiFetch<{
          success: boolean;
          order: { id: string; amount: number; currency: string };
          keyId: string;
        }>('/orders/razorpay/create', {
          method: 'POST',
          body: JSON.stringify({ amount: subtotal })
        });
        if (!orderRes.success) throw new Error('Could not initialize payment');

        const rzp = new window.Razorpay({
          key: orderRes.keyId,
          amount: orderRes.order.amount,
          currency: orderRes.order.currency || 'INR',
          name: 'Orynza Fine Jewellery',
          description: 'Insured Vault Jewellery Acquisition',
          order_id: orderRes.order.id,
          prefill: {
            name: user?.name || '',
            email: user?.email || '',
            contact: values.phone
          },
          theme: { color: '#C6A15B' },
          modal: {
            ondismiss: () => setSubmitting(false)
          },
          handler: async (response: {
            razorpay_order_id: string;
            razorpay_payment_id: string;
            razorpay_signature: string;
          }) => {
            try {
              await apiFetch('/orders/razorpay/verify', {
                method: 'POST',
                body: JSON.stringify(response)
              });
              await completeCheckoutOrder(values, {
                razorpayOrderId: response.razorpay_order_id,
                razorpayPaymentId: response.razorpay_payment_id
              });
            } catch (err: unknown) {
              notify(err instanceof Error ? err.message : 'Payment verification failed', 'error');
            } finally {
              setSubmitting(false);
            }
          }
        });
        rzp.open();
        return;
      }

      await completeCheckoutOrder(values);
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : 'Checkout failed', 'error');
    } finally {
      if (values.paymentMethod !== 'Razorpay') setSubmitting(false);
    }
  };

  if (authLoading || (loadingCheckout && items.length === 0)) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-16">
        <div className="h-96 orynza-skeleton" />
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 lg:py-16">
      <div className="border-b oz-border pb-5 sm:pb-6 mb-7 sm:mb-10">
        <p className="text-[10.5px] sm:text-[11px] uppercase tracking-[0.24em] sm:tracking-[0.28em] text-[#C6A15B] font-semibold mb-1">
          Insured Vault Checkout
        </p>
        <h1 className="font-serif text-3xl sm:text-4xl oz-text">Delivery &amp; Payment</h1>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="grid grid-cols-1 lg:grid-cols-12 gap-7 sm:gap-10">
        <div className="lg:col-span-7 space-y-6 sm:space-y-8">
          {/* Saved Addresses Selector */}
          {user?.addresses && user.addresses.length > 0 && (
            <div className="oz-card border oz-border p-4 sm:p-6">
              <h2 className="font-serif text-xl oz-text mb-4 flex items-center gap-2">
                <MapPin className="w-4 h-4 text-[#C6A15B] shrink-0" /> Select Saved Delivery Address
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {user.addresses.map(addr => {
                  const active = selectedAddressId === addr._id;
                  return (
                    <button
                      key={addr._id}
                      type="button"
                      onClick={() => applySavedAddress(addr)}
                      className={`text-left p-3.5 border transition-colors ${
                        active ? 'border-[#C6A15B] oz-card-alt' : 'oz-border hover:border-[#C6A15B]/60'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="px-2 py-0.5 bg-[#111111] dark:bg-[#C6A15B] text-[#D4AF76] dark:text-[#111111] text-[9.5px] uppercase tracking-widest font-semibold">
                          {addr.label}
                        </span>
                        {active && <Check className="w-3.5 h-3.5 text-[#C6A15B]" />}
                      </div>
                      <p className="text-xs font-semibold oz-text">{addr.fullName}</p>
                      <p className="text-[11px] oz-muted line-clamp-2 mt-0.5">
                        {addr.line1}, {addr.city}, {addr.state} – {addr.pincode}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Shipping Address */}
          <div className="oz-card border oz-border p-4 sm:p-6 lg:p-8">
            <h2 className="font-serif text-2xl oz-text mb-5 flex items-center gap-2">
              <Truck className="w-5 h-5 text-[#C6A15B]" /> Insured Delivery Address
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[11px] uppercase tracking-[0.16em] oz-muted font-semibold mb-1.5">
                  House / Flat No *
                </label>
                <input
                  {...register('flatNo')}
                  className="w-full px-3.5 py-2.5 oz-input border text-xs"
                  placeholder="e.g. Villa 14 / Apt 402"
                />
                {errors.flatNo && (
                  <p className="text-[11px] text-rose-600 dark:text-rose-400 mt-1">{errors.flatNo.message}</p>
                )}
              </div>

              <div>
                <label className="block text-[11px] uppercase tracking-[0.16em] oz-muted font-semibold mb-1.5">
                  Street / Building *
                </label>
                <input
                  {...register('street')}
                  className="w-full px-3.5 py-2.5 oz-input border text-xs"
                  placeholder="Street or enclave name"
                />
                {errors.street && (
                  <p className="text-[11px] text-rose-600 dark:text-rose-400 mt-1">{errors.street.message}</p>
                )}
              </div>

              <div>
                <label className="block text-[11px] uppercase tracking-[0.16em] oz-muted font-semibold mb-1.5">
                  Area / Landmark *
                </label>
                <input {...register('area')} className="w-full px-3.5 py-2.5 oz-input border text-xs" />
                {errors.area && (
                  <p className="text-[11px] text-rose-600 dark:text-rose-400 mt-1">{errors.area.message}</p>
                )}
              </div>

              <div>
                <label className="block text-[11px] uppercase tracking-[0.16em] oz-muted font-semibold mb-1.5">
                  City *
                </label>
                <input {...register('city')} className="w-full px-3.5 py-2.5 oz-input border text-xs" />
                {errors.city && (
                  <p className="text-[11px] text-rose-600 dark:text-rose-400 mt-1">{errors.city.message}</p>
                )}
              </div>

              <div>
                <label className="block text-[11px] uppercase tracking-[0.16em] oz-muted font-semibold mb-1.5">
                  State *
                </label>
                <input {...register('state')} className="w-full px-3.5 py-2.5 oz-input border text-xs" />
                {errors.state && (
                  <p className="text-[11px] text-rose-600 dark:text-rose-400 mt-1">{errors.state.message}</p>
                )}
              </div>

              <div>
                <label className="block text-[11px] uppercase tracking-[0.16em] oz-muted font-semibold mb-1.5">
                  Pincode (6 digits) *
                </label>
                <input
                  {...register('pincode')}
                  maxLength={6}
                  className="w-full px-3.5 py-2.5 oz-input border text-xs"
                />
                {errors.pincode && (
                  <p className="text-[11px] text-rose-600 dark:text-rose-400 mt-1">{errors.pincode.message}</p>
                )}
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[11px] uppercase tracking-[0.16em] oz-muted font-semibold mb-1.5">
                  Recipient Mobile Number (10 digits) *
                </label>
                <input
                  {...register('phone')}
                  maxLength={10}
                  className="w-full px-3.5 py-2.5 oz-input border text-xs"
                />
                {errors.phone && (
                  <p className="text-[11px] text-rose-600 dark:text-rose-400 mt-1">{errors.phone.message}</p>
                )}
              </div>
            </div>

            <label className="mt-4 inline-flex items-center gap-2 text-xs oz-muted cursor-pointer select-none">
              <input
                type="checkbox"
                checked={saveAddress}
                onChange={e => setSaveAddress(e.target.checked)}
                className="accent-[#C6A15B]"
              />
              Save this delivery address to my Orynza account for future orders
            </label>
          </div>

          {/* Payment Method */}
          <div className="oz-card border oz-border p-6 sm:p-8">
            <h2 className="font-serif text-2xl oz-text mb-5 flex items-center gap-2">
              <CreditCard className="w-5 h-5 text-[#C6A15B]" /> Payment Option
            </h2>
            <div className="space-y-3">
              <label
                className={`flex items-start gap-3 p-4 border cursor-pointer transition-colors ${
                  selectedPayment === 'COD' ? 'border-[#C6A15B] oz-card-alt' : 'oz-border'
                }`}
              >
                <input type="radio" value="COD" {...register('paymentMethod')} className="mt-1 accent-[#C6A15B]" />
                <div>
                  <p className="text-xs font-semibold oz-text">
                    Pay on Insured Vault Delivery (COD / Verified Handover)
                  </p>
                  <p className="text-[11px] oz-muted mt-0.5">
                    Inspect outer tamper seal and complete payment upon secured delivery.
                  </p>
                </div>
              </label>

              <label
                className={`flex items-start gap-3 p-4 border transition-colors ${
                  razorpayEnabled ? 'cursor-pointer' : 'opacity-60 cursor-not-allowed'
                } ${selectedPayment === 'Razorpay' ? 'border-[#C6A15B] oz-card-alt' : 'oz-border'}`}
              >
                <input
                  type="radio"
                  value="Razorpay"
                  disabled={!razorpayEnabled}
                  {...register('paymentMethod')}
                  className="mt-1 accent-[#C6A15B]"
                />
                <div>
                  <p className="text-xs font-semibold oz-text">
                    Razorpay Secure Online Payment (UPI · Cards · NetBanking)
                  </p>
                  <p className="text-[11px] oz-muted mt-0.5">
                    {razorpayEnabled
                      ? 'Instant encrypted payment powered by Razorpay.'
                      : 'Requires RAZORPAY_KEY_ID & RAZORPAY_KEY_SECRET in server environment.'}
                  </p>
                </div>
              </label>
            </div>
          </div>
        </div>

        {/* Summary */}
        <aside className="lg:col-span-5">
          <div className="oz-card border border-[#C6A15B]/45 p-5 sm:p-7 lg:sticky lg:top-28">
            <h2 className="font-serif text-2xl oz-text pb-4 mb-5 border-b oz-border">
              Vault Summary ({items.length})
            </h2>

            <div className="space-y-4 max-h-72 overflow-y-auto pr-1 mb-5">
              {items.map(i => (
                <div key={i.productId._id} className="flex items-center gap-3 pb-3 border-b oz-border">
                  <img
                    src={getAssetUrl(i.productId.images?.[0])}
                    alt={i.productId.name}
                    className="w-14 h-14 object-cover border oz-border shrink-0"
                    onError={e => {
                      e.currentTarget.src = PLACEHOLDER_JEWEL;
                    }}
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium oz-text truncate">{i.productId.name}</p>
                    <p className="text-[11px] oz-muted">
                      Qty {i.quantity} × {formatINR(i.productId.price)}
                    </p>
                  </div>
                  <span className="text-xs font-semibold text-[#C6A15B]">
                    {formatINR(i.productId.price * i.quantity)}
                  </span>
                </div>
              ))}
            </div>

            <div className="flex justify-between items-baseline pt-2 mb-6">
              <span className="text-xs uppercase tracking-[0.2em] oz-muted font-semibold">Total Payable</span>
              <span className="font-serif text-3xl text-[#C6A15B]">{formatINR(subtotal)}</span>
            </div>

            <button
              type="submit"
              disabled={submitting || items.length === 0}
              className="w-full py-4 bg-[#111111] dark:bg-[#C6A15B] hover:bg-[#C6A15B] dark:hover:bg-[#D4AF76] text-[#FAF7F0] dark:text-[#111111] hover:text-[#111111] text-xs font-semibold uppercase tracking-[0.22em] flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
            >
              {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Lock className="w-4 h-4" />}
              {submitting ? 'Confirming Order...' : `Confirm Order · ${formatINR(subtotal)}`}
            </button>

            <Link
              href="/cart"
              className="block text-center mt-4 text-[11px] uppercase tracking-[0.18em] oz-muted hover:text-[#C6A15B]"
            >
              Return to Bag
            </Link>

            <p className="mt-5 text-[11px] oz-muted flex items-center justify-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-[#C6A15B]" />
              Every shipment is fully insured by Orynza Logistics
            </p>
          </div>
        </aside>
      </form>
    </div>
  );
}
