'use client';

import { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiFetch, formatDate } from '@/lib/api';
import { useAuth } from '@/components/providers/AppProviders';
import type { Category, PlatformSettings } from '@/types';

export default function AdminAnalyticsSettingsPage() {
  const { user, notify } = useAuth();
  const [tab, setTab] = useState<'audit' | 'categories' | 'settings' | 'buyers'>('audit');

  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');
  const [settingsForm, setSettingsForm] = useState({ announcementText: '', defaultCommissionRate: 8, supportEmail: '' });

  const { data: auditData } = useQuery({
    queryKey: ['admin-audits'],
    queryFn: () =>
      apiFetch<{
        success: boolean;
        logs: Array<{ _id: string; actorName: string; actorRole: string; action: string; module: string; details: string; createdAt: string }>;
      }>('/admin/audit-logs'),
    enabled: tab === 'audit'
  });

  const { data: catData, refetch: refetchCats } = useQuery({
    queryKey: ['admin-categories'],
    queryFn: () => apiFetch<{ success: boolean; categories: Category[] }>('/admin/categories'),
    enabled: tab === 'categories'
  });

  const { data: settingsData } = useQuery({
    queryKey: ['admin-settings'],
    queryFn: () => apiFetch<{ success: boolean; settings: PlatformSettings }>('/admin/settings'),
    enabled: tab === 'settings'
  });

  const { data: usersData, refetch: refetchUsers } = useQuery({
    queryKey: ['admin-users'],
    queryFn: () =>
      apiFetch<{
        success: boolean;
        users: Array<{ _id: string; name: string; email: string; role: string; isBlocked: boolean; createdAt: string }>;
      }>('/admin/users'),
    enabled: tab === 'buyers'
  });

  useEffect(() => {
    if (settingsData?.settings) {
      setSettingsForm({
        announcementText: settingsData.settings.announcementText || '',
        defaultCommissionRate: settingsData.settings.defaultCommissionRate ?? 8,
        supportEmail: settingsData.settings.supportEmail || ''
      });
    }
  }, [settingsData]);

  const createCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiFetch<{ success: boolean; message: string }>('/admin/categories', {
        method: 'POST',
        body: JSON.stringify({ name: catName, description: catDesc })
      });
      if (res.success) {
        notify(res.message, 'success');
        setCatName('');
        setCatDesc('');
        refetchCats();
      }
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : 'Failed to create category', 'error');
    }
  };

  const saveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiFetch<{ success: boolean; message: string }>('/admin/settings', {
        method: 'PUT',
        body: JSON.stringify(settingsForm)
      });
      if (res.success) notify(res.message, 'success');
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : 'Failed to save settings', 'error');
    }
  };

  const toggleBlock = async (uid: string, currentlyBlocked: boolean) => {
    try {
      const endpoint = currentlyBlocked ? `/admin/users/${uid}/unblock` : `/admin/users/${uid}/block`;
      const res = await apiFetch<{ success: boolean; message: string }>(endpoint, {
        method: 'POST',
        body: JSON.stringify({ blockReason: 'Compliance action' })
      });
      if (res.success) {
        notify(res.message, 'success');
        refetchUsers();
      }
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : 'Action denied', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] uppercase tracking-[0.26em] text-[#C6A15B] font-semibold">Platform Governance</p>
        <h2 className="font-serif text-3xl oz-text">Audit Logs, Categories &amp; Settings</h2>
      </div>

      <div className="flex flex-wrap gap-2">
        {[
          { id: 'audit' as const, label: 'Audit Logs' },
          { id: 'categories' as const, label: 'Jewellery Categories' },
          { id: 'buyers' as const, label: 'Buyers & Users' },
          ...(user?.role === 'superadmin' ? [{ id: 'settings' as const, label: 'Platform Settings' }] : [])
        ].map(t => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-4 py-2 text-[11px] uppercase tracking-[0.16em] border transition-colors ${
              tab === t.id
                ? 'bg-[#C6A15B] text-[#111111] border-[#C6A15B] font-semibold'
                : 'oz-card oz-muted oz-border hover:border-[#C6A15B]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'audit' && (
        <div className="oz-card border oz-border overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[640px]">
            <thead className="border-b oz-border text-[10px] uppercase tracking-wider oz-muted">
              <tr>
                <th className="p-4">Timestamp</th>
                <th className="p-4">Actor</th>
                <th className="p-4">Action</th>
                <th className="p-4">Module</th>
                <th className="p-4">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--oz-border)]">
              {(auditData?.logs || []).map(l => (
                <tr key={l._id}>
                  <td className="p-4 oz-muted">{formatDate(l.createdAt)}</td>
                  <td className="p-4 oz-text">{l.actorName} <span className="text-[#C6A15B] font-medium">({l.actorRole})</span></td>
                  <td className="p-4 font-semibold text-[#C6A15B]">{l.action}</td>
                  <td className="p-4 uppercase text-[10px] oz-text">{l.module}</td>
                  <td className="p-4 oz-muted">{l.details}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'categories' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form onSubmit={createCategory} className="lg:col-span-4 oz-card border oz-border p-6 space-y-4 self-start">
            <h3 className="font-serif text-2xl oz-text">Add Jewellery Category</h3>
            <input
              required
              value={catName}
              onChange={e => setCatName(e.target.value)}
              placeholder="Category Name"
              className="w-full px-3 py-2 oz-input border text-xs"
            />
            <textarea
              rows={3}
              value={catDesc}
              onChange={e => setCatDesc(e.target.value)}
              placeholder="Editorial description..."
              className="w-full px-3 py-2 oz-input border text-xs"
            />
            <button type="submit" className="w-full py-2.5 bg-[#111111] dark:bg-[#C6A15B] text-[#D4AF76] dark:text-[#111111] text-xs font-semibold uppercase tracking-[0.2em]">
              Add Category
            </button>
          </form>

          <div className="lg:col-span-8 oz-card border oz-border p-6">
            <h3 className="font-serif text-2xl oz-text mb-4">Active Jewellery Categories ({catData?.categories?.length || 0})</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {(catData?.categories || []).map(c => (
                <div key={c._id} className="p-3.5 oz-card-alt border oz-border flex justify-between items-center text-xs">
                  <div>
                    <p className="font-semibold oz-text">{c.name}</p>
                    <p className="text-[10px] oz-muted">{c.slug}</p>
                  </div>
                  <span className="px-2 py-0.5 oz-card border oz-border text-[#C6A15B] text-[10px] font-semibold">
                    {c.productCount || 0} pieces
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'buyers' && (
        <div className="oz-card border oz-border overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[640px]">
            <thead className="border-b oz-border text-[10px] uppercase tracking-wider oz-muted">
              <tr>
                <th className="p-4">Name</th>
                <th className="p-4">Email</th>
                <th className="p-4">Role</th>
                <th className="p-4">Status</th>
                <th className="p-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--oz-border)]">
              {(usersData?.users || []).map(u => (
                <tr key={u._id}>
                  <td className="p-4 font-medium oz-text">{u.name}</td>
                  <td className="p-4 oz-muted">{u.email}</td>
                  <td className="p-4 uppercase text-[10px] text-[#C6A15B] font-semibold">{u.role}</td>
                  <td className="p-4 oz-text">{u.isBlocked ? 'Suspended' : 'Active'}</td>
                  <td className="p-4 text-right">
                    {u.role !== 'superadmin' && (
                      <button
                        type="button"
                        onClick={() => toggleBlock(u._id, u.isBlocked)}
                        className="px-3 py-1 border border-[#C6A15B]/55 text-[#C6A15B] hover:bg-[#C6A15B]/10 text-[10px] uppercase font-semibold"
                      >
                        {u.isBlocked ? 'Reactivate' : 'Suspend'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'settings' && user?.role === 'superadmin' && (
        <form onSubmit={saveSettings} className="oz-card border oz-border p-6 max-w-2xl space-y-4">
          <h3 className="font-serif text-2xl oz-text">Global Platform Configuration</h3>
          <div>
            <label className="block text-[11px] oz-muted mb-1 font-medium">Luxury Announcement Bar Text</label>
            <input
              value={settingsForm.announcementText}
              onChange={e => setSettingsForm({ ...settingsForm, announcementText: e.target.value })}
              className="w-full px-3.5 py-2.5 oz-input border text-xs"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[11px] oz-muted mb-1 font-medium">Default Commission Rate (%)</label>
              <input
                type="number"
                min={0}
                max={40}
                value={settingsForm.defaultCommissionRate}
                onChange={e => setSettingsForm({ ...settingsForm, defaultCommissionRate: Number(e.target.value) })}
                className="w-full px-3.5 py-2.5 oz-input border text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] oz-muted mb-1 font-medium">Concierge Email</label>
              <input
                value={settingsForm.supportEmail}
                onChange={e => setSettingsForm({ ...settingsForm, supportEmail: e.target.value })}
                className="w-full px-3.5 py-2.5 oz-input border text-xs"
              />
            </div>
          </div>
          <button type="submit" className="px-6 py-3 bg-[#111111] dark:bg-[#C6A15B] text-[#D4AF76] dark:text-[#111111] text-xs font-semibold uppercase tracking-[0.2em]">
            Save Platform Settings
          </button>
        </form>
      )}
    </div>
  );
}
