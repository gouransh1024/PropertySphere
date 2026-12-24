'use client';

import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, CreditCard, FileSignature, Home, ShieldCheck } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { RoleGate } from '@/components/RoleGate';
import { StatusBadge } from '@/components/StatusBadge';
import { apiFetch, formatINR } from '@/lib/api';

export default function TenantPortalPage() {
  const qc = useQueryClient();
  const [notice, setNotice] = useState('');

  const { data: appsRes } = useQuery({ queryKey: ['tenant-apps'], queryFn: () => apiFetch<{ data: any[] }>('/applications') });
  const { data: leasesRes } = useQuery({ queryKey: ['tenant-leases'], queryFn: () => apiFetch<{ data: any[] }>('/leases') });
  const { data: rentRes } = useQuery({ queryKey: ['tenant-rent'], queryFn: () => apiFetch<{ data: any[] }>('/rent-schedules') });
  const { data: depositsRes } = useQuery({ queryKey: ['tenant-deposits'], queryFn: () => apiFetch<{ data: any[] }>('/deposits') });

  const signSandboxLease = async (leaseId: string) => {
    setNotice('');
    try {
      await apiFetch(`/leases/${leaseId}/sign-sandbox`, { method: 'POST' });
      setNotice('Sandbox e-signature recorded! Your lease is now active (educational demo, not legally binding).');
      qc.invalidateQueries({ queryKey: ['tenant-leases'] });
      qc.invalidateQueries({ queryKey: ['tenant-rent'] });
      qc.invalidateQueries({ queryKey: ['tenant-deposits'] });
    } catch (err: any) {
      setNotice(err.message);
    }
  };

  const payRent = async (sched: any) => {
    setNotice('');
    try {
      const amount = sched.amountDue + sched.lateFee - sched.amountPaid;
      const res = await apiFetch<{ data: any; idempotentReplay: boolean }>('/payments', {
        method: 'POST',
        body: JSON.stringify({
          leaseId: sched.leaseId,
          rentScheduleId: sched.id,
          amount,
          purpose: 'rent',
          idempotencyKey: `idem-ui-${sched.id}-${amount}`,
        }),
      });
      setNotice(
        res.idempotentReplay
          ? 'Idempotent replay detected: payment was already processed safely.'
          : `Sandbox payment of ${formatINR(amount)} succeeded!`
      );
      qc.invalidateQueries({ queryKey: ['tenant-rent'] });
    } catch (err: any) {
      setNotice(err.message);
    }
  };

  return (
    <AppShell>
      <RoleGate allowed={['prospective_tenant', 'active_tenant']}>
        <div className="space-y-6">
          <div>
            <h1 className="text-3xl font-extrabold text-white flex items-center gap-2.5">
              <Home className="w-7 h-7 text-neon" /> Tenant Portal
            </h1>
            <p className="text-sm text-slate-400 mt-1">
              Track your applications, sandbox lease agreements, rent schedules, idempotent payments, and deposit escrow.
            </p>
          </div>

          {notice && (
            <div className="p-4 rounded-2xl bg-neon/10 border border-neon/35 text-neon text-xs font-medium">
              {notice}
            </div>
          )}

          {/* Leases */}
          <div className="glass-panel rounded-3xl p-6 space-y-4">
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <FileSignature className="w-5 h-5 text-lavender" /> My Leases
            </h2>
            {(leasesRes?.data ?? []).length === 0 ? (
              <p className="text-sm text-slate-400">No active or pending leases yet. Apply for a listing to get started!</p>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {(leasesRes?.data ?? []).map((l) => (
                  <div key={l.id} className="rounded-2xl bg-obsidian/70 border border-white/10 p-5 space-y-3">
                    <div className="flex items-start justify-between">
                      <div>
                        <div className="font-bold text-white">{l.propertyName}</div>
                        <div className="text-xs text-lavender-soft">Unit {l.unitNumber} · {l.startDate} → {l.endDate}</div>
                      </div>
                      <StatusBadge status={l.status} />
                    </div>
                    <div className="flex justify-between text-xs text-slate-300 border-t border-white/10 pt-3">
                      <span>Rent: <strong className="text-neon">{formatINR(l.monthlyRent)}/mo</strong></span>
                      <span>Deposit: <strong className="text-white">{formatINR(l.securityDeposit)}</strong></span>
                    </div>
                    {l.status === 'pending_signature' && (
                      <button onClick={() => signSandboxLease(l.id)} className="bubble-btn bubble-neon w-full text-xs">
                        <FileSignature className="w-3.5 h-3.5" /> Sign Sandbox Lease (Non-Binding)
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Rent Schedule */}
          <div className="glass-panel rounded-3xl p-6 space-y-4">
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <CreditCard className="w-5 h-5 text-neon" /> Rent Schedule &amp; Sandbox Checkout
            </h2>
            {(rentRes?.data ?? []).length === 0 ? (
              <p className="text-sm text-slate-400">No rent schedules generated yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="text-xs text-slate-400 uppercase border-b border-white/10">
                    <tr>
                      <th className="py-3 pr-4">Period</th>
                      <th className="py-3 pr-4">Due Date</th>
                      <th className="py-3 pr-4">Amount Due</th>
                      <th className="py-3 pr-4">Late Fee</th>
                      <th className="py-3 pr-4">Status</th>
                      <th className="py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {(rentRes?.data ?? []).map((r) => (
                      <tr key={r.id}>
                        <td className="py-3.5 pr-4 font-semibold text-white">{r.periodLabel}</td>
                        <td className="py-3.5 pr-4 text-slate-300">{r.dueDate}</td>
                        <td className="py-3.5 pr-4 text-white">{formatINR(r.amountDue)}</td>
                        <td className="py-3.5 pr-4 text-rose-300">{formatINR(r.lateFee)}</td>
                        <td className="py-3.5 pr-4"><StatusBadge status={r.status} /></td>
                        <td className="py-3.5 text-right">
                          {r.status !== 'paid' ? (
                            <button onClick={() => payRent(r)} className="bubble-btn bubble-neon text-xs px-3.5 py-1.5">
                              Pay Now
                            </button>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-xs text-emerald-300">
                              <CheckCircle2 className="w-3.5 h-3.5" /> Settled
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="glass-panel rounded-3xl p-6 space-y-3">
              <h2 className="text-lg font-bold text-white">My Applications</h2>
              {(appsRes?.data ?? []).length === 0 ? (
                <p className="text-xs text-slate-400">You have not submitted any applications yet.</p>
              ) : (
                (appsRes?.data ?? []).map((a) => (
                  <div key={a.id} className="rounded-2xl bg-obsidian/70 border border-white/10 p-4 flex items-center justify-between">
                    <div>
                      <div className="font-semibold text-white text-sm">{a.listingTitle}</div>
                      <div className="text-xs text-slate-400">Start: {a.desiredStart} · {a.termMonths} mo</div>
                    </div>
                    <StatusBadge status={a.status} />
                  </div>
                ))
              )}
            </div>

            <div className="glass-panel rounded-3xl p-6 space-y-3">
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-lavender" /> Deposit Escrow Ledger
              </h2>
              {(depositsRes?.data ?? []).length === 0 ? (
                <p className="text-xs text-slate-400">No deposit transactions recorded.</p>
              ) : (
                (depositsRes?.data ?? []).map((d) => (
                  <div key={d.id} className="rounded-2xl bg-obsidian/70 border border-white/10 p-4 flex items-center justify-between">
                    <div>
                      <div className="font-semibold text-white text-sm capitalize">{d.txType}</div>
                      <div className="text-xs text-slate-400">{d.reason}</div>
                    </div>
                    <div className="font-bold text-neon text-sm">{formatINR(d.amount)}</div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </RoleGate>
    </AppShell>
  );
}
