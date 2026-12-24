'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Bath, BedDouble, MapPin, Maximize2, Search, Sparkles } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { StatusBadge } from '@/components/StatusBadge';
import { apiFetch, formatINR } from '@/lib/api';

export default function HomePage() {
  const [q, setQ] = useState('');
  const [city, setCity] = useState('all');
  const [type, setType] = useState('all');
  const [minBedrooms, setMinBedrooms] = useState('0');
  const [furnishedOnly, setFurnishedOnly] = useState(false);

  const queryString = useMemo(() => {
    const params = new URLSearchParams();
    if (q.trim()) params.set('q', q.trim());
    if (city !== 'all') params.set('city', city);
    if (type !== 'all') params.set('type', type);
    if (Number(minBedrooms) > 0) params.set('minBedrooms', minBedrooms);
    if (furnishedOnly) params.set('furnished', 'true');
    return params.toString();
  }, [q, city, type, minBedrooms, furnishedOnly]);

  const { data, isLoading, error } = useQuery({
    queryKey: ['listings', queryString],
    queryFn: () => apiFetch<{ data: any[]; meta: { total: number; cities: string[] } }>(`/listings?${queryString}`),
  });

  const listings = data?.data ?? [];
  const cities = data?.meta?.cities ?? ['Bengaluru', 'Mumbai', 'Pune', 'Hyderabad'];

  return (
    <AppShell>
      {/* Hero Banner */}
      <section className="glass-panel rounded-[2rem] p-6 sm:p-10 mb-8 relative overflow-hidden">
        <div className="absolute -top-24 -right-24 w-72 h-72 rounded-full bg-neon/15 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -left-24 w-72 h-72 rounded-full bg-lavender/20 blur-3xl pointer-events-none" />

        <div className="relative z-10 grid grid-cols-1 xl:grid-cols-12 gap-8 items-center">
          <div className="xl:col-span-8 space-y-4">
            <span className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-lavender/15 border border-lavender/35 text-lavender-soft text-xs font-semibold">
              <Sparkles className="w-3.5 h-3.5 text-neon" />
              Next-Gen Property Lifecycle &amp; Facility OS
            </span>
            <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-white leading-tight">
              Discover spaces built for{' '}
              <span className="bg-gradient-to-r from-neon via-lavender-soft to-lavender bg-clip-text text-transparent">
                seamless living.
              </span>
            </h1>
            <p className="text-slate-300 max-w-2xl text-sm sm:text-base">
              Browse verified listings, schedule site visits, submit rental applications, e-sign sandbox leases, pay rent idempotently, and track facility maintenance — all secured by role-based access control.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <a href="#explore" className="bubble-btn bubble-neon">
                Explore Listings <ArrowRight className="w-4 h-4" />
              </a>
              <Link href="/login" className="bubble-btn bubble-lavender">
                Try Demo Roles
              </Link>
              <Link href="/dashboard" className="bubble-btn bubble-ghost">
                Open Dashboard
              </Link>
            </div>
          </div>

          <div className="xl:col-span-4 grid grid-cols-2 gap-3">
            {[
              { label: 'Active Listings', value: data?.meta?.total ?? 4, accent: 'text-neon' },
              { label: 'Target Cities', value: cities.length, accent: 'text-lavender-soft' },
              { label: 'User Roles', value: '6 RBAC', accent: 'text-white' },
              { label: 'Lease Guard', value: 'Active', accent: 'text-emerald-300' },
            ].map((stat) => (
              <div key={stat.label} className="rounded-2xl bg-obsidian/70 border border-white/10 p-4">
                <div className={`text-2xl font-extrabold ${stat.accent}`}>{stat.value}</div>
                <div className="text-xs text-slate-400 mt-1">{stat.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Filter Bar */}
      <section id="explore" className="glass-panel rounded-3xl p-4 sm:p-5 mb-7">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-center">
          <div className="lg:col-span-4 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search neighborhood, title, or property…"
              className="ps-input pl-10"
            />
          </div>
          <div className="lg:col-span-2">
            <select value={city} onChange={(e) => setCity(e.target.value)} className="ps-input">
              <option value="all">All Cities</option>
              {cities.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          <div className="lg:col-span-2">
            <select value={type} onChange={(e) => setType(e.target.value)} className="ps-input">
              <option value="all">All Types</option>
              <option value="apartment">Apartment</option>
              <option value="penthouse">Penthouse</option>
              <option value="villa">Villa</option>
              <option value="studio">Studio</option>
            </select>
          </div>
          <div className="lg:col-span-2">
            <select value={minBedrooms} onChange={(e) => setMinBedrooms(e.target.value)} className="ps-input">
              <option value="0">Any Beds</option>
              <option value="1">1+ Beds</option>
              <option value="2">2+ Beds</option>
              <option value="3">3+ Beds</option>
              <option value="4">4+ Beds</option>
            </select>
          </div>
          <div className="lg:col-span-2 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setFurnishedOnly((v) => !v)}
              className={`bubble-btn w-full text-xs ${furnishedOnly ? 'bubble-neon' : 'bubble-ghost'}`}
            >
              {furnishedOnly ? 'Furnished ✓' : 'Furnished'}
            </button>
          </div>
        </div>
      </section>

      {/* Listings Grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {[1, 2, 3].map((n) => (
            <div key={n} className="glass-panel rounded-3xl h-96 animate-pulse" />
          ))}
        </div>
      ) : error ? (
        <div className="glass-panel rounded-3xl p-8 text-center text-rose-300">
          Could not load listings right now. Ensure the Express backend API is running on port 4000.
        </div>
      ) : listings.length === 0 ? (
        <div className="glass-panel rounded-3xl p-12 text-center space-y-3">
          <div className="text-lg font-semibold text-white">No matching residences found</div>
          <p className="text-sm text-slate-400">Try clearing a filter to see more verified listings.</p>
          <button
            onClick={() => {
              setQ('');
              setCity('all');
              setType('all');
              setMinBedrooms('0');
              setFurnishedOnly(false);
            }}
            className="bubble-btn bubble-lavender text-sm"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-2 2xl:grid-cols-3 gap-6">
          {listings.map((item) => (
            <article key={item.id} className="glass-panel glass-panel-hover rounded-3xl overflow-hidden flex flex-col">
              <div className="relative h-56 overflow-hidden">
                <img
                  src={item.property?.imageUrl}
                  alt={item.title}
                  className="w-full h-full object-cover transition-transform duration-500 hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-obsidian via-obsidian/20 to-transparent" />
                <div className="absolute top-3.5 left-3.5 flex gap-2">
                  <StatusBadge status={item.status} />
                  {item.furnished && (
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-obsidian/80 text-lavender-soft border border-lavender/40">
                      Furnished
                    </span>
                  )}
                </div>
                <div className="absolute bottom-3.5 left-4 right-4 flex items-end justify-between">
                  <div>
                    <div className="text-2xl font-extrabold text-white">
                      {formatINR(item.askingRent)}
                      <span className="text-xs font-medium text-slate-300"> / mo</span>
                    </div>
                  </div>
                  <div className="text-xs px-2.5 py-1 rounded-full bg-obsidian/80 text-neon border border-neon/35 font-semibold">
                    ₹{item.rentPerSqft}/sqft
                  </div>
                </div>
              </div>

              <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                <div className="space-y-2">
                  <div className="flex items-center gap-1.5 text-xs text-lavender-soft font-medium">
                    <MapPin className="w-3.5 h-3.5 text-neon" />
                    {item.property?.city}, {item.property?.state} · {item.property?.propertyType}
                  </div>
                  <h2 className="text-lg font-bold text-white leading-snug">{item.title}</h2>
                  <p className="text-xs text-slate-400 line-clamp-2">{item.summary}</p>
                </div>

                <div className="space-y-4">
                  <div className="flex items-center gap-4 text-xs text-slate-300 border-y border-white/10 py-2.5">
                    <span className="flex items-center gap-1.5">
                      <BedDouble className="w-3.5 h-3.5 text-lavender" /> {item.unit?.bedrooms} Beds
                    </span>
                    <span className="flex items-center gap-1.5">
                      <Bath className="w-3.5 h-3.5 text-lavender" /> {item.unit?.bathrooms} Baths
                    </span>
                    <span className="flex items-center gap-1.5">
                      <Maximize2 className="w-3.5 h-3.5 text-neon" /> {item.unit?.areaSqft} sqft
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <div className="text-[11px] text-slate-400">
                      Deposit: <span className="text-slate-200 font-semibold">{formatINR(item.depositReq)}</span>
                    </div>
                    <Link href={`/listings/${item.id}`} className="bubble-btn bubble-neon text-xs px-4 py-2">
                      View &amp; Apply <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </AppShell>
  );
}
