'use client';

import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Activity, ShieldAlert, ShieldCheck, Users, Zap } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { RoleGate } from '@/components/RoleGate';
import { apiFetch, ROLE_META, UserRole } from '@/lib/api';

const SCENARIOS = [
  { key: 'overlapping_lease', label: 'Overlapping Lease' },
  { key: 'duplicate_application', label: 'Duplicate Application' },
  { key: 'payment_mismatch', label: 'Payment Replay' },
  { key: 'document_exposure', label: 'Document Exposure' },
];

export default function AdminCenterPage() {
  const qc = useQueryClient();
  const [simResult, setSimResult] = useState<any>(null);

  const { data } = useQuery({
    queryKey: ['admin-overview'],
    queryFn: () => apiFetch<{ data: any }>('/admin/overview'),
  });

  const runSimulation = async (scenario: string) => {
    const res = await apiFetch<{ data: any }>('/admin/incidents/simulate', {
      method: 'POST',
      body: JSON.stringify({ scenario }),
    });
    setSimResult(res.data);
    qc.invalidateQueries({ queryKey: ['admin-overview'] });
  };

  const counts = data?.data?.counts ?? {};
  const users = data?.data?.users ?? [];
  const auditLogs = data?.data?.auditLogs ?? [];

  return (
    <AppShell>
      <RoleGate allowed={['admin']}>
        <div className="space-y-6">
          <div>
            <h1 className="text-3xl font-extrabold text-white flex items-center gap-2.5">
              <ShieldAlert className="w-7 h-7 text-neon" /> Admin Command Center
            </h1>
            <p className="text-sm text-slate-400 mt-1">
              Exclusive full-system visibility: users, security audit trail, and Assessment 15 incident simulator.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {[
              { label: 'Total Users', value: counts.users ?? 0, cls: 'text-neon' },
              { label: 'Properties', value: counts.properties ?? 0, cls: 'text-lavender-soft' },
              { label: 'Active Leases', value: counts.activeLeases ?? 0, cls: 'text-emerald-300' },
              { label: 'Open Tickets', value: counts.openMaintenance ?? 0, cls: 'text-amber-300' },
            ].map((k) => (
              <div key={k.label} className="glass-panel rounded-3xl p-5">
                <div className="text-xs text-slate-400">{k.label}</div>
                <div className={`text-3xl font-extrabold mt-1 ${k.cls}`}>{k.value}</div>
              </div>
            ))}
          </div>

          {/* Interactive Incident Simulator (Assessment 15) */}
          <div className="glass-panel rounded-3xl p-6 space-y-4 border-neon/25">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <Zap className="w-5 h-5 text-neon" /> Incident Simulation Lab (Assessment 15)
              </h2>
              <span className="text-xs text-slate-400">Live domain invariant &amp; RBAC verification</span>
            </div>
            <div className="flex flex-wrap gap-2.5">
              {SCENARIOS.map((s) => (
                <button key={s.key} onClick={() => runSimulation(s.key)} className="bubble-btn bubble-lavender text-xs">
                  Simulate {s.label}
                </button>
              ))}
            </div>
            {simResult && (
              <div className="rounded-2xl bg-obsidian/80 border border-neon/40 p-4 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="font-bold text-white text-sm flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-neon" /> {simResult.title}
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-neon/20 text-neon border border-neon/40">
                    {simResult.status}
                  </span>
                </div>
                <div className="text-xs text-lavender-soft">Control: {simResult.check}</div>
                <div className="text-xs text-slate-300">{simResult.evidence}</div>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            {/* User Directory */}
            <div className="glass-panel rounded-3xl p-6 space-y-4">
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <Users className="w-5 h-5 text-lavender" /> User Directory
              </h2>
              <div className="space-y-2.5">
                {users.map((u: any) => (
                  <div key={u.id} className="rounded-2xl bg-obsidian/70 border border-white/10 p-3.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="font-semibold text-white text-sm">{u.fullName}</div>
                      <div className="text-xs text-slate-400 truncate">{u.email}</div>
                    </div>
                    <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold border shrink-0 ${ROLE_META[u.role as UserRole]?.badgeClass ?? ''}`}>
                      {ROLE_META[u.role as UserRole]?.label ?? u.role}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Audit Logs */}
            <div className="glass-panel rounded-3xl p-6 space-y-4">
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <Activity className="w-5 h-5 text-neon" /> Security Audit Log
              </h2>
              <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
                {auditLogs.map((log: any) => (
                  <div key={log.id} className="rounded-2xl bg-obsidian/70 border border-white/10 p-3 text-xs space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-neon font-semibold">{log.action}</span>
                      <span className="text-slate-500">{new Date(log.createdAt).toLocaleTimeString()}</span>
                    </div>
                    <div className="text-slate-400">
                      Actor: <span className="text-lavender-soft">{log.actorRole ?? 'system'}</span> · Resource: {log.resourceType}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </RoleGate>
    </AppShell>
  );
}
