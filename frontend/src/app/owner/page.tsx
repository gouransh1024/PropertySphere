'use client';

import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Building2, Check, Plus, TrendingUp, X } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { RoleGate } from '@/components/RoleGate';
import { StatusBadge } from '@/components/StatusBadge';
import { apiFetch, formatINR } from '@/lib/api';

export default function OwnerPortalPage() {
  const qc = useQueryClient();
  const [notice, setNotice] = useState('');
  const [showAddProp, setShowAddProp] = useState(false);
  const [propForm, setPropForm] = useState({
    name: '',
    addressLine1: '',
    city: 'Bengaluru',
    state: 'Karnataka',
    postalCode: '560001',
    propertyType: 'apartment',
    estimatedValue: '25000000',
    description: 'Modern residential property added via Owner Portal.',
  });

  const { data: propsRes } = useQuery({
    queryKey: ['owner-properties'],
    queryFn: () => apiFetch<{ data: any[] }>('/properties'),
  });
  const { data: appsRes } = useQuery({
    queryKey: ['owner-applications'],
    queryFn: () => apiFetch<{ data: any[] }>('/applications'),
  });
  const { data: analyticsRes } = useQuery({
    queryKey: ['owner-analytics'],
    queryFn: () => apiFetch<{ data: any; source: string }>('/analytics/portfolio'),
  });

  const analytics = analyticsRes?.data;

  const createProperty = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice('');
    try {
      await apiFetch('/properties', {
        method: 'POST',
        body: JSON.stringify({
          ...propForm,
          estimatedValue: Number(propForm.estimatedValue),
        }),
      });
      setShowAddProp(false);
      setPropForm({ ...propForm, name: '', addressLine1: '' });
      setNotice('Property created successfully!');
      qc.invalidateQueries({ queryKey: ['owner-properties'] });
      qc.invalidateQueries({ queryKey: ['owner-analytics'] });
    } catch (err: any) {
      setNotice(err.message);
    }
  };

  const decideApplication = async (id: string, decision: 'approved' | 'rejected') => {
    setNotice('');
    try {
      await apiFetch(`/applications/${id}/decision`, {
        method: 'PATCH',
        body: JSON.stringify({
          decision,
          decisionNote: decision === 'approved' ? 'Approved by owner — sandbox lease generated.' : 'Rejected by owner.',
        }),
      });
      setNotice(
        decision === 'approved'
          ? 'Application approved! A draft lease pending sandbox e-signature has been created.'
          : 'Application rejected.'
      );
      qc.invalidateQueries({ queryKey: ['owner-applications'] });
    } catch (err: any) {
      setNotice(err.message);
    }
  };

  return (
    <AppShell>
      <RoleGate allowed={['owner']}>
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="text-3xl font-extrabold text-white flex items-center gap-2.5">
                <Building2 className="w-7 h-7 text-lavender" /> Owner Portfolio Portal
              </h1>
              <p className="text-sm text-slate-400 mt-1">
                Scoped strictly to your owned properties, applications, and live FastAPI portfolio analytics.
              </p>
            </div>
            <button onClick={() => setShowAddProp((v) => !v)} className="bubble-btn bubble-neon">
              <Plus className="w-4 h-4" /> Add Property
            </button>
          </div>

          {notice && (
            <div className="p-4 rounded-2xl bg-neon/10 border border-neon/35 text-neon text-xs font-medium">
              {notice}
            </div>
          )}

          {/* FastAPI Portfolio Analytics Strip */}
          {analytics && (
            <div className="glass-panel rounded-3xl p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-bold text-white flex items-center gap-2">
                  <TrendingUp className="w-5 h-5 text-neon" /> Portfolio Analytics
                </h2>
                <span className="text-[11px] px-3 py-1 rounded-full bg-lavender/15 text-lavender-soft border border-lavender/35">
                  Engine: {analyticsRes?.source}
                </span>
              </div>
              <div className="grid grid-cols-2 lg:grid-cols-5 gap-3.5">
                {[
                  { label: 'Portfolio Value', value: formatINR(analytics.portfolio_value), cls: 'text-white' },
                  { label: 'Occupancy Rate', value: `${analytics.occupancy_rate_pct}%`, cls: 'text-neon' },
                  { label: 'Rent Collected', value: formatINR(analytics.total_rent_collected), cls: 'text-emerald-300' },
                  { label: 'Total Arrears', value: formatINR(analytics.total_arrears), cls: 'text-rose-300' },
                  { label: 'Maintenance Spend', value: formatINR(analytics.total_maintenance_cost), cls: 'text-lavender-soft' },
                ].map((k) => (
                  <div key={k.label} className="rounded-2xl bg-obsidian/75 border border-white/10 p-4">
                    <div className="text-[11px] text-slate-400">{k.label}</div>
                    <div className={`text-xl font-extrabold mt-1 ${k.cls}`}>{k.value}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Add Property Drawer Form */}
          {showAddProp && (
            <form onSubmit={createProperty} className="glass-panel rounded-3xl p-6 grid grid-cols-1 md:grid-cols-3 gap-4">
              <input required placeholder="Property Name" value={propForm.name} onChange={(e) => setPropForm({ ...propForm, name: e.target.value })} className="ps-input" />
              <input required placeholder="Street Address" value={propForm.addressLine1} onChange={(e) => setPropForm({ ...propForm, addressLine1: e.target.value })} className="ps-input" />
              <input required placeholder="City" value={propForm.city} onChange={(e) => setPropForm({ ...propForm, city: e.target.value })} className="ps-input" />
              <input required placeholder="State" value={propForm.state} onChange={(e) => setPropForm({ ...propForm, state: e.target.value })} className="ps-input" />
              <select value={propForm.propertyType} onChange={(e) => setPropForm({ ...propForm, propertyType: e.target.value })} className="ps-input">
                <option value="apartment">Apartment</option>
                <option value="villa">Villa</option>
                <option value="penthouse">Penthouse</option>
                <option value="studio">Studio</option>
              </select>
              <input required type="number" placeholder="Estimated Value (INR)" value={propForm.estimatedValue} onChange={(e) => setPropForm({ ...propForm, estimatedValue: e.target.value })} className="ps-input" />
              <div className="md:col-span-3 flex justify-end gap-2">
                <button type="button" onClick={() => setShowAddProp(false)} className="bubble-btn bubble-ghost text-xs">Cancel</button>
                <button type="submit" className="bubble-btn bubble-neon text-xs">Save Property</button>
              </div>
            </form>
          )}

          {/* Properties Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {(propsRes?.data ?? []).map((p) => (
              <div key={p.id} className="glass-panel rounded-3xl overflow-hidden flex flex-col sm:flex-row">
                <img src={p.imageUrl} alt={p.name} className="w-full sm:w-44 h-44 sm:h-auto object-cover" />
                <div className="p-5 flex-1 flex flex-col justify-between gap-3">
                  <div>
                    <div className="text-xs text-lavender-soft font-medium">{p.city}, {p.state} · {p.propertyType}</div>
                    <h3 className="text-lg font-bold text-white mt-0.5">{p.name}</h3>
                    <p className="text-xs text-slate-400 mt-1">{p.addressLine1}</p>
                  </div>
                  <div className="flex flex-wrap gap-3 text-xs pt-2 border-t border-white/10">
                    <span className="text-slate-300">Units: <strong className="text-white">{p.totalUnits}</strong></span>
                    <span className="text-slate-300">Occupied: <strong className="text-neon">{p.occupiedUnits}</strong></span>
                    <span className="text-slate-300">Value: <strong className="text-lavender-soft">{formatINR(p.estimatedValue)}</strong></span>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Pending Applications */}
          <div className="glass-panel rounded-3xl p-6 space-y-4">
            <h2 className="text-lg font-bold text-white">Tenant Applications</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="text-xs text-slate-400 uppercase border-b border-white/10">
                  <tr>
                    <th className="py-3 pr-4">Applicant</th>
                    <th className="py-3 pr-4">Listing / Unit</th>
                    <th className="py-3 pr-4">Income</th>
                    <th className="py-3 pr-4">Status</th>
                    <th className="py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {(appsRes?.data ?? []).map((a) => (
                    <tr key={a.id} className="hover:bg-white/[0.02]">
                      <td className="py-3.5 pr-4">
                        <div className="font-semibold text-white">{a.tenantName}</div>
                        <div className="text-xs text-slate-400">{a.tenantEmail}</div>
                      </td>
                      <td className="py-3.5 pr-4 text-slate-300">
                        {a.listingTitle} <span className="text-lavender-soft">({a.unitNumber})</span>
                      </td>
                      <td className="py-3.5 pr-4 text-neon font-medium">{formatINR(a.monthlyIncome)}/mo</td>
                      <td className="py-3.5 pr-4"><StatusBadge status={a.status} /></td>
                      <td className="py-3.5 text-right">
                        {['submitted', 'under_review'].includes(a.status) ? (
                          <div className="inline-flex gap-2">
                            <button onClick={() => decideApplication(a.id, 'approved')} className="bubble-btn bubble-neon text-xs px-3 py-1.5">
                              <Check className="w-3.5 h-3.5" /> Approve
                            </button>
                            <button onClick={() => decideApplication(a.id, 'rejected')} className="bubble-btn bubble-danger text-xs px-3 py-1.5">
                              <X className="w-3.5 h-3.5" /> Reject
                            </button>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-500">Reviewed</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </RoleGate>
    </AppShell>
  );
}
