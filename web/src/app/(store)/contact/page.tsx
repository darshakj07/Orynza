'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import {
  LifeBuoy,
  Send,
  CheckCircle2,
  ShieldCheck,
  Mail,
  Clock,
  Package,
  MessageSquare
} from 'lucide-react';
import { apiFetch, formatDate } from '@/lib/api';
import { useAuth } from '@/components/providers/AppProviders';
import type { Order, SupportTicket } from '@/types';

const CATEGORIES = [
  'Order & Delivery',
  'Jewellery & Purity',
  'Returns & Refunds',
  'Payment & Billing',
  'Seller Inquiry',
  'General'
] as const;

const PRIORITIES = ['Low', 'Normal', 'High', 'Urgent'] as const;

function ticketStatusClass(status: SupportTicket['status']) {
  switch (status) {
    case 'Resolved':
      return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/35';
    case 'In Progress':
      return 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/35';
    case 'Closed':
      return 'oz-card-alt oz-muted oz-border';
    default:
      return 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/35';
  }
}

export default function ContactSupportPage() {
  const { user, notify } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>('Order & Delivery');
  const [priority, setPriority] = useState<(typeof PRIORITIES)[number]>('Normal');
  const [orderNumber, setOrderNumber] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [createdTicket, setCreatedTicket] = useState<SupportTicket | null>(null);

  useEffect(() => {
    if (user) {
      setName(prev => prev || user.name || '');
      setEmail(prev => prev || user.email || '');
    }
  }, [user]);

  const { data: ticketsData, refetch: refetchTickets } = useQuery({
    queryKey: ['my-support-tickets'],
    queryFn: () => apiFetch<{ success: boolean; tickets: SupportTicket[] }>('/contact/my-tickets'),
    enabled: Boolean(user)
  });

  const { data: ordersData } = useQuery({
    queryKey: ['buyer-orders'],
    queryFn: () => apiFetch<{ success: boolean; history: Order[] }>('/auth/purchase-history'),
    enabled: Boolean(user)
  });

  const myTickets = ticketsData?.tickets || [];
  const myOrders = ordersData?.history || [];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await apiFetch<{ success: boolean; message: string; ticket: SupportTicket }>('/contact', {
        method: 'POST',
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          category,
          priority,
          orderNumber: orderNumber.trim(),
          subject: subject.trim(),
          message: message.trim()
        })
      });
      if (res.success) {
        setCreatedTicket(res.ticket);
        setSubject('');
        setMessage('');
        setOrderNumber('');
        notify(res.message, 'success');
        if (user) await refetchTickets();
      }
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : 'Unable to submit ticket', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 lg:py-16">
      <div className="border-b oz-border pb-5 sm:pb-6 mb-7 sm:mb-10 flex flex-wrap items-end justify-between gap-3 sm:gap-4">
        <div>
          <p className="text-[10.5px] sm:text-[11px] uppercase tracking-[0.24em] sm:tracking-[0.28em] text-[#C6A15B] font-semibold mb-1">
            Private Client Care
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl oz-text">Contact &amp; Support Tickets</h1>
          <p className="text-xs oz-muted mt-2 max-w-2xl">
            Need help with an insured jewellery delivery, BIS/GIA certification, return request, or seller inquiry?
            Raise a support ticket below and our Client Care team will resolve it promptly.
          </p>
        </div>
        {user && (
          <Link
            href="/account?tab=support"
            className="text-xs uppercase tracking-[0.18em] text-[#C6A15B] font-semibold hover:underline"
          >
            View in My Account →
          </Link>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
        {/* Left: Raise Support Ticket Form */}
        <div className="lg:col-span-7 space-y-6">
          {createdTicket && (
            <div className="oz-card-alt border border-[#C6A15B] p-5 flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-[#C6A15B] shrink-0 mt-0.5" />
              <div className="text-xs space-y-1">
                <p className="font-serif text-lg oz-text">
                  Ticket {createdTicket.ticketNumber} Received
                </p>
                <p className="oz-muted">
                  We have logged your request regarding <strong className="oz-text">{createdTicket.subject}</strong>.
                  Once our admin specialist solves it, you will see the resolution here and in your alerts/email.
                </p>
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="oz-card border oz-border p-6 sm:p-8 space-y-5">
            <h2 className="font-serif text-2xl oz-text flex items-center gap-2">
              <LifeBuoy className="w-5 h-5 text-[#C6A15B]" /> Raise a Support Ticket
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[11px] uppercase tracking-[0.16em] oz-muted font-semibold mb-1.5">
                  Full Name *
                </label>
                <input
                  required
                  value={name}
                  onChange={e => setName(e.target.value)}
                  placeholder="Your full name"
                  className="w-full px-3.5 py-2.5 oz-input border text-xs"
                />
              </div>

              <div>
                <label className="block text-[11px] uppercase tracking-[0.16em] oz-muted font-semibold mb-1.5">
                  Email Address *
                </label>
                <input
                  required
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full px-3.5 py-2.5 oz-input border text-xs"
                />
              </div>

              <div>
                <label className="block text-[11px] uppercase tracking-[0.16em] oz-muted font-semibold mb-1.5">
                  Inquiry Category *
                </label>
                <select
                  value={category}
                  onChange={e => setCategory(e.target.value as (typeof CATEGORIES)[number])}
                  className="w-full px-3.5 py-2.5 oz-input border text-xs"
                >
                  {CATEGORIES.map(c => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] uppercase tracking-[0.16em] oz-muted font-semibold mb-1.5">
                  Priority
                </label>
                <select
                  value={priority}
                  onChange={e => setPriority(e.target.value as (typeof PRIORITIES)[number])}
                  className="w-full px-3.5 py-2.5 oz-input border text-xs"
                >
                  {PRIORITIES.map(p => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[11px] uppercase tracking-[0.16em] oz-muted font-semibold mb-1.5">
                Order Reference (Optional)
              </label>
              {myOrders.length > 0 ? (
                <select
                  value={orderNumber}
                  onChange={e => setOrderNumber(e.target.value)}
                  className="w-full px-3.5 py-2.5 oz-input border text-xs"
                >
                  <option value="">Not linked to a specific order</option>
                  {myOrders.map(o => (
                    <option key={o._id} value={o.orderNumber}>
                      {o.orderNumber} — {o.productDetails?.name} ({o.status})
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  value={orderNumber}
                  onChange={e => setOrderNumber(e.target.value)}
                  placeholder="e.g. ORZ-123456-789"
                  className="w-full px-3.5 py-2.5 oz-input border text-xs"
                />
              )}
            </div>

            <div>
              <label className="block text-[11px] uppercase tracking-[0.16em] oz-muted font-semibold mb-1.5">
                Subject *
              </label>
              <input
                required
                value={subject}
                onChange={e => setSubject(e.target.value)}
                placeholder="Brief summary of your question or issue"
                className="w-full px-3.5 py-2.5 oz-input border text-xs"
              />
            </div>

            <div>
              <label className="block text-[11px] uppercase tracking-[0.16em] oz-muted font-semibold mb-1.5">
                Message / Details *
              </label>
              <textarea
                required
                minLength={8}
                rows={5}
                value={message}
                onChange={e => setMessage(e.target.value)}
                placeholder="Describe how our Client Care specialists can assist you..."
                className="w-full px-3.5 py-2.5 oz-input border text-xs leading-relaxed"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-4 bg-[#111111] dark:bg-[#C6A15B] hover:bg-[#C6A15B] dark:hover:bg-[#D4AF76] text-[#FAF7F0] dark:text-[#111111] hover:text-[#111111] text-xs font-semibold uppercase tracking-[0.22em] flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
              {submitting ? 'Submitting Ticket...' : 'Submit Support Ticket'}
            </button>
          </form>
        </div>

        {/* Right: Concierge Info + User's Live Tickets */}
        <aside className="lg:col-span-5 space-y-6">
          <div className="oz-card border border-[#C6A15B]/45 p-6 space-y-4">
            <h3 className="font-serif text-2xl oz-text">Client Care Desk</h3>
            <div className="space-y-3 text-xs oz-muted">
              <p className="flex items-start gap-2.5">
                <Mail className="w-4 h-4 text-[#C6A15B] shrink-0 mt-0.5" />
                <span>Direct Email: <strong className="oz-text">concierge@orynza.com</strong></span>
              </p>
              <p className="flex items-start gap-2.5">
                <Clock className="w-4 h-4 text-[#C6A15B] shrink-0 mt-0.5" />
                <span>Average resolution time: <strong className="oz-text">Under 4 business hours</strong></span>
              </p>
              <p className="flex items-start gap-2.5">
                <ShieldCheck className="w-4 h-4 text-[#C6A15B] shrink-0 mt-0.5" />
                <span>100% insured transit &amp; BIS/GIA authenticity assistance</span>
              </p>
            </div>
          </div>

          {/* Live User Ticket Tracker */}
          <div className="oz-card border oz-border p-6">
            <h3 className="font-serif text-2xl oz-text mb-4 flex items-center gap-2">
              <MessageSquare className="w-5 h-5 text-[#C6A15B]" />
              {user ? `Your Support Tickets (${myTickets.length})` : 'Track Your Tickets'}
            </h3>

            {!user ? (
              <div className="text-xs oz-muted space-y-3">
                <p>Sign in to view all your submitted tickets and read live responses from Orynza Admins.</p>
                <Link
                  href="/login?next=/contact"
                  className="inline-flex px-5 py-2.5 bg-[#111111] dark:bg-[#C6A15B] text-[#D4AF76] dark:text-[#111111] text-[11px] uppercase tracking-[0.18em] font-semibold"
                >
                  Sign In to Track Tickets
                </Link>
              </div>
            ) : myTickets.length === 0 ? (
              <p className="text-xs oz-muted">You have not raised any support tickets yet.</p>
            ) : (
              <div className="space-y-3 max-h-[460px] overflow-y-auto pr-1">
                {myTickets.map(t => (
                  <div key={t._id} className="p-4 oz-card-alt border oz-border space-y-2">
                    <div className="flex items-center justify-between gap-2 text-[10.5px]">
                      <span className="font-semibold text-[#C6A15B]">
                        {t.ticketNumber || `TKT-${t._id.slice(-6).toUpperCase()}`}
                      </span>
                      <span className={`px-2 py-0.5 border text-[9.5px] uppercase tracking-[0.14em] font-semibold ${ticketStatusClass(t.status || 'Open')}`}>
                        {t.status || 'Open'}
                      </span>
                    </div>
                    <p className="text-xs font-semibold oz-text">{t.subject}</p>
                    {t.orderNumber && (
                      <p className="text-[10.5px] oz-muted flex items-center gap-1">
                        <Package className="w-3 h-3 text-[#C6A15B]" /> Order {t.orderNumber}
                      </p>
                    )}
                    <p className="text-[11px] oz-muted line-clamp-2">{t.message}</p>
                    {t.adminReply && (
                      <div className="pt-2 mt-2 border-t oz-border">
                        <p className="text-[10px] uppercase tracking-[0.16em] text-[#C6A15B] font-semibold">
                          Admin Resolution
                        </p>
                        <p className="text-xs oz-text mt-0.5 whitespace-pre-wrap">{t.adminReply}</p>
                      </div>
                    )}
                    <p className="text-[10px] oz-muted">{formatDate(t.createdAt)}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
