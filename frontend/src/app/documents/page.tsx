'use client';

import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, FolderLock, Upload } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { RoleGate } from '@/components/RoleGate';
import { apiFetch } from '@/lib/api';

export default function DocumentsPage() {
  const qc = useQueryClient();
  const [notice, setNotice] = useState('');
  const [fileName, setFileName] = useState('');
  const [category, setCategory] = useState('compliance');

  const { data } = useQuery({
    queryKey: ['documents-vault'],
    queryFn: () => apiFetch<{ data: any[] }>('/documents'),
  });

  const downloadDoc = async (id: string) => {
    setNotice('');
    try {
      const res = await apiFetch<{ data: any }>(`/documents/${id}/download`);
      setNotice(`Verified access: ${res.data.fileName} — ${res.data.contentPreview}`);
    } catch (err: any) {
      setNotice(err.message);
    }
  };

  const uploadMeta = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice('');
    try {
      await apiFetch('/documents', {
        method: 'POST',
        body: JSON.stringify({
          entityType: 'lease',
          entityId: 'lse-001',
          fileName: fileName.trim() || 'Document_Sandbox.pdf',
          category,
          sizeBytes: 152400,
        }),
      });
      setFileName('');
      setNotice('Protected document metadata registered in sandbox storage.');
      qc.invalidateQueries({ queryKey: ['documents-vault'] });
    } catch (err: any) {
      setNotice(err.message);
    }
  };

  return (
    <AppShell>
      <RoleGate allowed={['admin', 'owner', 'broker', 'active_tenant', 'prospective_tenant', 'facility_manager']}>
        <div className="space-y-6">
          <div>
            <h1 className="text-3xl font-extrabold text-white flex items-center gap-2.5">
              <FolderLock className="w-7 h-7 text-lavender" /> Protected Document Vault
            </h1>
            <p className="text-sm text-slate-400 mt-1">
              Every document download verifies ownership, lease membership, or role permissions on the server.
            </p>
          </div>

          {notice && (
            <div className="p-4 rounded-2xl bg-neon/10 border border-neon/35 text-neon text-xs font-medium">{notice}</div>
          )}

          <form onSubmit={uploadMeta} className="glass-panel rounded-3xl p-5 flex flex-wrap gap-3 items-center">
            <input
              required
              value={fileName}
              onChange={(e) => setFileName(e.target.value)}
              placeholder="e.g. Rental_Receipt_Dec2026.pdf"
              className="ps-input flex-1 min-w-[220px]"
            />
            <select value={category} onChange={(e) => setCategory(e.target.value)} className="ps-input w-48">
              <option value="lease_contract">Lease Contract</option>
              <option value="income_proof">Income Proof</option>
              <option value="compliance">Compliance</option>
              <option value="receipt">Payment Receipt</option>
            </select>
            <button type="submit" className="bubble-btn bubble-lavender text-xs">
              <Upload className="w-4 h-4" /> Register Sandbox Doc
            </button>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {(data?.data ?? []).map((doc) => (
              <div key={doc.id} className="glass-panel rounded-3xl p-5 flex flex-col justify-between gap-4">
                <div>
                  <span className="text-[10px] uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-lavender/15 text-lavender-soft border border-lavender/35">
                    {doc.category.replace(/_/g, ' ')}
                  </span>
                  <h3 className="font-bold text-white text-sm mt-2 break-all">{doc.fileName}</h3>
                  <p className="text-xs text-slate-400 mt-1">
                    {doc.entityType} · {(doc.sizeBytes / 1024).toFixed(1)} KB · Uploaded by {doc.uploaderName}
                  </p>
                </div>
                <button onClick={() => downloadDoc(doc.id)} className="bubble-btn bubble-ghost w-full text-xs">
                  <Download className="w-3.5 h-3.5 text-neon" /> Verify &amp; Access
                </button>
              </div>
            ))}
          </div>
        </div>
      </RoleGate>
    </AppShell>
  );
}
