'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Bath, BedDouble, Calendar, CheckCircle2, MapPin, Maximize2, MessageSquare, Send } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { StatusBadge } from '@/components/StatusBadge';
import { apiFetch, formatINR } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';

export default function ListingDetailPage() {
  const params = useParams<{ id: string }>();
  const { user } = useAuth();
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);

  const [inqMsg, setInqMsg] = useState('Interested in this residence — please share available viewing slots.');
  const [visitDate, setVisitDate] = useState('2026-12-28T11:00');
  const [income, setIncome] = useState('180000');
  const [desiredStart, setDesiredStart] = useState('2027-01-15');
  const [termMonths, setTermMonths] = useState('12');

  const { data, isLoading } = useQuery({
    queryKey: ['listing', params.id],
    queryFn: () => apiFetch<{ data: any }>(`/listings/${params.id}`),
  });

  const item = data?.data;

  const submitInquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      await apiFetch('/inquiries', {
        method: 'POST',
        body: JSON.stringify({ listingId: item.id, message: inqMsg, preferredMove: desiredStart }),
      });
      setFeedback({ type: 'ok', msg: 'Inquiry sent to the assigned broker!' });
    } catch (err: any) {
      setFeedback({ type: 'err', msg: err.message });
    }
  };

  const bookVisit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      await apiFetch('/visits', {
        method: 'POST',
        body: JSON.stringify({
          listingId: item.id,
          scheduledAt: new Date(visitDate).toISOString(),
          notes: 'Requested via PropertySphere listing page',
        }),
      });
      setFeedback({ type: 'ok', msg: 'Site visit requested successfully!' });
    } catch (err: any) {
      setFeedback({ type: 'err', msg: err.message });
    }
  };

  const submitApplication = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      await apiFetch('/applications', {
        method: 'POST',
        body: JSON.stringify({
          listingId: item.id,
          monthlyIncome: Number(income),
          desiredStart,
          termMonths: Number(termMonths),
          occupantCount: 2,
          notes: 'Submitted online via PropertySphere portal.',
        }),
      });
      setFeedback({ type: 'ok', msg: 'Rental application submitted! Track it in your Tenant Portal.' });
    } catch (err: any) {
      setFeedback({ type: 'err', msg: err.message });
    }
  };

  if (isLoading) {
    return (
      <AppShell>
        <div className="glass-panel rounded-3xl h-96 animate-pulse" />
      </AppShell>
    );
  }

  if (!item) {
    return (
      <AppShell>
        <div className="glass-panel rounded-3xl p-10 text-center space-y-4">
          <div className="text-xl font-bold text-white">Listing not found</div>
          <Link href="/" className="bubble-btn bubble-neon">Back to Listings</Link>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="space-y-6">
        <Link href="/" className="bubble-btn bubble-ghost text-xs">
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Explore
        </Link>

        <div className="grid grid-cols-1 xl:grid-cols-12 gap-7">
          {/* Left Content */}
          <div className="xl:col-span-8 space-y-6">
            <div className="glass-panel rounded-[2rem] overflow-hidden">
              <div className="relative h-80 sm:h-96">
                <img src={item.property?.imageUrl} alt={item.title} className="w-full h-full object-cover" />
                <div className="absolute inset-0 bg-gradient-to-t from-obsidian via-transparent to-transparent" />
                <div className="absolute bottom-5 left-6 right-6 flex flex-wrap items-end justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2 mb-2">
                      <StatusBadge status={item.status} />
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] bg-obsidian/80 border border-lavender/40 text-lavender-soft font-semibold">
                        Unit {item.unit?.unitNumber}
                      </span>
                    </div>
                    <h1 className="text-2xl sm:text-4xl font-extrabold text-white">{item.title}</h1>
                    <p className="text-sm text-slate-300 flex items-center gap-1.5 mt-1">
                      <MapPin className="w-4 h-4 text-neon" />
                      {item.property?.addressLine1}, {item.property?.city}, {item.property?.state}
                    </p>
                  </div>
                  <div className="text-right">
                    <div className="text-3xl font-extrabold text-neon">{formatINR(item.askingRent)}</div>
                    <div className="text-xs text-slate-300">Deposit {formatINR(item.depositReq)}</div>
                  </div>
                </div>
              </div>

              <div className="p-6 space-y-6">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="rounded-2xl bg-obsidian/70 border border-white/10 p-3.5 text-center">
                    <BedDouble className="w-4 h-4 mx-auto text-lavender mb-1" />
                    <div className="font-bold text-white">{item.unit?.bedrooms} Bedrooms</div>
                  </div>
                  <div className="rounded-2xl bg-obsidian/70 border border-white/10 p-3.5 text-center">
                    <Bath className="w-4 h-4 mx-auto text-lavender mb-1" />
                    <div className="font-bold text-white">{item.unit?.bathrooms} Bathrooms</div>
                  </div>
                  <div className="rounded-2xl bg-obsidian/70 border border-white/10 p-3.5 text-center">
                    <Maximize2 className="w-4 h-4 mx-auto text-neon mb-1" />
                    <div className="font-bold text-white">{item.unit?.areaSqft} sqft</div>
                  </div>
                  <div className="rounded-2xl bg-obsidian/70 border border-white/10 p-3.5 text-center">
                    <CheckCircle2 className="w-4 h-4 mx-auto text-neon mb-1" />
                    <div className="font-bold text-white">{item.furnished ? 'Furnished' : 'Semi/Unfurn.'}</div>
                  </div>
                </div>

                <div>
                  <h2 className="text-lg font-bold text-white mb-2">About this residence</h2>
                  <p className="text-sm text-slate-300 leading-relaxed">{item.summary}</p>
                  <p className="text-sm text-slate-400 leading-relaxed mt-2">{item.property?.description}</p>
                </div>

                <div>
                  <h2 className="text-lg font-bold text-white mb-3">Amenities</h2>
                  <div className="flex flex-wrap gap-2">
                    {(item.property?.amenities ?? []).map((a: string) => (
                      <span key={a} className="px-3.5 py-1.5 rounded-full text-xs font-medium bg-lavender/15 text-lavender-soft border border-lavender/30">
                        {a}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="rounded-2xl bg-obsidian/70 border border-white/10 p-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-xs text-slate-400">Geospatial Coordinates (WGS-84)</div>
                    <div className="font-mono text-sm text-neon mt-0.5">
                      {item.property?.latitude}, {item.property?.longitude}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-xs text-slate-400">Assigned Broker</div>
                    <div className="text-sm font-semibold text-white">{item.broker?.fullName ?? 'PropertySphere Direct'}</div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Right Action Column */}
          <div className="xl:col-span-4 space-y-5">
            {feedback && (
              <div
                className={`p-4 rounded-2xl border text-xs font-medium ${
                  feedback.type === 'ok'
                    ? 'bg-emerald-400/15 border-emerald-400/40 text-emerald-200'
                    : 'bg-rose-500/15 border-rose-500/40 text-rose-200'
                }`}
              >
                {feedback.msg}
              </div>
            )}

            {!user && (
              <div className="glass-panel rounded-3xl p-6 space-y-3 text-center">
                <div className="font-bold text-white">Ready to inquire or apply?</div>
                <p className="text-xs text-slate-400">Sign in as a Prospective Tenant (or any demo role) to send inquiries, book visits, or submit an application.</p>
                <Link href="/login" className="bubble-btn bubble-neon w-full">Sign In to Continue</Link>
              </div>
            )}

            {user && (
              <>
                <form onSubmit={submitInquiry} className="glass-panel rounded-3xl p-5 space-y-3">
                  <h3 className="font-bold text-white flex items-center gap-2 text-sm">
                    <MessageSquare className="w-4 h-4 text-neon" /> Send Inquiry
                  </h3>
                  <textarea value={inqMsg} onChange={(e) => setInqMsg(e.target.value)} rows={3} className="ps-input text-xs" />
                  <button type="submit" className="bubble-btn bubble-ghost w-full text-xs">
                    <Send className="w-3.5 h-3.5" /> Send Message
                  </button>
                </form>

                <form onSubmit={bookVisit} className="glass-panel rounded-3xl p-5 space-y-3">
                  <h3 className="font-bold text-white flex items-center gap-2 text-sm">
                    <Calendar className="w-4 h-4 text-lavender" /> Schedule Site Visit
                  </h3>
                  <input type="datetime-local" value={visitDate} onChange={(e) => setVisitDate(e.target.value)} className="ps-input text-xs" />
                  <button type="submit" className="bubble-btn bubble-lavender w-full text-xs">
                    Book Walkthrough
                  </button>
                </form>

                <form onSubmit={submitApplication} className="glass-panel rounded-3xl p-5 space-y-3">
                  <h3 className="font-bold text-white text-sm">Apply for Tenancy</h3>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="text-[11px] text-slate-400 block mb-1">Monthly Income (₹)</label>
                      <input type="number" value={income} onChange={(e) => setIncome(e.target.value)} className="ps-input text-xs" />
                    </div>
                    <div>
                      <label className="text-[11px] text-slate-400 block mb-1">Term (Months)</label>
                      <input type="number" value={termMonths} onChange={(e) => setTermMonths(e.target.value)} className="ps-input text-xs" />
                    </div>
                  </div>
                  <div>
                    <label className="text-[11px] text-slate-400 block mb-1">Preferred Start Date</label>
                    <input type="date" value={desiredStart} onChange={(e) => setDesiredStart(e.target.value)} className="ps-input text-xs" />
                  </div>
                  <button type="submit" className="bubble-btn bubble-neon w-full text-xs">
                    Submit Application
                  </button>
                  <p className="text-[10px] text-slate-400 text-center">
                    Duplicate active applications are automatically blocked by the backend.
                  </p>
                </form>
              </>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
