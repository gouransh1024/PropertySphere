'use client';

import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Wrench } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { RoleGate } from '@/components/RoleGate';
import { StatusBadge } from '@/components/StatusBadge';
import { apiFetch, formatINR } from '@/lib/api';

export default function FacilityPortalPage() {
  const qc = useQueryClient();
  const [notice, setNotice] = useState('');
  const { data } = useQuery({
    queryKey: ['facility-maintenance'],
    queryFn: () => apiFetch<{ data: any[] }>('/maintenance'),
  });

  const updateTicket = async (id: string, status: string, actualCost?: number) => {
    setNotice('');
    try {
      await apiFetch(`/maintenance/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          status,
          actualCost,
          resolutionNote: status === 'resolved' ? 'Completed and verified by Facility Ops.' : undefined,
        }),
      });
      setNotice(`Ticket ${id} updated to "${status}".`);
      qc.invalidateQueries({ queryKey: ['facility-maintenance'] });
    } catch (err: any) {
      setNotice(err.message);
    }
  };

  return (
    <AppShell>
      <RoleGate allowed={['facility_manager']}>
        <div className="space-y-6">
          <div>
            <h1 className="text-3xl font-extrabold text-white flex items-center gap-2.5">
              <Wrench className="w-7 h-7 text-indigo-400" /> Facility Operations Center
            </h1>
            <p className="text-sm text-slate-400 mt-1">
              Manage assigned maintenance work orders, update status workflows, and record final repair costs.
            </p>
          </div>

          {notice && (
            <div className="p-4 rounded-2xl bg-neon/10 border border-neon/35 text-neon text-xs font-medium">
              {notice}
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {(data?.data ?? []).map((t) => (
              <div key={t.id} className="glass-panel rounded-3xl p-5 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs text-lavender-soft">{t.propertyName} · Unit {t.unitNumber}</div>
                    <h3 className="text-lg font-bold text-white mt-0.5">{t.title}</h3>
                    <p className="text-xs text-slate-400 mt-1">{t.description}</p>
                  </div>
                  <div className="flex flex-col items-end gap-1.5 shrink-0">
                    <StatusBadge status={t.status} />
                    <StatusBadge status={t.priority} />
                  </div>
                </div>
                <div className="flex flex-wrap justify-between text-xs text-slate-300 border-t border-white/10 pt-3">
                  <span>Category: <strong className="capitalize text-white">{t.category}</strong></span>
                  <span>Est. Cost: <strong className="text-lavender-soft">{formatINR(t.estimatedCost)}</strong></span>
                  <span>Actual: <strong className="text-neon">{t.actualCost ? formatINR(t.actualCost) : '—'}</strong></span>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button onClick={() => updateTicket(t.id, 'in_progress')} className="bubble-btn bubble-lavender text-xs px-3.5 py-1.5">Start Work</button>
                  <button onClick={() => updateTicket(t.id, 'resolved', t.estimatedCost)} className="bubble-btn bubble-neon text-xs px-3.5 py-1.5">Resolve</button>
                  <button onClick={() => updateTicket(t.id, 'closed', t.actualCost ?? t.estimatedCost)} className="bubble-btn bubble-ghost text-xs px-3.5 py-1.5">Close</button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </RoleGate>
    </AppShell>
  );
}
