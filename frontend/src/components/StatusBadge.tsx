'use client';

import React from 'react';

const STATUS_STYLES: Record<string, string> = {
  active: 'bg-neon/15 text-neon border-neon/40',
  paid: 'bg-emerald-400/15 text-emerald-300 border-emerald-400/40',
  succeeded: 'bg-emerald-400/15 text-emerald-300 border-emerald-400/40',
  approved: 'bg-neon/15 text-neon border-neon/40',
  resolved: 'bg-emerald-400/15 text-emerald-300 border-emerald-400/40',
  confirmed: 'bg-neon/15 text-neon border-neon/40',
  occupied: 'bg-lavender/20 text-lavender-soft border-lavender/40',
  listed: 'bg-sky-400/15 text-sky-300 border-sky-400/40',
  pending_signature: 'bg-amber-400/15 text-amber-300 border-amber-400/40',
  under_review: 'bg-lavender/20 text-lavender-soft border-lavender/40',
  submitted: 'bg-sky-400/15 text-sky-300 border-sky-400/40',
  in_progress: 'bg-lavender/20 text-lavender-soft border-lavender/40',
  assigned: 'bg-indigo-400/20 text-indigo-300 border-indigo-400/40',
  overdue: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
  rejected: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
  urgent: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
  high: 'bg-amber-400/20 text-amber-300 border-amber-400/40',
  medium: 'bg-lavender/15 text-lavender-soft border-lavender/35',
  low: 'bg-slate-400/15 text-slate-300 border-slate-400/35',
};

export function StatusBadge({ status }: { status: string }) {
  const cls = STATUS_STYLES[status] ?? 'bg-slate-500/15 text-slate-300 border-slate-500/30';
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold uppercase tracking-wide border ${cls}`}>
      {status.replace(/_/g, ' ')}
    </span>
  );
}
