'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Building2,
  FileText,
  FolderLock,
  Home,
  LayoutDashboard,
  LogOut,
  Menu,
  Search,
  ShieldAlert,
  Sparkles,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { useAuth } from '@/lib/auth-context';
import { ROLE_META, UserRole } from '@/lib/api';

interface NavItem {
  label: string;
  href: string;
  icon: React.ReactNode;
  roles: UserRole[] | 'all';
}

const NAV_ITEMS: NavItem[] = [
  { label: 'Explore Listings', href: '/', icon: <Search className="w-4 h-4" />, roles: 'all' },
  { label: 'Dashboard', href: '/dashboard', icon: <LayoutDashboard className="w-4 h-4" />, roles: ['admin', 'owner', 'broker', 'prospective_tenant', 'active_tenant', 'facility_manager'] },
  { label: 'Owner Portal', href: '/owner', icon: <Building2 className="w-4 h-4" />, roles: ['owner', 'admin'] },
  { label: 'Broker CRM', href: '/broker', icon: <Users className="w-4 h-4" />, roles: ['broker', 'admin'] },
  { label: 'Tenant Portal', href: '/tenant', icon: <Home className="w-4 h-4" />, roles: ['prospective_tenant', 'active_tenant', 'admin'] },
  { label: 'Facility Ops', href: '/facility', icon: <Wrench className="w-4 h-4" />, roles: ['facility_manager', 'admin'] },
  { label: 'Leases', href: '/leases', icon: <FileText className="w-4 h-4" />, roles: ['admin', 'owner', 'broker', 'active_tenant', 'prospective_tenant'] },
  { label: 'Maintenance', href: '/maintenance', icon: <Wrench className="w-4 h-4" />, roles: ['admin', 'owner', 'active_tenant', 'facility_manager'] },
  { label: 'Document Vault', href: '/documents', icon: <FolderLock className="w-4 h-4" />, roles: ['admin', 'owner', 'broker', 'active_tenant', 'prospective_tenant', 'facility_manager'] },
  { label: 'Admin Center', href: '/admin', icon: <ShieldAlert className="w-4 h-4" />, roles: ['admin'] },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);

  const visibleNav = NAV_ITEMS.filter((item) => {
    if (item.roles === 'all') return true;
    if (!user) return false;
    return item.roles.includes(user.role);
  });

  const handleLogout = async () => {
    await logout();
    router.push('/login');
  };

  const sidebarContent = (
    <div className="flex flex-col h-full">
      <Link href="/" className="flex items-center gap-3 px-4 py-5 border-b border-white/10">
        <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-neon to-lavender flex items-center justify-center shadow-neon">
          <Sparkles className="w-5 h-5 text-obsidian" />
        </div>
        <div>
          <div className="font-bold text-base tracking-tight text-white">PropertySphere</div>
          <div className="text-[11px] text-lavender-soft/80 tracking-wide">SMART RENTAL OS</div>
        </div>
      </Link>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1.5">
        {visibleNav.map((item) => {
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={`flex items-center gap-3 px-3.5 py-2.5 rounded-full text-sm font-medium transition-all duration-200 ${
                active
                  ? 'bg-gradient-to-r from-neon/25 to-lavender/20 text-white border border-neon/40 shadow-[0_0_20px_-6px_rgba(0,245,212,0.45)]'
                  : 'text-slate-300 hover:text-white hover:bg-white/5 border border-transparent'
              }`}
            >
              <span className={active ? 'text-neon' : 'text-lavender/80'}>{item.icon}</span>
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="p-4 border-t border-white/10">
        {user ? (
          <div className="space-y-3">
            <div className="flex items-center gap-3 p-2.5 rounded-2xl bg-white/5 border border-white/10">
              <div
                className="w-9 h-9 rounded-full flex items-center justify-center font-bold text-xs text-obsidian shrink-0"
                style={{ backgroundColor: user.avatarColor || '#b49cff' }}
              >
                {user.fullName
                  .split(' ')
                  .map((p) => p[0])
                  .join('')
                  .slice(0, 2)}
              </div>
              <div className="min-w-0">
                <div className="text-sm font-semibold text-white truncate">{user.fullName}</div>
                <span className={`inline-block mt-0.5 text-[10px] px-2 py-0.5 rounded-full border ${ROLE_META[user.role].badgeClass}`}>
                  {ROLE_META[user.role].label}
                </span>
              </div>
            </div>
            <button onClick={handleLogout} className="bubble-btn bubble-ghost w-full text-sm">
              <LogOut className="w-4 h-4" />
              Sign Out
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            <Link href="/login" className="bubble-btn bubble-neon w-full text-sm">
              Sign In
            </Link>
            <Link href="/register" className="bubble-btn bubble-lavender w-full text-sm">
              Create Account
            </Link>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex w-full">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 glass-panel border-r border-white/10 z-30 rounded-none">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
          <div className="relative w-72 max-w-[85vw] glass-panel h-full rounded-none z-10">
            <button
              onClick={() => setMobileOpen(false)}
              className="absolute top-4 right-4 p-2 rounded-full bg-white/10 text-white"
              aria-label="Close navigation"
            >
              <X className="w-4 h-4" />
            </button>
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0 w-full">
        <header className="sticky top-0 z-20 flex items-center justify-between px-4 sm:px-6 lg:px-8 h-16 bg-obsidian/80 backdrop-blur-xl border-b border-white/10">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-full bg-white/10 text-white"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="hidden sm:flex items-center gap-2 text-xs text-slate-400">
              <span className="w-2 h-2 rounded-full bg-neon animate-pulse" />
              <span>Sandbox Environment · Synthetic Data Only</span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {user ? (
              <>
                <span className={`hidden sm:inline-flex items-center px-3 py-1 rounded-full text-xs font-medium border ${ROLE_META[user.role].badgeClass}`}>
                  {ROLE_META[user.role].label}
                </span>
                <Link href={ROLE_META[user.role].home} className="bubble-btn bubble-lavender text-xs px-4 py-2">
                  My Portal
                </Link>
              </>
            ) : (
              <>
                <Link href="/login" className="bubble-btn bubble-ghost text-xs px-4 py-2">
                  Sign In
                </Link>
                <Link href="/register" className="bubble-btn bubble-neon text-xs px-4 py-2">
                  Get Started
                </Link>
              </>
            )}
          </div>
        </header>

        <main className="flex-1 w-full max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          {children}
        </main>

        <footer className="border-t border-white/10 px-6 py-4 text-xs text-slate-400 flex flex-wrap items-center justify-between gap-2">
          <span>PropertySphere · Real Estate & Rental Lifecycle Platform (Orion LMS Project 13)</span>
          <span className="text-lavender-soft/80">Next.js · Express · FastAPI · PostgreSQL · Redis · RBAC</span>
        </footer>
      </div>
    </div>
  );
}
