'use client';

import { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Mail,
  Send,
  Users,
  Trash2,
  Plus,
  Search,
  CheckCircle2,
  Eye,
  Download,
  Clock,
  Sparkles
} from 'lucide-react';
import { apiFetch, formatDate } from '@/lib/api';
import { useAuth } from '@/components/providers/AppProviders';
import type { NewsletterSubscriber, NewsletterCampaign } from '@/types';

const TEMPLATES = [
  {
    label: 'New Collection Preview',
    subject: 'Private Preview: New 22K Sovereign & Solitaire Arrivals',
    body:
      'Dear Patron,\n\nWe are delighted to invite you to an early viewing of our newest BIS Hallmarked 22K gold and GIA certified solitaire creations from India’s most revered jewellery houses.\n\nEvery piece ships with complimentary 100% insured vault logistics and verified provenance certificates.\n\nWarm regards,\nMaison Orynza'
  },
  {
    label: 'Bridal Season Edition',
    subject: 'The Royal Bridal Vault — Heirloom Chokers & Jadau Sets',
    body:
      'Dear Patron,\n\nCelebrate this wedding season with timeless bridal craftsmanship. Explore curated 22K bridal chokers, kundan haars, and certified solitaire rings tailored for unforgettable occasions.\n\nVisit Orynza today or speak with our Private Concierge for bespoke styling.\n\nWith elegance,\nMaison Orynza'
  },
  {
    label: 'Festive Assurance',
    subject: 'Festive Blessings & Complimentary Insured Delivery from Orynza',
    body:
      'Dear Patron,\n\nWishing you and your family prosperity and radiance. Enjoy complimentary insured vault delivery and guaranteed BIS HUID hallmarking across every gold and diamond acquisition this season.\n\nWarmest wishes,\nMaison Orynza'
  }
];

export default function AdminNewsletterPage() {
  const { notify } = useAuth();
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [search, setSearch] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [sending, setSending] = useState(false);
  const [adding, setAdding] = useState(false);
  const [showPreview, setShowPreview] = useState(false);

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['admin-newsletter'],
    queryFn: () =>
      apiFetch<{
        success: boolean;
        subscribers: NewsletterSubscriber[];
        campaigns: NewsletterCampaign[];
        emailConfigured: boolean;
      }>('/admin/newsletter')
  });

  const subscribers = useMemo(() => data?.subscribers || [], [data?.subscribers]);
  const campaigns = useMemo(() => data?.campaigns || [], [data?.campaigns]);
  const emailConfigured = Boolean(data?.emailConfigured);

  const filteredSubscribers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return subscribers;
    return subscribers.filter(s => s.email.toLowerCase().includes(q));
  }, [subscribers, search]);

  const toggleSelect = (id: string) => {
    setSelectedIds(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]));
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === filteredSubscribers.length && filteredSubscribers.length > 0) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredSubscribers.map(s => s._id));
    }
  };

  const handleAddSubscriber = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEmail.trim()) return;
    setAdding(true);
    try {
      const res = await apiFetch<{ success: boolean; message: string }>('/admin/newsletter/subscribers', {
        method: 'POST',
        body: JSON.stringify({ email: newEmail.trim() })
      });
      if (res.success) {
        notify(res.message, 'success');
        setNewEmail('');
        await refetch();
      }
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : 'Failed to add email', 'error');
    } finally {
      setAdding(false);
    }
  };

  const handleRemoveSubscriber = async (id: string, email: string) => {
    try {
      await apiFetch(`/admin/newsletter/${id}`, { method: 'DELETE' });
      setSelectedIds(prev => prev.filter(x => x !== id));
      notify(`Removed ${email}`, 'info');
      await refetch();
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : 'Failed to remove subscriber', 'error');
    }
  };

  const handleSendCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || !body.trim()) {
      notify('Please enter both subject and message body.', 'error');
      return;
    }
    if (subscribers.length === 0) {
      notify('No newsletter subscribers available yet.', 'error');
      return;
    }
    setSending(true);
    try {
      const res = await apiFetch<{ success: boolean; message: string }>('/admin/newsletter/send', {
        method: 'POST',
        body: JSON.stringify({
          subject: subject.trim(),
          body: body.trim(),
          ...(selectedIds.length > 0 ? { recipientIds: selectedIds } : {})
        })
      });
      if (res.success) {
        notify(res.message, 'success');
        setSubject('');
        setBody('');
        setSelectedIds([]);
        setShowPreview(false);
        await refetch();
      }
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : 'Failed to send newsletter', 'error');
    } finally {
      setSending(false);
    }
  };

  const exportCsv = () => {
    const csv = ['Email,Subscribed At', ...subscribers.map(s => `${s.email},${s.createdAt}`)].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `orynza-newsletter-subscribers-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const targetCount = selectedIds.length > 0 ? selectedIds.length : subscribers.length;

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] uppercase tracking-[0.28em] text-[#C6A15B] font-semibold">
            Private Circle Communications
          </p>
          <h2 className="font-serif text-3xl sm:text-4xl oz-text">Newsletter &amp; Broadcasts</h2>
        </div>
        <div className="flex items-center gap-2.5">
          <span
            className={`px-3 py-1.5 text-[10.5px] uppercase tracking-[0.16em] font-semibold border ${
              emailConfigured
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                : 'border-[#C6A15B]/50 oz-card-alt text-[#C6A15B]'
            }`}
          >
            {emailConfigured ? 'SMTP Email Live' : 'In-App & Log Mode (Set EMAIL_USER for SMTP)'}
          </span>
          {subscribers.length > 0 && (
            <button
              type="button"
              onClick={exportCsv}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 border oz-border oz-card hover:border-[#C6A15B] text-[11px] uppercase tracking-[0.16em] oz-text"
            >
              <Download className="w-3.5 h-3.5 text-[#C6A15B]" /> Export CSV
            </button>
          )}
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="oz-card border oz-border p-5 flex items-center justify-between">
          <div>
            <p className="text-[10.5px] uppercase tracking-[0.18em] oz-muted font-semibold">Total Subscribers</p>
            <p className="font-serif text-3xl oz-text mt-1">{subscribers.length}</p>
          </div>
          <Users className="w-6 h-6 text-[#C6A15B]" />
        </div>
        <div className="oz-card border oz-border p-5 flex items-center justify-between">
          <div>
            <p className="text-[10.5px] uppercase tracking-[0.18em] oz-muted font-semibold">Broadcasts Sent</p>
            <p className="font-serif text-3xl oz-text mt-1">{campaigns.length}</p>
          </div>
          <Send className="w-6 h-6 text-[#C6A15B]" />
        </div>
        <div className="oz-card border oz-border p-5 flex items-center justify-between">
          <div>
            <p className="text-[10.5px] uppercase tracking-[0.18em] oz-muted font-semibold">Selected Recipients</p>
            <p className="font-serif text-3xl oz-text mt-1">
              {selectedIds.length > 0 ? `${selectedIds.length} Selected` : `All (${subscribers.length})`}
            </p>
          </div>
          <Mail className="w-6 h-6 text-[#C6A15B]" />
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-8">
        {/* Left: Compose & Broadcast */}
        <div className="xl:col-span-7 space-y-6">
          <form onSubmit={handleSendCampaign} className="oz-card border border-[#C6A15B]/45 p-6 sm:p-7 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b oz-border pb-4">
              <div>
                <h3 className="font-serif text-2xl oz-text flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-[#C6A15B]" /> Compose Newsletter Message
                </h3>
                <p className="text-xs oz-muted mt-0.5">
                  Sending to <strong>{targetCount}</strong>{' '}
                  {selectedIds.length > 0 ? 'selected subscriber(s)' : 'subscribed email(s)'}.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowPreview(v => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 border oz-border oz-text hover:border-[#C6A15B] text-[10.5px] uppercase tracking-[0.16em]"
              >
                <Eye className="w-3.5 h-3.5 text-[#C6A15B]" />
                {showPreview ? 'Edit' : 'Preview'}
              </button>
            </div>

            {/* Quick Template Presets */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[10px] uppercase tracking-[0.18em] oz-muted font-semibold mr-1">
                Quick Templates:
              </span>
              {TEMPLATES.map(t => (
                <button
                  key={t.label}
                  type="button"
                  onClick={() => {
                    setSubject(t.subject);
                    setBody(t.body);
                  }}
                  className="px-2.5 py-1 oz-card-alt border oz-border hover:border-[#C6A15B] text-[11px] oz-text transition-colors"
                >
                  {t.label}
                </button>
              ))}
            </div>

            {showPreview ? (
              <div className="border border-[#C6A15B]/40 overflow-hidden bg-[#FAF7F0] text-[#24211D]">
                <div className="bg-[#111111] px-6 py-5 text-center border-b-2 border-[#C6A15B]">
                  <p className="text-[10px] uppercase tracking-[0.3em] text-[#D4AF76]">Maison Orynza</p>
                  <h4 className="font-serif text-xl text-[#FAF7F0] mt-1.5">
                    {subject || 'Your Newsletter Subject'}
                  </h4>
                </div>
                <div className="p-6 text-xs leading-relaxed whitespace-pre-wrap bg-white">
                  {body || 'Write your newsletter body to preview it here...'}
                </div>
                <div className="px-6 py-3 bg-[#F3EBDD] text-center text-[10px] text-[#665E52]">
                  Orynza Fine Jewellery Marketplace · BIS Hallmarked &amp; GIA Certified
                </div>
              </div>
            ) : (
              <>
                <div>
                  <label className="block text-[11px] uppercase tracking-[0.18em] oz-muted font-semibold mb-1.5">
                    Email Subject *
                  </label>
                  <input
                    required
                    value={subject}
                    onChange={e => setSubject(e.target.value)}
                    placeholder="e.g. Private Preview: Royal Bridal Gold & Solitaire Collection"
                    className="w-full px-4 py-3 oz-input border text-sm"
                  />
                </div>

                <div>
                  <label className="block text-[11px] uppercase tracking-[0.18em] oz-muted font-semibold mb-1.5">
                    Message Body *
                  </label>
                  <textarea
                    required
                    rows={8}
                    value={body}
                    onChange={e => setBody(e.target.value)}
                    placeholder="Write your curated announcement, exclusive launch invitation, or seasonal offer..."
                    className="w-full px-4 py-3 oz-input border text-xs leading-relaxed"
                  />
                </div>
              </>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              {selectedIds.length > 0 ? (
                <button
                  type="button"
                  onClick={() => setSelectedIds([])}
                  className="text-xs text-[#C6A15B] hover:underline"
                >
                  Clear selection (send to all {subscribers.length})
                </button>
              ) : (
                <span className="text-[11px] oz-muted">
                  Tip: Check specific emails on the right to send a targeted message.
                </span>
              )}
              <button
                type="submit"
                disabled={sending || subscribers.length === 0}
                className="px-7 py-3.5 bg-[#111111] dark:bg-[#C6A15B] hover:bg-[#C6A15B] dark:hover:bg-[#D4AF76] text-[#FAF7F0] dark:text-[#111111] hover:text-[#111111] text-xs font-semibold uppercase tracking-[0.2em] inline-flex items-center gap-2 transition-colors disabled:opacity-45"
              >
                <Send className="w-3.5 h-3.5" />
                {sending ? 'Sending Broadcast...' : `Send to ${targetCount} Subscriber${targetCount === 1 ? '' : 's'}`}
              </button>
            </div>
          </form>

          {/* Sent Campaign History */}
          <div className="oz-card border oz-border p-6">
            <h3 className="font-serif text-2xl oz-text mb-4 flex items-center gap-2">
              <Clock className="w-5 h-5 text-[#C6A15B]" /> Broadcast History ({campaigns.length})
            </h3>
            {campaigns.length === 0 ? (
              <p className="text-xs oz-muted">No newsletter broadcasts sent yet.</p>
            ) : (
              <div className="space-y-3">
                {campaigns.map(c => (
                  <div key={c._id} className="p-4 oz-card-alt border oz-border">
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                      <p className="text-xs font-semibold oz-text">{c.subject}</p>
                      <span className="px-2 py-0.5 bg-[#111111] dark:bg-[#C6A15B] text-[#D4AF76] dark:text-[#111111] text-[9.5px] uppercase tracking-[0.16em] font-semibold">
                        {c.deliveredCount}/{c.recipientCount} · {c.deliveryMode}
                      </span>
                    </div>
                    <p className="text-xs oz-muted line-clamp-2">{c.body}</p>
                    <p className="text-[10.5px] oz-muted mt-2 flex items-center gap-1.5">
                      <CheckCircle2 className="w-3 h-3 text-[#C6A15B]" />
                      Sent by {c.sentByName} · {formatDate(c.createdAt)}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right: All Subscribed Emails List */}
        <div className="xl:col-span-5 space-y-4">
          <div className="oz-card border oz-border p-6">
            <h3 className="font-serif text-2xl oz-text mb-4">Subscribed Emails ({subscribers.length})</h3>

            {/* Add subscriber manually */}
            <form onSubmit={handleAddSubscriber} className="flex gap-2 mb-4">
              <input
                type="email"
                required
                value={newEmail}
                onChange={e => setNewEmail(e.target.value)}
                placeholder="Add email manually..."
                className="flex-1 px-3 py-2 oz-input border text-xs"
              />
              <button
                type="submit"
                disabled={adding}
                className="px-3.5 py-2 bg-[#111111] dark:bg-[#C6A15B] text-[#D4AF76] dark:text-[#111111] text-[10.5px] uppercase tracking-[0.16em] font-semibold inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> Add
              </button>
            </form>

            {/* Search & Select All */}
            <div className="flex items-center gap-2 mb-4">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 oz-muted absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  placeholder="Filter subscriber emails..."
                  className="w-full pl-8 pr-3 py-2 oz-input border text-xs"
                />
              </div>
              {filteredSubscribers.length > 0 && (
                <button
                  type="button"
                  onClick={toggleSelectAll}
                  className="px-3 py-2 border oz-border text-[10.5px] uppercase tracking-[0.14em] oz-text hover:border-[#C6A15B] whitespace-nowrap"
                >
                  {selectedIds.length === filteredSubscribers.length ? 'Deselect All' : 'Select All'}
                </button>
              )}
            </div>

            {isLoading ? (
              <div className="space-y-2">
                {[1, 2, 3, 4].map(i => (
                  <div key={i} className="h-11 orynza-skeleton" />
                ))}
              </div>
            ) : filteredSubscribers.length === 0 ? (
              <div className="py-10 text-center text-xs oz-muted">
                No subscribed emails found. Subscribers who sign up on the storefront appear here automatically.
              </div>
            ) : (
              <div className="divide-y divide-[var(--oz-border)] max-h-[540px] overflow-y-auto pr-1">
                {filteredSubscribers.map(sub => {
                  const checked = selectedIds.includes(sub._id);
                  return (
                    <div key={sub._id} className="py-3 flex items-center justify-between gap-3">
                      <label className="flex items-center gap-3 min-w-0 cursor-pointer flex-1">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleSelect(sub._id)}
                          className="accent-[#C6A15B] shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-medium oz-text truncate">{sub.email}</p>
                          <p className="text-[10.5px] oz-muted">Joined {formatDate(sub.createdAt)}</p>
                        </div>
                      </label>
                      <button
                        type="button"
                        onClick={() => handleRemoveSubscriber(sub._id, sub.email)}
                        aria-label={`Remove ${sub.email}`}
                        className="p-1.5 text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 rounded-xs shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
