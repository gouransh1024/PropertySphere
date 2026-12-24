'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { UserPlus } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { useAuth } from '@/lib/auth-context';
import { ROLE_META } from '@/lib/api';

export default function RegisterPage() {
  const { register } = useAuth();
  const router = useRouter();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'prospective_tenant' | 'owner' | 'broker'>('prospective_tenant');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const user = await register({ fullName, email, phone: phone || '+91-90000-00000', password, role });
      router.push(ROLE_META[user.role].home);
    } catch (err: any) {
      setError(err?.message ?? 'Registration failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AppShell>
      <div className="max-w-lg mx-auto glass-panel rounded-[2rem] p-8 space-y-6">
        <div className="space-y-1">
          <h1 className="text-3xl font-extrabold text-white">Create account</h1>
          <p className="text-sm text-slate-400">Choose your category to unlock only your authorized workspace tools.</p>
        </div>

        {error && (
          <div className="p-3.5 rounded-2xl bg-rose-500/15 border border-rose-500/40 text-rose-200 text-xs">{error}</div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="text-xs text-slate-300 font-medium block mb-1.5">Full Name</label>
            <input required value={fullName} onChange={(e) => setFullName(e.target.value)} className="ps-input" placeholder="Riya Sharma" />
          </div>
          <div>
            <label className="text-xs text-slate-300 font-medium block mb-1.5">Email</label>
            <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="ps-input" placeholder="riya@example.com" />
          </div>
          <div>
            <label className="text-xs text-slate-300 font-medium block mb-1.5">Phone</label>
            <input value={phone} onChange={(e) => setPhone(e.target.value)} className="ps-input" placeholder="+91-98765-43210" />
          </div>
          <div>
            <label className="text-xs text-slate-300 font-medium block mb-1.5">Account Category</label>
            <select value={role} onChange={(e) => setRole(e.target.value as any)} className="ps-input">
              <option value="prospective_tenant">Customer / Prospective Tenant</option>
              <option value="owner">Property Owner / Seller</option>
              <option value="broker">Broker / Agent</option>
            </select>
          </div>
          <div>
            <label className="text-xs text-slate-300 font-medium block mb-1.5">Password (min 8 chars)</label>
            <input required type="password" minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} className="ps-input" placeholder="••••••••" />
          </div>
          <button type="submit" disabled={busy} className="bubble-btn bubble-lavender w-full py-3">
            <UserPlus className="w-4 h-4" /> {busy ? 'Creating…' : 'Create Account'}
          </button>
        </form>

        <p className="text-xs text-slate-400 text-center">
          Already registered?{' '}
          <Link href="/login" className="text-neon hover:underline font-semibold">Sign in</Link>
        </p>
      </div>
    </AppShell>
  );
}
