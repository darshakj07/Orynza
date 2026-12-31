'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ShieldCheck, UserPlus } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/components/providers/AppProviders';

interface StaffUser {
  _id: string;
  name: string;
  email: string;
  phone: string;
  role: 'superadmin' | 'admin' | 'subadmin';
  permissions: string[];
}

export default function AdminPermissionsPage() {
  const { notify } = useAuth();
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    role: 'subadmin' as 'admin' | 'subadmin',
    permissions: ['dashboardAccess', 'productManagement', 'productModeration']
  });

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['admin-staff'],
    queryFn: () =>
      apiFetch<{ success: boolean; staff: StaffUser[]; allPermissions: string[] }>('/admin/staff')
  });

  const staff = data?.staff || [];
  const allPermissions = data?.allPermissions || [];

  const toggleNewPerm = (p: string) => {
    setForm(prev => ({
      ...prev,
      permissions: prev.permissions.includes(p)
        ? prev.permissions.filter(x => x !== p)
        : [...prev.permissions, p]
    }));
  };

  const createStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiFetch<{ success: boolean; message: string }>('/admin/staff', {
        method: 'POST',
        body: JSON.stringify(form)
      });
      if (res.success) {
        notify(res.message, 'success');
        setForm({
          name: '',
          email: '',
          phone: '',
          password: '',
          role: 'subadmin',
          permissions: ['dashboardAccess', 'productManagement', 'productModeration']
        });
        refetch();
      }
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : 'Failed to create staff', 'error');
    }
  };

  const toggleExistingPerm = async (member: StaffUser, perm: string) => {
    const next = member.permissions.includes(perm)
      ? member.permissions.filter(p => p !== perm)
      : [...member.permissions, perm];
    try {
      const res = await apiFetch<{ success: boolean; message: string }>(`/admin/staff/${member._id}/permissions`, {
        method: 'PUT',
        body: JSON.stringify({ role: member.role, permissions: next })
      });
      if (res.success) {
        notify('Permissions updated', 'success');
        refetch();
      }
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : 'Permission update failed', 'error');
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <p className="text-[11px] uppercase tracking-[0.26em] text-[#C6A15B] font-semibold">Super Admin Authority</p>
        <h2 className="font-serif text-3xl oz-text">Admin &amp; Sub-Admin RBAC Matrix</h2>
      </div>

      {/* Create Staff Form */}
      <form onSubmit={createStaff} className="oz-card border oz-border p-6 space-y-5">
        <h3 className="font-serif text-2xl oz-text flex items-center gap-2">
          <UserPlus className="w-5 h-5 text-[#C6A15B]" /> Provision Admin or Sub-Admin Account
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <input required placeholder="Full Name" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} className="px-3 py-2 oz-input border text-xs" />
          <input required type="email" placeholder="Work Email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} className="px-3 py-2 oz-input border text-xs" />
          <input required placeholder="10-digit Phone" maxLength={10} value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} className="px-3 py-2 oz-input border text-xs" />
          <input required type="password" placeholder="Temporary Password" value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} className="px-3 py-2 oz-input border text-xs" />
          <select value={form.role} onChange={e => setForm({ ...form, role: e.target.value as 'admin' | 'subadmin' })} className="px-3 py-2 oz-input border text-xs">
            <option value="subadmin">Sub-Admin</option>
            <option value="admin">Admin</option>
          </select>
        </div>

        <div>
          <p className="text-[11px] uppercase tracking-wider oz-muted font-semibold mb-2">Assign Granular Permissions</p>
          <div className="flex flex-wrap gap-2">
            {allPermissions.map(p => (
              <button
                key={p}
                type="button"
                onClick={() => toggleNewPerm(p)}
                className={`px-3 py-1.5 text-[11px] border transition-colors ${
                  form.permissions.includes(p)
                    ? 'bg-[#C6A15B] text-[#111111] border-[#C6A15B] font-semibold'
                    : 'oz-input oz-muted hover:border-[#C6A15B]'
                }`}
              >
                {p}
              </button>
            ))}
          </div>
        </div>

        <button type="submit" className="px-6 py-3 bg-[#111111] dark:bg-[#C6A15B] text-[#D4AF76] dark:text-[#111111] text-xs font-semibold uppercase tracking-[0.2em]">
          Create Staff Account
        </button>
      </form>

      {/* Existing Staff List */}
      {isLoading ? (
        <div className="h-48 orynza-skeleton" />
      ) : (
        <div className="space-y-4">
          {staff.map(member => (
            <div key={member._id} className="oz-card border oz-border p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div>
                  <p className="font-serif text-xl oz-text">
                    {member.name}{' '}
                    <span className="text-xs font-sans uppercase tracking-widest text-[#C6A15B] font-semibold ml-2">
                      {member.role}
                    </span>
                  </p>
                  <p className="text-xs oz-muted">{member.email}</p>
                </div>
                {member.role === 'superadmin' && (
                  <span className="inline-flex items-center gap-1.5 text-xs text-[#C6A15B] font-medium">
                    <ShieldCheck className="w-4 h-4" /> Full Platform Authority (Including Product Management)
                  </span>
                )}
              </div>

              {member.role !== 'superadmin' && (
                <div className="flex flex-wrap gap-2 pt-3 border-t oz-border">
                  {allPermissions.map(perm => {
                    const active = member.permissions.includes(perm);
                    return (
                      <button
                        key={perm}
                        type="button"
                        onClick={() => toggleExistingPerm(member, perm)}
                        className={`px-2.5 py-1 text-[10.5px] border transition-colors ${
                          active
                            ? 'bg-[#C6A15B]/20 text-[#C6A15B] border-[#C6A15B] font-semibold'
                            : 'oz-input oz-muted hover:border-[#C6A15B]'
                        }`}
                      >
                        {active ? '✓ ' : '+ '}
                        {perm}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
