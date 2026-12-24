'use client';

import React from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Bell, Building2, FileText, ShieldCheck, Wrench } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { RoleGate } from '@/components/RoleGate';
import { apiFetch, formatINR, ROLE_META } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';

export default function DashboardPage() {
  const { user } = useAuth();
  const { data } = useQuery({
    queryKey: ['dashboard-summary', user?.id],
    queryFn: () => apiFetch<{ data: any }>('/dashboard/summary'),
    enabled: !!user,
  });

  const m = data?.data?.metrics ?? {};
  const notifications = data?.data?.notifications ?? [];

  return (
    <AppShell>
      <RoleGate allowed={['admin', 'owner', 'broker', 'prospective_tenant', 'active_tenant', 'facility_manager']}>
        {user && (
          <div className="space-y-6">
            <div className="glass-panel rounded-[2rem] p-6 sm:p-8 flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="text-xs text-neon font-semibold uppercase tracking-wider">Workspace Overview</div>
                <h1 className="text-2xl sm:text-3xl font-extrabold text-white mt-1">
                  Hello, {user.fullName}
                </h1>
                <p className="text-sm text-slate-400 mt-1">
                  Signed in as <span className="text-lavender-soft font-semibold">{ROLE_META[user.role].label}</span>. Only your authorized data is loaded from the API.
                </p>
              </div>
              <Link href={ROLE_META[user.role].home} className="bubble-btn bubble-neon">
                Open {ROLE_META[user.role].label} Portal <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {[
                { label: 'Active Listings', value: m.activeListings ?? 0, icon: Building2, color: 'text-neon' },
                { label: 'My Properties / Assigned', value: m.properties ?? 0, icon: ShieldCheck, color: 'text-lavender-soft' },
                { label: 'Active Leases', value: m.activeLeases ?? 0, icon: FileText, color: 'text-emerald-300' },
                { label: 'Pending Applications', value: m.pendingApplications ?? 0, icon: FileText, color: 'text-sky-300' },
                { label: 'Overdue Rent', value: formatINR(m.overdueRentAmount ?? 0), icon: ShieldCheck, color: 'text-rose-300' },
                { label: 'Open Maintenance', value: m.openMaintenance ?? 0, icon: Wrench, color: 'text-amber-300' },
              ].map((kpi) => {
                const Icon = kpi.icon;
                return (
                  <div key={kpi.label} className="glass-panel rounded-3xl p-5 flex items-center justify-between">
                    <div>
                      <div className="text-xs text-slate-400">{kpi.label}</div>
                      <div className={`text-2xl font-extrabold mt-1 ${kpi.color}`}>{kpi.value}</div>
                    </div>
                    <div className="w-11 h-11 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center">
                      <Icon className={`w-5 h-5 ${kpi.color}`} />
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="glass-panel rounded-3xl p-6 space-y-4">
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <Bell className="w-5 h-5 text-lavender" /> Recent Notifications
              </h2>
              {notifications.length === 0 ? (
                <p className="text-sm text-slate-400">You&apos;re all caught up — no unread notifications.</p>
              ) : (
                <div className="space-y-3">
                  {notifications.map((n: any) => (
                    <div key={n.id} className="rounded-2xl bg-obsidian/70 border border-white/10 p-4 flex items-start justify-between gap-3">
                      <div>
                        <div className="font-semibold text-white text-sm">{n.title}</div>
                        <div className="text-xs text-slate-400 mt-0.5">{n.message}</div>
                      </div>
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-neon/15 text-neon border border-neon/35 shrink-0">
                        {n.read ? 'Read' : 'New'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </RoleGate>
    </AppShell>
  );
}
