'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, ShieldCheck, Sparkles } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { useAuth } from '@/lib/auth-context';
import { ROLE_META } from '@/lib/api';

const DEMO_ACCOUNTS = [
  { role: 'Admin', email: 'admin@propertysphere.io', pw: 'Admin@1234', desc: 'Full system access, audit logs & incident simulator', color: 'border-neon/40 hover:bg-neon/10' },
  { role: 'Property Owner', email: 'owner@propertysphere.io', pw: 'Owner@1234', desc: 'Own properties, units, applications & analytics', color: 'border-lavender/40 hover:bg-lavender/10' },
  { role: 'Broker', email: 'broker@propertysphere.io', pw: 'Broker@1234', desc: 'Assigned listings, inquiries & site visit CRM', color: 'border-sky-400/40 hover:bg-sky-400/10' },
  { role: 'Active Tenant', email: 'tenant@propertysphere.io', pw: 'Tenant@1234', desc: 'Active lease, rent pay, deposit & maintenance', color: 'border-emerald-400/40 hover:bg-emerald-400/10' },
  { role: 'Prospective Tenant', email: 'prospect@propertysphere.io', pw: 'Tenant@1234', desc: 'Search, inquiries, visits & applications', color: 'border-slate-400/40 hover:bg-slate-400/10' },
  { role: 'Facility Manager', email: 'facility@propertysphere.io', pw: 'Facility@1234', desc: 'Assigned work orders, SLAs & repair costs', color: 'border-indigo-400/40 hover:bg-indigo-400/10' },
];

export default function LoginPage() {
  const { login } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const doLogin = async (eMail: string, pWord: string) => {
    setError('');
    setBusy(true);
    try {
      const user = await login(eMail, pWord);
      router.push(ROLE_META[user.role].home);
    } catch (err: any) {
      setError(err?.message ?? 'Sign in failed');
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    doLogin(email, password);
  };

  return (
    <AppShell>
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start max-w-6xl mx-auto">
        {/* Login Form */}
        <div className="xl:col-span-5 glass-panel rounded-[2rem] p-7 sm:p-8 space-y-6">
          <div className="space-y-2">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-neon/15 border border-neon/35 text-neon text-xs font-semibold">
              <ShieldCheck className="w-3.5 h-3.5" /> JWT + RBAC Protected
            </span>
            <h1 className="text-3xl font-extrabold text-white">Welcome back</h1>
            <p className="text-sm text-slate-400">Sign in to access your role-scoped PropertySphere workspace.</p>
          </div>

          {error && (
            <div className="p-3.5 rounded-2xl bg-rose-500/15 border border-rose-500/40 text-rose-200 text-xs">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="text-xs text-slate-300 font-medium block mb-1.5">Email Address</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@propertysphere.io"
                className="ps-input"
              />
            </div>
            <div>
              <label className="text-xs text-slate-300 font-medium block mb-1.5">Password</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="ps-input"
              />
            </div>
            <button type="submit" disabled={busy} className="bubble-btn bubble-neon w-full py-3">
              {busy ? 'Signing in…' : 'Sign In'} <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <p className="text-xs text-slate-400 text-center">
            New to PropertySphere?{' '}
            <Link href="/register" className="text-lavender-soft hover:underline font-semibold">
              Create an account
            </Link>
          </p>
        </div>

        {/* One-Click Demo Role Switcher */}
        <div className="xl:col-span-7 glass-panel rounded-[2rem] p-7 sm:p-8 space-y-5">
          <div className="space-y-1">
            <h2 className="text-xl font-bold text-white flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-neon" />
              Instant Demo Role Switcher
            </h2>
            <p className="text-xs text-slate-400">
              Click any role below to sign in with synthetic demo credentials and verify isolated RBAC permissions.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {DEMO_ACCOUNTS.map((acc) => (
              <button
                key={acc.email}
                type="button"
                disabled={busy}
                onClick={() => doLogin(acc.email, acc.pw)}
                className={`text-left p-4 rounded-2xl border bg-obsidian/70 transition-all duration-200 hover:-translate-y-0.5 ${acc.color}`}
              >
                <div className="font-bold text-white text-sm">{acc.role}</div>
                <div className="text-[11px] text-slate-400 mt-0.5">{acc.desc}</div>
                <div className="text-[11px] text-neon mt-2 font-mono truncate">{acc.email}</div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
