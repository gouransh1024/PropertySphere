'use client';

import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { FileText, RefreshCw, ShieldCheck } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { RoleGate } from '@/components/RoleGate';
import { StatusBadge } from '@/components/StatusBadge';
import { apiFetch, formatINR } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';

export default function LeasesPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [notice, setNotice] = useState('');

  const { data } = useQuery({
    queryKey: ['leases-all', user?.id],
    queryFn: () => apiFetch<{ data: any[] }>('/leases'),
    enabled: !!user,
  });

  const renewLease = async (id: string) => {
    setNotice('');
    try {
      await apiFetch(`/leases/${id}/renew`, {
        method: 'POST',
        body: JSON.stringify({ months: 12 }),
      });
      setNotice('Lease renewed for 12 additional months.');
      qc.invalidateQueries({ queryKey: ['leases-all'] });
    } catch (err: any) {
      setNotice(err.message);
    }
  };

  return (
    <AppShell>
      <RoleGate allowed={['admin', 'owner', 'broker', 'active_tenant', 'prospective_tenant']}>
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="text-3xl font-extrabold text-white flex items-center gap-2.5">
                <FileText className="w-7 h-7 text-neon" /> Lease Lifecycle Dashboard
              </h1>
              <p className="text-sm text-slate-400 mt-1">
                Protected by PostgreSQL GiST exclusion constraint &amp; server-side overlap checks.
              </p>
            </div>
            <span className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-emerald-400/15 border border-emerald-400/35 text-emerald-300 text-xs font-semibold">
              <ShieldCheck className="w-4 h-4" /> No-Overlap Guard Active
            </span>
          </div>

          {notice && (
            <div className="p-4 rounded-2xl bg-neon/10 border border-neon/35 text-neon text-xs font-medium">{notice}</div>
          )}

          <div className="glass-panel rounded-3xl p-6 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-xs text-slate-400 uppercase border-b border-white/10">
                <tr>
                  <th className="py-3 pr-4">Property / Unit</th>
                  <th className="py-3 pr-4">Tenant</th>
                  <th className="py-3 pr-4">Term</th>
                  <th className="py-3 pr-4">Monthly Rent</th>
                  <th className="py-3 pr-4">E-Sign</th>
                  <th className="py-3 pr-4">Status</th>
                  <th className="py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {(data?.data ?? []).map((l) => (
                  <tr key={l.id}>
                    <td className="py-3.5 pr-4">
                      <div className="font-semibold text-white">{l.propertyName}</div>
                      <div className="text-xs text-lavender-soft">Unit {l.unitNumber}</div>
                    </td>
                    <td className="py-3.5 pr-4 text-slate-300">{l.tenantName}</td>
                    <td className="py-3.5 pr-4 text-xs text-slate-300">{l.startDate} → {l.endDate}</td>
                    <td className="py-3.5 pr-4 font-semibold text-neon">{formatINR(l.monthlyRent)}</td>
                    <td className="py-3.5 pr-4 text-xs text-slate-400">
                      {l.isSandboxEsign ? 'Sandbox (Non-Binding)' : 'Verified'}
                    </td>
                    <td className="py-3.5 pr-4"><StatusBadge status={l.status} /></td>
                    <td className="py-3.5 text-right">
                      {user && ['owner', 'admin'].includes(user.role) && l.status === 'active' ? (
                        <button onClick={() => renewLease(l.id)} className="bubble-btn bubble-lavender text-xs px-3 py-1.5">
                          <RefreshCw className="w-3.5 h-3.5" /> Renew +12m
                        </button>
                      ) : (
                        <span className="text-xs text-slate-500">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </RoleGate>
    </AppShell>
  );
}
