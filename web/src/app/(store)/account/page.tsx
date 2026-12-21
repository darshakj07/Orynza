'use client';

import { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams, useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import {
  Package,
  Heart,
  MapPin,
  User as UserIcon,
  Bell,
  RotateCcw,
  Star,
  Trash2,
  Truck,
  CheckCircle2,
  XCircle,
  X,
  LifeBuoy
} from 'lucide-react';
import { useAuth } from '@/components/providers/AppProviders';
import { apiFetch, formatINR, formatDate, getAssetUrl, PLACEHOLDER_JEWEL } from '@/lib/api';
import { JewelleryCard } from '@/components/store/JewelleryCard';
import { LuxuryModal } from '@/components/ui/LuxuryMotion';
import type { Order, Product, Address, SupportTicket } from '@/types';

const ORDER_STEPS = ['Pending', 'Confirmed', 'Processing', 'Shipped', 'Delivered'] as const;

function AccountContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { user, loading, refreshUser, notify } = useAuth();
  const [tab, setTab] = useState(searchParams.get('tab') || 'orders');
  const [showPlacedBanner, setShowPlacedBanner] = useState(searchParams.get('placed') === '1');
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  // Modals
  const [refundOrder, setRefundOrder] = useState<Order | null>(null);
  const [refundReason, setRefundReason] = useState('');
  const [reviewOrder, setReviewOrder] = useState<Order | null>(null);
  const [stars, setStars] = useState(5);
  const [reviewText, setReviewText] = useState('');

  // Profile form
  const [profileName, setProfileName] = useState('');
  const [profilePhone, setProfilePhone] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  useEffect(() => {
    if (user) {
      setProfileName(user.name || '');
      setProfilePhone(user.phone || '');
    }
  }, [user]);

  useEffect(() => {
    const paramTab = searchParams.get('tab');
    if (paramTab) setTab(paramTab);
    if (searchParams.get('placed') === '1') setShowPlacedBanner(true);
  }, [searchParams]);

  // Address form
  const [addrForm, setAddrForm] = useState({
    label: 'Home',
    fullName: '',
    phone: '',
    line1: '',
    city: '',
    state: '',
    pincode: ''
  });

  const { data: ordersData, refetch: refetchOrders } = useQuery({
    queryKey: ['buyer-orders'],
    queryFn: () => apiFetch<{ success: boolean; history: Order[] }>('/auth/purchase-history'),
    enabled: Boolean(user)
  });

  const { data: wishlistData } = useQuery({
    queryKey: ['buyer-wishlist', user?.wishlist?.length],
    queryFn: () => apiFetch<{ success: boolean; wishlist: Product[] }>('/auth/wishlist'),
    enabled: Boolean(user)
  });

  const { data: notifData, refetch: refetchNotifs } = useQuery({
    queryKey: ['buyer-notifications'],
    queryFn: () =>
      apiFetch<{
        success: boolean;
        notifications: Array<{ _id: string; title: string; message: string; isRead: boolean; createdAt: string }>;
      }>('/auth/notifications'),
    enabled: Boolean(user)
  });

  const { data: ticketsData } = useQuery({
    queryKey: ['my-support-tickets'],
    queryFn: () => apiFetch<{ success: boolean; tickets: SupportTicket[] }>('/contact/my-tickets'),
    enabled: Boolean(user)
  });

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-16">
        <div className="h-72 orynza-skeleton" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-md mx-auto px-4 py-24 text-center">
        <h1 className="font-serif text-3xl oz-text mb-3">Sign In to Your Account</h1>
        <p className="text-xs oz-muted mb-6">
          Track insured jewellery orders, manage saved addresses, and view your private wishlist.
        </p>
        <button
          type="button"
          onClick={() => router.push('/login')}
          className="px-8 py-3.5 bg-[#111111] dark:bg-[#C6A15B] text-[#D4AF76] dark:text-[#111111] text-xs uppercase tracking-[0.2em] font-semibold"
        >
          Sign In
        </button>
      </div>
    );
  }

  const orders = ordersData?.history || [];
  const wishlist = wishlistData?.wishlist || [];
  const notifications = notifData?.notifications || [];
  const tickets = ticketsData?.tickets || [];

  const cancelOrder = async (orderId: string) => {
    setCancellingId(orderId);
    try {
      const res = await apiFetch<{ success: boolean; message: string }>(`/orders/${orderId}/cancel`, {
        method: 'POST'
      });
      if (res.success) {
        notify(res.message, 'info');
        refetchOrders();
      }
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : 'Unable to cancel order', 'error');
    } finally {
      setCancellingId(null);
    }
  };

  const submitRefund = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!refundOrder) return;
    try {
      const res = await apiFetch<{ success: boolean; message: string }>(`/orders/${refundOrder._id}/refund-request`, {
        method: 'POST',
        body: JSON.stringify({ reason: refundReason })
      });
      if (res.success) {
        notify(res.message, 'success');
        setRefundOrder(null);
        setRefundReason('');
        refetchOrders();
      }
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : 'Refund request failed', 'error');
    }
  };

  const submitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewOrder) return;
    const pid = typeof reviewOrder.product === 'object' ? reviewOrder.product?._id : reviewOrder.product;
    if (!pid) return;
    try {
      const res = await apiFetch<{ success: boolean; message: string }>(`/products/${pid}/rate`, {
        method: 'POST',
        body: JSON.stringify({ rating: stars, review: reviewText })
      });
      if (res.success) {
        notify(res.message, 'success');
        setReviewOrder(null);
        setReviewText('');
      }
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : 'Could not submit review', 'error');
    }
  };

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await apiFetch<{ success: boolean; message: string }>('/auth/profile', {
        method: 'PUT',
        body: JSON.stringify({ name: profileName || user.name, phone: profilePhone || user.phone })
      });
      if (res.success) {
        await refreshUser();
        notify('Profile updated', 'success');
      }
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : 'Update failed', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const addAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiFetch<{ success: boolean; message: string }>('/auth/addresses', {
        method: 'POST',
        body: JSON.stringify(addrForm)
      });
      if (res.success) {
        await refreshUser();
        setAddrForm({ label: 'Home', fullName: '', phone: '', line1: '', city: '', state: '', pincode: '' });
        notify('Address added to your vault profile', 'success');
      }
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : 'Failed to save address', 'error');
    }
  };

  const deleteAddress = async (id: string) => {
    try {
      await apiFetch(`/auth/addresses/${id}`, { method: 'DELETE' });
      await refreshUser();
      notify('Address removed', 'info');
    } catch {
      notify('Failed to remove address', 'error');
    }
  };

  const tabs = [
    { id: 'orders', label: `Orders (${orders.length})`, icon: Package },
    { id: 'wishlist', label: `Wishlist (${wishlist.length})`, icon: Heart },
    { id: 'addresses', label: `Addresses (${user.addresses?.length || 0})`, icon: MapPin },
    { id: 'support', label: `Support (${tickets.length})`, icon: LifeBuoy },
    { id: 'profile', label: 'Profile', icon: UserIcon },
    { id: 'notifications', label: `Alerts (${notifications.filter(n => !n.isRead).length})`, icon: Bell }
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
      <div className="border-b oz-border pb-5 sm:pb-6 mb-6 sm:mb-8 flex flex-wrap items-end justify-between gap-3 sm:gap-4">
        <div className="min-w-0">
          <p className="text-[10.5px] sm:text-[11px] uppercase tracking-[0.24em] sm:tracking-[0.28em] text-[#C6A15B] font-semibold mb-1">
            Private Client Portal
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl oz-text truncate">Welcome, {user.name}</h1>
          <p className="text-xs oz-muted mt-1 truncate">{user.email}</p>
        </div>
        <span className="px-3.5 py-1.5 bg-[#111111] dark:bg-[#C6A15B] text-[#D4AF76] dark:text-[#111111] text-[10.5px] uppercase tracking-[0.2em] font-semibold shrink-0">
          Role: {user.role}
        </span>
      </div>

      {/* Tab Bar (horizontal swipeable row on mobile, wrapping on tablet/desktop) */}
      <div className="flex overflow-x-auto sm:flex-wrap gap-2 mb-6 sm:mb-8 border-b oz-border pb-3.5 sm:pb-4 -mx-4 px-4 sm:mx-0 sm:px-0 no-scrollbar">
        {tabs.map(t => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`inline-flex items-center gap-1.5 sm:gap-2 px-3.5 sm:px-4 py-2 sm:py-2.5 text-[11px] sm:text-xs uppercase tracking-[0.14em] sm:tracking-[0.16em] font-semibold border transition-colors whitespace-nowrap shrink-0 ${
              tab === t.id
                ? 'bg-[#111111] dark:bg-[#C6A15B] text-[#D4AF76] dark:text-[#111111] border-[#111111] dark:border-[#C6A15B]'
                : 'oz-card oz-text oz-border hover:border-[#C6A15B]'
            }`}
          >
            <t.icon className="w-3.5 h-3.5 shrink-0" />
            {t.label}
          </button>
        ))}
      </div>

      {/* ORDERS TAB */}
      {tab === 'orders' && (
        <div className="space-y-4">
          {showPlacedBanner && (
            <div className="oz-card-alt border border-[#C6A15B] p-5 flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-[#C6A15B] shrink-0 mt-0.5" />
                <div>
                  <p className="font-serif text-xl oz-text">Acquisition Confirmed</p>
                  <p className="text-xs oz-muted mt-0.5">
                    Thank you for choosing Orynza. Your jewellery order is now registered for insured vault dispatch and
                    live tracking below.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowPlacedBanner(false)}
                aria-label="Dismiss banner"
                className="oz-muted hover:text-[#C6A15B]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {orders.length === 0 ? (
            <div className="oz-card border oz-border p-14 text-center">
              <p className="font-serif text-2xl oz-text mb-2">No Acquisitions Yet</p>
              <Link href="/jewellery" className="text-xs uppercase tracking-[0.2em] text-[#C6A15B] underline">
                Explore Our Collections
              </Link>
            </div>
          ) : (
            orders.map(order => (
              <div key={order._id} className="oz-card border oz-border p-6">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-4 border-b oz-border">
                  <div className="flex flex-wrap items-center gap-3 text-xs">
                    <span className="font-semibold oz-text">{order.orderNumber}</span>
                    <span className="oz-muted">Placed {formatDate(order.createdAt)}</span>
                    <span className="px-2.5 py-0.5 bg-[#111111] dark:bg-[#C6A15B] text-[#D4AF76] dark:text-[#111111] text-[10px] uppercase tracking-[0.16em] font-semibold">
                      {order.status}
                    </span>
                    <span className="px-2.5 py-0.5 oz-card-alt oz-text text-[10px] uppercase tracking-[0.16em]">
                      Payment: {order.paymentStatus}
                    </span>
                    {order.refund?.status && order.refund.status !== 'None' && (
                      <span className="px-2.5 py-0.5 bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-300 text-[10px] uppercase tracking-[0.16em]">
                        Refund: {order.refund.status}
                      </span>
                    )}
                  </div>
                  <span className="font-serif text-2xl oz-text">{formatINR(order.totalPrice)}</span>
                </div>

                <div className="flex flex-col md:flex-row gap-5 items-start md:items-center justify-between">
                  <div className="flex items-center gap-4">
                    <img
                      src={getAssetUrl(order.productDetails?.images?.[0])}
                      alt={order.productDetails?.name}
                      className="w-20 h-20 object-cover border oz-border shrink-0"
                      onError={e => {
                        e.currentTarget.src = PLACEHOLDER_JEWEL;
                      }}
                    />
                    <div>
                      <h3 className="font-serif text-xl oz-text">{order.productDetails?.name}</h3>
                      <p className="text-xs text-[#C6A15B]">
                        {order.sellerProfile?.businessName || order.seller?.name || 'Orynza Atelier'} · Qty {order.quantity}
                      </p>
                      <p className="text-[11px] oz-muted mt-1">
                        <Truck className="w-3 h-3 inline mr-1 text-[#C6A15B]" />
                        {order.shipping?.carrier || 'Insured Vault Logistics'}
                        {order.shipping?.trackingNumber ? ` · Tracking #${order.shipping.trackingNumber}` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {(order.status === 'Pending' || order.status === 'Confirmed') && (
                      <button
                        type="button"
                        disabled={cancellingId === order._id}
                        onClick={() => cancelOrder(order._id)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 border border-rose-500/40 text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 text-[11px] uppercase tracking-[0.16em] disabled:opacity-50"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        {cancellingId === order._id ? 'Cancelling...' : 'Cancel Order'}
                      </button>
                    )}
                    {(order.status === 'Delivered' || order.paymentStatus === 'Completed') && (
                      <button
                        type="button"
                        onClick={() => setReviewOrder(order)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 border border-[#C6A15B] oz-text hover:bg-[#C6A15B]/15 text-[11px] uppercase tracking-[0.16em]"
                      >
                        <Star className="w-3.5 h-3.5 text-[#C6A15B]" /> Review
                      </button>
                    )}
                    {order.status !== 'Cancelled' && (!order.refund?.status || order.refund.status === 'None') && (
                      <button
                        type="button"
                        onClick={() => setRefundOrder(order)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 border oz-border oz-muted hover:border-rose-400 hover:text-rose-600 dark:hover:text-rose-400 text-[11px] uppercase tracking-[0.16em]"
                      >
                        <RotateCcw className="w-3.5 h-3.5" /> Return / Refund
                      </button>
                    )}
                  </div>
                </div>

                {order.status !== 'Cancelled' && (
                  <div className="mt-5 pt-4 border-t oz-border">
                    <div className="grid grid-cols-5 gap-1 sm:gap-1.5">
                      {ORDER_STEPS.map((step, idx) => {
                        const currentIdx = ORDER_STEPS.indexOf(order.status as (typeof ORDER_STEPS)[number]);
                        const reached = idx <= currentIdx;
                        return (
                          <div key={step} className="flex flex-col gap-1.5 min-w-0">
                            <div
                              className={`h-1 w-full transition-colors ${
                                reached ? 'bg-[#C6A15B]' : 'bg-[var(--oz-border)]'
                              }`}
                            />
                            <span
                              className={`text-[8px] sm:text-[9.5px] uppercase tracking-normal sm:tracking-[0.12em] truncate ${
                                reached ? 'oz-text font-semibold' : 'oz-muted opacity-60'
                              }`}
                            >
                              {step}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* WISHLIST TAB */}
      {tab === 'wishlist' && (
        <div>
          {wishlist.length === 0 ? (
            <div className="oz-card border oz-border p-10 sm:p-14 text-center">
              <p className="font-serif text-2xl oz-text mb-2">Your Wishlist is Empty</p>
              <Link href="/jewellery" className="text-xs uppercase tracking-[0.2em] text-[#C6A15B] underline">
                Discover Fine Jewellery
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-6">
              {wishlist.map(p => (
                <JewelleryCard key={p._id} product={p} />
              ))}
            </div>
          )}
        </div>
      )}

      {/* ADDRESSES TAB */}
      {tab === 'addresses' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8">
          <div className="lg:col-span-6 space-y-4">
            {(user.addresses || []).map((a: Address) => (
              <div key={a._id} className="oz-card border oz-border p-4 sm:p-5 flex justify-between gap-4">
                <div className="text-xs space-y-1 min-w-0">
                  <span className="px-2 py-0.5 bg-[#111111] dark:bg-[#C6A15B] text-[#D4AF76] dark:text-[#111111] text-[10px] uppercase tracking-widest font-semibold">
                    {a.label}
                  </span>
                  <p className="font-semibold oz-text pt-1">{a.fullName}</p>
                  <p className="oz-muted break-words">
                    {a.line1}, {a.city}, {a.state} – {a.pincode}
                  </p>
                  <p className="oz-muted">Mobile: {a.phone}</p>
                </div>
                <button type="button" onClick={() => deleteAddress(a._id)} className="text-rose-600 dark:text-rose-400 self-start shrink-0">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>

          <form onSubmit={addAddress} className="lg:col-span-6 oz-card border oz-border p-5 sm:p-6 space-y-4">
            <h3 className="font-serif text-2xl oz-text">Add New Delivery Address</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                required
                placeholder="Label (Home / Vault)"
                value={addrForm.label}
                onChange={e => setAddrForm({ ...addrForm, label: e.target.value })}
                className="px-3 py-2.5 oz-input border text-sm sm:text-xs"
              />
              <input
                required
                placeholder="Recipient Name"
                value={addrForm.fullName}
                onChange={e => setAddrForm({ ...addrForm, fullName: e.target.value })}
                className="px-3 py-2.5 oz-input border text-sm sm:text-xs"
              />
              <input
                required
                placeholder="10-Digit Mobile"
                value={addrForm.phone}
                onChange={e => setAddrForm({ ...addrForm, phone: e.target.value })}
                className="px-3 py-2.5 oz-input border text-sm sm:text-xs"
              />
              <input
                required
                placeholder="6-Digit Pincode"
                value={addrForm.pincode}
                onChange={e => setAddrForm({ ...addrForm, pincode: e.target.value })}
                className="px-3 py-2.5 oz-input border text-sm sm:text-xs"
              />
              <input
                required
                placeholder="Street Address"
                value={addrForm.line1}
                onChange={e => setAddrForm({ ...addrForm, line1: e.target.value })}
                className="sm:col-span-2 px-3 py-2.5 oz-input border text-sm sm:text-xs"
              />
              <input
                required
                placeholder="City"
                value={addrForm.city}
                onChange={e => setAddrForm({ ...addrForm, city: e.target.value })}
                className="px-3 py-2.5 oz-input border text-sm sm:text-xs"
              />
              <input
                required
                placeholder="State"
                value={addrForm.state}
                onChange={e => setAddrForm({ ...addrForm, state: e.target.value })}
                className="px-3 py-2.5 oz-input border text-sm sm:text-xs"
              />
            </div>
            <button type="submit" className="px-6 py-3 bg-[#111111] dark:bg-[#C6A15B] text-[#D4AF76] dark:text-[#111111] text-xs uppercase tracking-[0.2em] font-semibold">
              Save Address
            </button>
          </form>
        </div>
      )}

      {/* SUPPORT TICKETS TAB */}
      {tab === 'support' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs oz-muted">
              Track your inquiries and view official resolutions from Orynza Client Care.
            </p>
            <Link
              href="/contact"
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#111111] dark:bg-[#C6A15B] text-[#D4AF76] dark:text-[#111111] text-[11px] uppercase tracking-[0.18em] font-semibold"
            >
              <LifeBuoy className="w-3.5 h-3.5" /> Raise New Ticket
            </Link>
          </div>

          {tickets.length === 0 ? (
            <div className="oz-card border oz-border p-14 text-center">
              <LifeBuoy className="w-8 h-8 text-[#C6A15B]/75 mx-auto mb-3" />
              <p className="font-serif text-2xl oz-text mb-2">No Support Tickets Yet</p>
              <p className="text-xs oz-muted mb-5">
                Have a question about an order, hallmark certification, or return? Our Client Care desk is ready to help.
              </p>
              <Link
                href="/contact"
                className="inline-flex px-7 py-3 bg-[#111111] dark:bg-[#C6A15B] text-[#D4AF76] dark:text-[#111111] text-xs uppercase tracking-[0.2em] font-semibold"
              >
                Contact Support
              </Link>
            </div>
          ) : (
            tickets.map(ticket => (
              <div key={ticket._id} className="oz-card border oz-border p-6 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b oz-border">
                  <div className="flex flex-wrap items-center gap-2.5 text-xs">
                    <span className="font-semibold text-[#C6A15B]">
                      {ticket.ticketNumber || `TKT-${ticket._id.slice(-6).toUpperCase()}`}
                    </span>
                    <span className="px-2.5 py-0.5 bg-[#111111] dark:bg-[#C6A15B] text-[#D4AF76] dark:text-[#111111] text-[10px] uppercase tracking-[0.16em] font-semibold">
                      {ticket.status || 'Open'}
                    </span>
                    {ticket.category && (
                      <span className="px-2 py-0.5 oz-card-alt text-[10px] uppercase tracking-[0.14em] oz-muted">
                        {ticket.category}
                      </span>
                    )}
                    {ticket.orderNumber && (
                      <span className="text-[11px] oz-muted">Order: {ticket.orderNumber}</span>
                    )}
                  </div>
                  <span className="text-[11px] oz-muted">{formatDate(ticket.createdAt)}</span>
                </div>
                <h3 className="font-serif text-xl oz-text">{ticket.subject}</h3>
                <p className="text-xs oz-muted leading-relaxed whitespace-pre-wrap">{ticket.message}</p>
                {ticket.adminReply && (
                  <div className="p-4 oz-card-alt border-l-2 border-[#C6A15B]">
                    <p className="text-[10px] uppercase tracking-[0.18em] text-[#C6A15B] font-semibold mb-1">
                      Admin Resolution {ticket.resolvedByName ? `· ${ticket.resolvedByName}` : ''}
                      {ticket.resolvedAt ? ` · ${formatDate(ticket.resolvedAt)}` : ''}
                    </p>
                    <p className="text-xs oz-text leading-relaxed whitespace-pre-wrap">{ticket.adminReply}</p>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* PROFILE TAB */}
      {tab === 'profile' && (
        <form onSubmit={saveProfile} className="oz-card border oz-border p-7 max-w-xl space-y-4">
          <h3 className="font-serif text-2xl oz-text">Personal Details</h3>
          <div>
            <label className="block text-[11px] uppercase tracking-[0.18em] oz-muted mb-1">Full Name</label>
            <input
              value={profileName || user.name}
              onChange={e => setProfileName(e.target.value)}
              className="w-full px-3.5 py-2.5 oz-input border text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] uppercase tracking-[0.18em] oz-muted mb-1">Mobile Number</label>
            <input
              value={profilePhone || user.phone}
              onChange={e => setProfilePhone(e.target.value)}
              className="w-full px-3.5 py-2.5 oz-input border text-xs"
            />
          </div>
          <button
            type="submit"
            disabled={savingProfile}
            className="px-7 py-3 bg-[#111111] dark:bg-[#C6A15B] text-[#D4AF76] dark:text-[#111111] text-xs uppercase tracking-[0.2em] font-semibold"
          >
            {savingProfile ? 'Saving...' : 'Update Profile'}
          </button>
        </form>
      )}

      {/* NOTIFICATIONS TAB */}
      {tab === 'notifications' && (
        <div className="space-y-3 max-w-2xl">
          {notifications.length > 0 && (
            <button
              type="button"
              onClick={async () => {
                await apiFetch('/auth/notifications/read-all', { method: 'POST' });
                refetchNotifs();
                refreshUser();
              }}
              className="text-[11px] uppercase tracking-[0.18em] text-[#C6A15B] underline mb-2"
            >
              Mark all as read
            </button>
          )}
          {notifications.length === 0 ? (
            <p className="text-xs oz-muted">No notifications yet.</p>
          ) : (
            notifications.map(n => (
              <div
                key={n._id}
                className={`p-4 border ${n.isRead ? 'oz-card oz-border' : 'oz-card-alt border-[#C6A15B]'}`}
              >
                <div className="flex justify-between items-center mb-1">
                  <p className="text-xs font-semibold oz-text">{n.title}</p>
                  <span className="text-[10px] oz-muted">{formatDate(n.createdAt)}</span>
                </div>
                <p className="text-xs oz-muted">{n.message}</p>
              </div>
            ))
          )}
        </div>
      )}

      {/* Refund Modal */}
      <LuxuryModal open={Boolean(refundOrder)} onClose={() => setRefundOrder(null)} title="Request Return or Refund">
        <form onSubmit={submitRefund} className="space-y-4">
          <p className="text-xs oz-muted">
            Order <strong className="oz-text">{refundOrder?.orderNumber}</strong> · {formatINR(refundOrder?.totalPrice)}
          </p>
          <textarea
            required
            rows={4}
            value={refundReason}
            onChange={e => setRefundReason(e.target.value)}
            placeholder="Describe why you are requesting a return or refund..."
            className="w-full p-3 oz-input border text-xs"
          />
          <button type="submit" className="w-full py-3 bg-[#111111] dark:bg-[#C6A15B] text-[#D4AF76] dark:text-[#111111] text-xs uppercase tracking-[0.2em] font-semibold">
            Submit Refund Request
          </button>
        </form>
      </LuxuryModal>

      {/* Review Modal */}
      <LuxuryModal open={Boolean(reviewOrder)} onClose={() => setReviewOrder(null)} title="Rate Your Jewellery">
        <form onSubmit={submitReview} className="space-y-4">
          <p className="text-xs oz-muted">{reviewOrder?.productDetails?.name}</p>
          <div className="flex gap-2">
            {[1, 2, 3, 4, 5].map(n => (
              <button key={n} type="button" onClick={() => setStars(n)}>
                <Star className={`w-6 h-6 ${n <= stars ? 'fill-[#C6A15B] text-[#C6A15B]' : 'text-[#E8D8B5] dark:text-white/20'}`} />
              </button>
            ))}
          </div>
          <textarea
            rows={3}
            value={reviewText}
            onChange={e => setReviewText(e.target.value)}
            placeholder="Share your impression of craftsmanship & purity..."
            className="w-full p-3 oz-input border text-xs"
          />
          <button type="submit" className="w-full py-3 bg-[#111111] dark:bg-[#C6A15B] text-[#D4AF76] dark:text-[#111111] text-xs uppercase tracking-[0.2em] font-semibold">
            Publish Review
          </button>
        </form>
      </LuxuryModal>
    </div>
  );
}

export default function AccountPage() {
  return (
    <Suspense fallback={<div className="max-w-6xl mx-auto px-4 py-16"><div className="h-72 orynza-skeleton" /></div>}>
      <AccountContent />
    </Suspense>
  );
}
