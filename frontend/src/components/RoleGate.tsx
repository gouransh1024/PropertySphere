'use client';

import React from 'react';
import Link from 'next/link';
import { Lock } from 'lucide-react';
import { useAuth } from '@/lib/auth-context';
import { ROLE_META, UserRole } from '@/lib/api';

export function RoleGate({
  allowed,
  children,
}: {
  allowed: UserRole[];
  children: React.ReactNode;
}) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="glass-panel rounded-3xl p-12 text-center text-slate-300">
        Loading your workspace…
      </div>
    );
  }

  if (!user) {
    return (
      <div className="glass-panel rounded-3xl p-12 text-center max-w-xl mx-auto space-y-4">
        <div className="w-14 h-14 mx-auto rounded-full bg-lavender/20 border border-lavender/40 flex items-center justify-center">
          <Lock className="w-6 h-6 text-lavender-soft" />
        </div>
        <h2 className="text-2xl font-bold text-white">Sign in required</h2>
        <p className="text-slate-400 text-sm">
          Please sign in with an authorized account to access this protected portal.
        </p>
        <div className="pt-2">
          <Link href="/login" className="bubble-btn bubble-neon">
            Go to Sign In
          </Link>
        </div>
      </div>
    );
  }

  if (user.role !== 'admin' && !allowed.includes(user.role)) {
    return (
      <div className="glass-panel rounded-3xl p-12 text-center max-w-xl mx-auto space-y-4 border-rose-500/30">
        <div className="w-14 h-14 mx-auto rounded-full bg-rose-500/20 border border-rose-500/40 flex items-center justify-center">
          <Lock className="w-6 h-6 text-rose-300" />
        </div>
        <h2 className="text-2xl font-bold text-white">Access Restricted</h2>
        <p className="text-slate-300 text-sm">
          Your current role <strong className="text-lavender-soft">{ROLE_META[user.role].label}</strong> does not have permission to view this section. Authorization is enforced on both the UI and backend API.
        </p>
        <div className="pt-2 flex items-center justify-center gap-3">
          <Link href={ROLE_META[user.role].home} className="bubble-btn bubble-lavender">
            Open My Portal
          </Link>
          <Link href="/" className="bubble-btn bubble-ghost">
            Explore Listings
          </Link>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
