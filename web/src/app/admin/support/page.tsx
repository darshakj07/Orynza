'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  LifeBuoy,
  Search,
  CheckCircle2,
  Clock,
  AlertCircle,
  MessageSquareReply,
  Trash2,
  Package
} from 'lucide-react';
import { apiFetch, formatDate } from '@/lib/api';
import { useAuth } from '@/components/providers/AppProviders';
import { LuxuryModal } from '@/components/ui/LuxuryMotion';
import type { SupportTicket } from '@/types';

const STATUS_TABS = ['All', 'Open', 'In Progress', 'Resolved', 'Closed'] as const;

function statusBadgeClass(status: SupportTicket['status']) {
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

function priorityBadgeClass(priority?: string) {
  if (priority === 'Urgent') return 'text-rose-600 dark:text-rose-400 font-semibold';
  if (priority === 'High') return 'text-amber-700 dark:text-amber-300 font-semibold';
  return 'oz-muted';
}

export default function AdminSupportPage() {
  const { notify } = useAuth();
  const [statusFilter, setStatusFilter] = useState<(typeof STATUS_TABS)[number]>('All');
  const [search, setSearch] = useState('');
  const [activeTicket, setActiveTicket] = useState<SupportTicket | null>(null);
  const [replyText, setReplyText] = useState('');
  const [nextStatus, setNextStatus] = useState<SupportTicket['status']>('Resolved');
  const [saving, setSaving] = useState(false);

  const queryStr = new URLSearchParams({
    ...(statusFilter !== 'All' ? { status: statusFilter } : {}),
    ...(search.trim() ? { q: search.trim() } : {})
  }).toString();

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['admin-tickets', queryStr],
    queryFn: () =>
      apiFetch<{
        success: boolean;
        tickets: SupportTicket[];
        counts: { total: number; open: number; inProgress: number; resolved: number; closed: number };
      }>(`/admin/tickets${queryStr ? `?${queryStr}` : ''}`)
  });

  const tickets = data?.tickets || [];
  const counts = data?.counts || { total: 0, open: 0, inProgress: 0, resolved: 0, closed: 0 };

  const openResolveModal = (ticket: SupportTicket) => {
    setActiveTicket(ticket);
    setReplyText(ticket.adminReply || '');
    setNextStatus(ticket.status === 'Open' ? 'Resolved' : ticket.status);
  };

  const handleResolveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTicket) return;
    setSaving(true);
    try {
      const res = await apiFetch<{ success: boolean; message: string }>(
        `/admin/tickets/${activeTicket._id}/resolve`,
        {
          method: 'POST',
          body: JSON.stringify({
            status: nextStatus,
            adminReply: replyText
          })
        }
      );
      if (res.success) {
        notify(res.message, 'success');
        setActiveTicket(null);
        await refetch();
      }
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : 'Failed to update ticket', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await apiFetch(`/admin/tickets/${id}`, { method: 'DELETE' });
      notify('Ticket deleted', 'info');
      await refetch();
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : 'Failed to delete ticket', 'error');
    }
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] uppercase tracking-[0.28em] text-[#C6A15B] font-semibold">
            Client Care &amp; Resolution Desk
          </p>
          <h2 className="font-serif text-3xl sm:text-4xl oz-text">Support Tickets &amp; Inquiries</h2>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total Tickets', value: counts.total, icon: LifeBuoy, tone: 'text-[#C6A15B]' },
          { label: 'Open / Needs Action', value: counts.open, icon: AlertCircle, tone: 'text-rose-500' },
          { label: 'In Progress', value: counts.inProgress, icon: Clock, tone: 'text-amber-500' },
          { label: 'Resolved', value: counts.resolved + counts.closed, icon: CheckCircle2, tone: 'text-emerald-500' }
        ].map(card => (
          <div key={card.label} className="oz-card border oz-border p-5 flex items-center justify-between">
            <div>
              <p className="text-[10.5px] uppercase tracking-[0.18em] oz-muted font-semibold">{card.label}</p>
              <p className="font-serif text-3xl oz-text mt-1">{card.value}</p>
            </div>
            <card.icon className={`w-6 h-6 ${card.tone}`} />
          </div>
        ))}
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap gap-2">
          {STATUS_TABS.map(st => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3.5 py-2 text-[11px] uppercase tracking-[0.16em] font-semibold border transition-colors ${
                statusFilter === st
                  ? 'bg-[#111111] dark:bg-[#C6A15B] text-[#D4AF76] dark:text-[#111111] border-[#111111] dark:border-[#C6A15B]'
                  : 'oz-card oz-text oz-border hover:border-[#C6A15B]'
              }`}
            >
              {st}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-3.5 h-3.5 oz-muted absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search ticket #, email, order..."
            className="w-full pl-8 pr-3 py-2 oz-input border text-xs"
          />
        </div>
      </div>

      {/* Ticket List */}
      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3].map(i => (
            <div key={i} className="h-32 orynza-skeleton" />
          ))}
        </div>
      ) : tickets.length === 0 ? (
        <div className="oz-card border oz-border p-14 text-center">
          <LifeBuoy className="w-8 h-8 text-[#C6A15B]/70 mx-auto mb-3" />
          <p className="font-serif text-2xl oz-text">No Support Tickets Found</p>
          <p className="text-xs oz-muted mt-1">Customer inquiries and support tickets submitted from Contact &amp; Account appear here.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {tickets.map(ticket => (
            <div key={ticket._id} className="oz-card border oz-border p-6">
              <div className="flex flex-wrap items-start justify-between gap-3 pb-4 mb-4 border-b oz-border">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-semibold text-[#C6A15B]">
                      {ticket.ticketNumber || `TKT-${ticket._id.slice(-6).toUpperCase()}`}
                    </span>
                    <span className={`px-2.5 py-0.5 border text-[10px] uppercase tracking-[0.16em] font-semibold ${statusBadgeClass(ticket.status || 'Open')}`}>
                      {ticket.status || 'Open'}
                    </span>
                    {ticket.category && (
                      <span className="px-2 py-0.5 oz-card-alt text-[10px] uppercase tracking-[0.14em] oz-muted">
                        {ticket.category}
                      </span>
                    )}
                    {ticket.priority && (
                      <span className={`text-[10.5px] uppercase tracking-[0.14em] ${priorityBadgeClass(ticket.priority)}`}>
                        · {ticket.priority} Priority
                      </span>
                    )}
                    {ticket.orderNumber && (
                      <span className="inline-flex items-center gap-1 text-[10.5px] oz-muted">
                        <Package className="w-3 h-3 text-[#C6A15B]" /> {ticket.orderNumber}
                      </span>
                    )}
                  </div>
                  <h3 className="font-serif text-xl oz-text">{ticket.subject}</h3>
                  <p className="text-xs oz-muted">
                    From <strong className="oz-text">{ticket.name}</strong> ({ticket.email}) · Submitted {formatDate(ticket.createdAt)}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => openResolveModal(ticket)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#111111] dark:bg-[#C6A15B] text-[#D4AF76] dark:text-[#111111] hover:opacity-90 text-[11px] uppercase tracking-[0.16em] font-semibold"
                  >
                    <MessageSquareReply className="w-3.5 h-3.5" />
                    {ticket.status === 'Resolved' || ticket.status === 'Closed' ? 'Update Reply' : 'Solve Ticket'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(ticket._id)}
                    aria-label="Delete ticket"
                    className="p-2 border oz-border text-rose-600 dark:text-rose-400 hover:bg-rose-500/10"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <p className="text-xs oz-text leading-relaxed whitespace-pre-wrap">{ticket.message}</p>

              {ticket.adminReply && (
                <div className="mt-4 p-4 oz-card-alt border-l-2 border-[#C6A15B]">
                  <p className="text-[10px] uppercase tracking-[0.18em] text-[#C6A15B] font-semibold mb-1">
                    Admin Resolution {ticket.resolvedByName ? `by ${ticket.resolvedByName}` : ''}
                    {ticket.resolvedAt ? ` · ${formatDate(ticket.resolvedAt)}` : ''}
                  </p>
                  <p className="text-xs oz-text leading-relaxed whitespace-pre-wrap">{ticket.adminReply}</p>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Solve / Respond Modal */}
      <LuxuryModal
        open={Boolean(activeTicket)}
        onClose={() => setActiveTicket(null)}
        title={`Resolve Ticket ${activeTicket?.ticketNumber || ''}`}
      >
        {activeTicket && (
          <form onSubmit={handleResolveSubmit} className="space-y-4">
            <div className="p-3.5 oz-card-alt border oz-border text-xs space-y-1">
              <p className="font-semibold oz-text">{activeTicket.subject}</p>
              <p className="oz-muted">
                {activeTicket.name} ({activeTicket.email})
                {activeTicket.orderNumber ? ` · Order ${activeTicket.orderNumber}` : ''}
              </p>
              <p className="oz-text pt-1 whitespace-pre-wrap">{activeTicket.message}</p>
            </div>

            <div>
              <label className="block text-[11px] uppercase tracking-[0.18em] oz-muted font-semibold mb-1.5">
                Update Ticket Status
              </label>
              <select
                value={nextStatus}
                onChange={e => setNextStatus(e.target.value as SupportTicket['status'])}
                className="w-full px-3.5 py-2.5 oz-input border text-xs"
              >
                <option value="Open">Open</option>
                <option value="In Progress">In Progress</option>
                <option value="Resolved">Resolved (Solved)</option>
                <option value="Closed">Closed</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] uppercase tracking-[0.18em] oz-muted font-semibold mb-1.5">
                Resolution / Reply to Customer *
              </label>
              <textarea
                required={nextStatus === 'Resolved' || nextStatus === 'Closed'}
                rows={5}
                value={replyText}
                onChange={e => setReplyText(e.target.value)}
                placeholder="Write a clear resolution message. The customer will see this in their Account → Support Tickets and receive an alert/email..."
                className="w-full p-3 oz-input border text-xs leading-relaxed"
              />
            </div>

            <button
              type="submit"
              disabled={saving}
              className="w-full py-3.5 bg-[#111111] dark:bg-[#C6A15B] hover:bg-[#C6A15B] dark:hover:bg-[#D4AF76] text-[#FAF7F0] dark:text-[#111111] hover:text-[#111111] text-xs font-semibold uppercase tracking-[0.2em] transition-colors disabled:opacity-50"
            >
              {saving ? 'Saving Resolution...' : `Save & Mark as ${nextStatus}`}
            </button>
          </form>
        )}
      </LuxuryModal>
    </div>
  );
}
