'use client';

import { useAuth } from '@/components/providers/AppProviders';
import { ProductModerationTable } from '@/components/dashboard/ProductModerationTable';

export default function SubAdminAssignedModulesPage() {
  const { user } = useAuth();
  const perms = user?.permissions || [];

  return (
    <div className="space-y-8">
      <div>
        <p className="text-[11px] uppercase tracking-[0.26em] text-[#C6A15B] font-semibold">Authorized Operations</p>
        <h2 className="font-serif text-3xl oz-text">Assigned Modules</h2>
      </div>

      {perms.includes('productModeration') ? (
        <ProductModerationTable defaultStatus="Pending" />
      ) : (
        <div className="oz-card border oz-border p-8 text-xs oz-muted">
          Your active permissions: <strong className="oz-text">{perms.join(', ') || 'None assigned'}</strong>.
          Contact Super Admin if you require <code className="oz-text">productModeration</code> or additional module privileges.
        </div>
      )}
    </div>
  );
}
