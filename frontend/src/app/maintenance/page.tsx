'use client';

import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Wrench } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { RoleGate } from '@/components/RoleGate';
import { StatusBadge } from '@/components/StatusBadge';
import { apiFetch, formatINR } from '@/lib/api';

export default function MaintenancePage() {
  const qc = useQueryClient();
  const [notice, setNotice] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    unitId: 'unit-101',
    title: '',
    description: '',
    category: 'plumbing',
    priority: 'medium',
  });

  const { data } = useQuery({
    queryKey: ['maintenance-list'],
    queryFn: () => apiFetch<{ data: any[] }>('/maintenance'),
  });

  const createTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice('');
    try {
      await apiFetch('/maintenance', { method: 'POST', body: JSON.stringify(form) });
      setNotice('Maintenance request submitted and routed to Facility Ops.');
      setShowForm(false);
      setForm({ ...form, title: '', description: '' });
      qc.invalidateQueries({ queryKey: ['maintenance-list'] });
    } catch (err: any) {
      setNotice(err.message);
    }
  };

  return (
    <AppShell>
      <RoleGate allowed={['admin', 'owner', 'active_tenant', 'facility_manager']}>
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="text-3xl font-extrabold text-white flex items-center gap-2.5">
                <Wrench className="w-7 h-7 text-lavender" /> Maintenance Requests
              </h1>
              <p className="text-sm text-slate-400 mt-1">Raise tickets, monitor SLA progress, and review repair cost history.</p>
            </div>
            <button onClick={() => setShowForm((v) => !v)} className="bubble-btn bubble-neon">
              <Plus className="w-4 h-4" /> New Request
            </button>
          </div>

          {notice && (
            <div className="p-4 rounded-2xl bg-neon/10 border border-neon/35 text-neon text-xs font-medium">{notice}</div>
          )}

          {showForm && (
            <form onSubmit={createTicket} className="glass-panel rounded-3xl p-6 grid grid-cols-1 md:grid-cols-2 gap-4">
              <input required placeholder="Short issue title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="ps-input" />
              <input required placeholder="Unit ID (e.g. unit-101)" value={form.unitId} onChange={(e) => setForm({ ...form, unitId: e.target.value })} className="ps-input" />
              <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="ps-input">
                <option value="plumbing">Plumbing</option>
                <option value="electrical">Electrical</option>
                <option value="hvac">HVAC</option>
                <option value="appliance">Appliance</option>
                <option value="structural">Structural</option>
              </select>
              <select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })} className="ps-input">
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </select>
              <textarea required placeholder="Describe the issue clearly…" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="ps-input md:col-span-2" rows={3} />
              <div className="md:col-span-2 flex justify-end gap-2">
                <button type="button" onClick={() => setShowForm(false)} className="bubble-btn bubble-ghost text-xs">Cancel</button>
                <button type="submit" className="bubble-btn bubble-neon text-xs">Submit Ticket</button>
              </div>
            </form>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {(data?.data ?? []).map((t) => (
              <div key={t.id} className="glass-panel rounded-3xl p-5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs text-lavender-soft">{t.propertyName} · Unit {t.unitNumber}</div>
                    <h3 className="font-bold text-white mt-0.5">{t.title}</h3>
                  </div>
                  <StatusBadge status={t.status} />
                </div>
                <p className="text-xs text-slate-400">{t.description}</p>
                <div className="flex flex-wrap justify-between items-center text-xs border-t border-white/10 pt-3">
                  <StatusBadge status={t.priority} />
                  <span className="text-slate-300">Assignee: <strong className="text-white">{t.assigneeName}</strong></span>
                  <span className="text-neon font-semibold">{formatINR(t.actualCost ?? t.estimatedCost)}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </RoleGate>
    </AppShell>
  );
}
