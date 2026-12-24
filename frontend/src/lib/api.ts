export type UserRole =
  | 'admin'
  | 'owner'
  | 'broker'
  | 'prospective_tenant'
  | 'active_tenant'
  | 'facility_manager';

export interface User {
  id: string;
  email: string;
  fullName: string;
  phone: string;
  role: UserRole;
  avatarColor: string;
  isActive: boolean;
}

export const API_BASE =
  process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1';

export function getToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('ps_access_token');
}

export function setAuthSession(accessToken: string, refreshToken: string, user: User) {
  localStorage.setItem('ps_access_token', accessToken);
  localStorage.setItem('ps_refresh_token', refreshToken);
  localStorage.setItem('ps_user', JSON.stringify(user));
}

export function clearAuthSession() {
  localStorage.removeItem('ps_access_token');
  localStorage.removeItem('ps_refresh_token');
  localStorage.removeItem('ps_user');
}

export function getStoredUser(): User | null {
  if (typeof window === 'undefined') return null;
  const raw = localStorage.getItem('ps_user');
  if (!raw) return null;
  try {
    return JSON.parse(raw) as User;
  } catch {
    return null;
  }
}

export async function apiFetch<T = any>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
    cache: 'no-store',
  });

  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message = json?.error?.message ?? `Request failed (${res.status})`;
    const err = new Error(message) as Error & { status?: number; code?: string };
    err.status = res.status;
    err.code = json?.error?.code;
    throw err;
  }
  return json as T;
}

export function formatINR(value: number | undefined | null): string {
  const num = Number(value ?? 0);
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(num);
}

export const ROLE_META: Record<UserRole, { label: string; badgeClass: string; home: string }> = {
  admin: { label: 'Administrator', badgeClass: 'bg-neon/20 text-neon border-neon/40', home: '/admin' },
  owner: { label: 'Property Owner', badgeClass: 'bg-lavender/20 text-lavender-soft border-lavender/40', home: '/owner' },
  broker: { label: 'Broker', badgeClass: 'bg-sky-400/20 text-sky-300 border-sky-400/40', home: '/broker' },
  prospective_tenant: { label: 'Prospective Tenant', badgeClass: 'bg-slate-400/20 text-slate-200 border-slate-400/40', home: '/tenant' },
  active_tenant: { label: 'Active Tenant', badgeClass: 'bg-emerald-400/20 text-emerald-300 border-emerald-400/40', home: '/tenant' },
  facility_manager: { label: 'Facility Manager', badgeClass: 'bg-indigo-400/20 text-indigo-300 border-indigo-400/40', home: '/facility' },
};
