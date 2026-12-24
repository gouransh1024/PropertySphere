'use client';

import React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Calendar, MessageSquare, Users } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { RoleGate } from '@/components/RoleGate';
import { StatusBadge } from '@/components/StatusBadge';
import { apiFetch, formatINR } from '@/lib/api';

export default function BrokerCrmPage() {
  const qc = useQueryClient();
  const { data: listingsRes } = useQuery({
    queryKey: ['broker-listings'],
    queryFn: () => apiFetch<{ data: any[] }>('/listings?mine=true'),
  });
  const { data: inquiriesRes } = useQuery({
    queryKey: ['broker-inquiries'],
    queryFn: () => apiFetch<{ data: any[] }>('/inquiries'),
  });
  const { data: visitsRes } = useQuery({
    queryKey: ['broker-visits'],
    queryFn: () => apiFetch<{ data: any[] }>('/visits'),
  });

  const updateInquiry = async (id: string, status: string) => {
    await apiFetch(`/inquiries/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) });
    qc.invalidateQueries({ queryKey: ['broker-inquiries'] });
  };

  const updateVisit = async (id: string, status: string) => {
    await apiFetch(`/visits/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) });
    qc.invalidateQueries({ queryKey: ['broker-visits'] });
  };

  return (
    <AppShell>
      <RoleGate allowed={['broker']}>
        <div className="space-y-6">
          <div>
            <h1 className="text-3xl font-extrabold text-white flex items-center gap-2.5">
              <Users className="w-7 h-7 text-sky-400" /> Broker CRM Pipeline
            </h1>
            <p className="text-sm text-slate-400 mt-1">
              Manage your assigned listings, prospective tenant inquiries, and scheduled property walkthroughs.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="glass-panel rounded-3xl p-6 space-y-4">
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <MessageSquare className="w-5 h-5 text-neon" /> Active Inquiries
              </h2>
              <div className="space-y-3">
                {(inquiriesRes?.data ?? []).map((inq) => (
                  <div key={inq.id} className="rounded-2xl bg-obsidian/70 border border-white/10 p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-semibold text-white text-sm">{inq.tenantName}</div>
                        <div className="text-xs text-lavender-soft">{inq.listingTitle}</div>
                      </div>
                      <StatusBadge status={inq.status} />
                    </div>
                    <p className="text-xs text-slate-300">{inq.message}</p>
                    <div className="flex flex-wrap gap-2">
                      {['contacted', 'scheduled', 'closed'].map((st) => (
                        <button key={st} onClick={() => updateInquiry(inq.id, st)} className="bubble-btn bubble-ghost text-[11px] px-3 py-1">
                          Mark {st}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="glass-panel rounded-3xl p-6 space-y-4">
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <Calendar className="w-5 h-5 text-lavender" /> Site Visits
              </h2>
              <div className="space-y-3">
                {(visitsRes?.data ?? []).map((v) => (
                  <div key={v.id} className="rounded-2xl bg-obsidian/70 border border-white/10 p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-semibold text-white text-sm">{v.listingTitle}</div>
                        <div className="text-xs text-slate-400">
                          {v.tenantName} · {new Date(v.scheduledAt).toLocaleString()}
                        </div>
                      </div>
                      <StatusBadge status={v.status} />
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button onClick={() => updateVisit(v.id, 'confirmed')} className="bubble-btn bubble-neon text-[11px] px-3 py-1">Confirm</button>
                      <button onClick={() => updateVisit(v.id, 'completed')} className="bubble-btn bubble-lavender text-[11px] px-3 py-1">Complete</button>
                      <button onClick={() => updateVisit(v.id, 'cancelled')} className="bubble-btn bubble-ghost text-[11px] px-3 py-1">Cancel</button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="glass-panel rounded-3xl p-6 space-y-4">
            <h2 className="text-lg font-bold text-white">Assigned Listings</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {(listingsRes?.data ?? []).map((l) => (
                <div key={l.id} className="rounded-2xl bg-obsidian/70 border border-white/10 p-4 flex items-center justify-between gap-4">
                  <div>
                    <div className="font-bold text-white text-sm">{l.title}</div>
                    <div className="text-xs text-slate-400">{l.property?.city} · {l.viewsCount} views</div>
                  </div>
                  <div className="text-right">
                    <div className="font-bold text-neon text-sm">{formatINR(l.askingRent)}</div>
                    <StatusBadge status={l.status} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </RoleGate>
    </AppShell>
  );
}
