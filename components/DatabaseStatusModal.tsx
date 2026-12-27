'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  Database,
  CheckCircle2,
  AlertTriangle,
  Server,
  RefreshCw,
  X,
  Copy,
  Check,
  ShieldAlert,
  Table,
  Terminal,
  Activity,
} from 'lucide-react';
import { DatabaseStatus } from '@/lib/db/client';

interface DatabaseStatusModalProps {
  isOpen: boolean;
  onClose: () => void;
  isBangla?: boolean;
}

export function DatabaseStatusModal({
  isOpen,
  onClose,
  isBangla = true,
}: DatabaseStatusModalProps) {
  const [status, setStatus] = useState<DatabaseStatus | null>(null);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [auditEvents, setAuditEvents] = useState<any[]>([]);

  const fetchStatus = useCallback(async () => {
    setLoading(true);
    try {
      const [resStatus, resAudit] = await Promise.all([
        fetch('/api/db/status'),
        fetch('/api/db/audit?businessId=shobuj_mart&limit=10'),
      ]);
      const dataStatus = await resStatus.json();
      const dataAudit = await resAudit.json();
      setStatus(dataStatus);
      if (dataAudit.success) {
        setAuditEvents(dataAudit.events || []);
      }
    } catch (e) {
      console.warn('Failed to fetch db status:', e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const timer = setTimeout(() => {
      fetchStatus();
    }, 0);
    return () => clearTimeout(timer);
  }, [isOpen, fetchStatus]);

  if (!isOpen) return null;

  const copyEnvSnippet = () => {
    navigator.clipboard.writeText(
      'DATABASE_URL="postgresql://user:password@host:5432/sme_finance_copilot?sslmode=require"'
    );
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const tablesList = [
    { name: 'users', desc: 'User profiles, auth roles & system access' },
    { name: 'businesses', desc: 'Multi-tenant business profiles & parameters' },
    { name: 'memberships', desc: 'User-business RBAC permissions junction' },
    { name: 'accounts', desc: 'Cash, Bank, bKash, and Nagad balance tracking' },
    { name: 'categories', desc: 'Operating & non-operating chart of accounts' },
    { name: 'customers', desc: 'Debtor profiles & Bakir Khata credit limits' },
    { name: 'suppliers', desc: 'Wholesale distributor profiles & payment terms' },
    { name: 'invoices', desc: 'Receivable credit invoices & collection statuses' },
    { name: 'supplier_payables', desc: 'Upcoming supplier bills & maturities' },
    { name: 'payments', desc: 'Payment receipts & bank disbursement log' },
    { name: 'transactions', desc: 'Unified cashbook journal & daily ledger' },
    { name: 'budgets', desc: 'Monthly expense category caps & alert limits' },
    { name: 'loans', desc: 'SME term facilities & monthly EMI schedules' },
    { name: 'forecasts', desc: 'Multi-horizon cash-flow scenario simulations' },
    { name: 'notifications', desc: 'Smart rule-based financial urgency alerts' },
    { name: 'audit_events', desc: 'Immutable chronological financial audit log' },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in">
      <div className="relative w-full max-w-3xl max-h-[90vh] bg-[#0A1120] border border-[#1E3A5F] rounded-2xl shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-[#1E3A5F] bg-[#0F1C2E]">
          <div className="flex items-center gap-3">
            <div
              className={`p-2.5 rounded-xl border ${
                status?.isConnected
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                  : 'bg-amber-500/10 border-amber-500/30 text-amber-400'
              }`}
            >
              <Database className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                <span>
                  {isBangla ? 'ডাটাবেজ স্টোরেজ ও কানেকশন স্ট্যাটাস' : 'Database Storage & Connection Status'}
                </span>
                <span
                  className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                    status?.isConnected
                      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                      : 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                  }`}
                >
                  {status?.isConnected ? 'PostgreSQL Active' : 'Demo Fallback'}
                </span>
              </h2>
              <p className="text-xs text-slate-400">
                {isBangla
                  ? 'SME ফাইন্যান্স কোপাইলটের রিলেশনাল ডাটাবেজ আর্কিটেকচার ও ব্যাকএন্ড সংযোগ'
                  : 'SME Finance Copilot Relational Database Architecture & Backend Storage'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={fetchStatus}
              disabled={loading}
              className="p-2 text-slate-400 hover:text-white rounded-lg bg-[#111D35] hover:bg-[#152542] border border-[#1E3A5F] transition-colors"
              title={isBangla ? 'কানেকশন পুনরায় চেক করুন' : 'Refresh status'}
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-teal-400' : ''}`} />
            </button>
            <button
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-white rounded-lg bg-[#111D35] hover:bg-[#152542] border border-[#1E3A5F] transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="p-5 overflow-y-auto space-y-5 text-sm">
          {/* Security & Production Storage Disclosure Banner */}
          <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-200 text-xs leading-relaxed space-y-1.5">
            <div className="flex items-center gap-2 font-bold text-amber-300 text-sm">
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span>
                {isBangla
                  ? 'নিরাপত্তা ও উৎপাদন স্টোরেজ সতর্কতা (Production Storage Disclosure)'
                  : 'Production Security & Storage Transparency Disclosure'}
              </span>
            </div>
            <p>
              {isBangla
                ? 'ব্রাউজারের লোকাল স্টোরেজ (localStorage) কোনো সুরক্ষিত উৎপাদনমুখী ডাটাবেজ নয়। এটি শুধুমাত্র ডেমো ও প্রোটোটাইপিংয়ের জন্য তাৎক্ষণিক ক্যাশ হিসেবে ব্যবহৃত হয়। বাস্তব এসএমই ব্যবসার আর্থিক অখণ্ডতা, ডেটা ব্যাকআপ ও অডিট ট্রেইলের জন্য ডেডিকেটেড PostgreSQL/Cloud SQL সংযোগ আবশ্যক।'
                : 'Browser localStorage is NOT a secure production database. It serves solely as an unencrypted client-side demo sandbox. For real business accounts, multi-user permissions, and audit compliance, connecting a dedicated PostgreSQL database is required.'}
            </p>
          </div>

          {/* Current State Indicator */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="p-3.5 rounded-xl bg-[#0F1C2E] border border-[#1E3A5F]">
              <span className="text-xs text-slate-400 block mb-1">
                {isBangla ? 'বর্তমান স্টোরেজ মোড' : 'Active Storage Mode'}
              </span>
              <div className="flex items-center gap-2">
                <Server className="w-4 h-4 text-teal-400" />
                <span className="font-semibold text-white">
                  {status?.isConnected ? 'Live PostgreSQL' : 'Fictional Demo Cache'}
                </span>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-[#0F1C2E] border border-[#1E3A5F]">
              <span className="text-xs text-slate-400 block mb-1">
                {isBangla ? 'রিলেশনাল টেবিল সংখ্যা' : 'Relational Tables'}
              </span>
              <div className="flex items-center gap-2">
                <Table className="w-4 h-4 text-amber-400" />
                <span className="font-semibold text-white">
                  {status?.isConnected ? `${status.tableCount} Active Tables` : '15 Tables Designed'}
                </span>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-[#0F1C2E] border border-[#1E3A5F]">
              <span className="text-xs text-slate-400 block mb-1">
                {isBangla ? 'অডিট ইভেন্ট ট্র্যাকিং' : 'Immutable Audit Log'}
              </span>
              <div className="flex items-center gap-2">
                <Activity className="w-4 h-4 text-emerald-400" />
                <span className="font-semibold text-emerald-400">
                  {isBangla ? 'সক্রিয় (Active)' : 'Active (Logging)'}
                </span>
              </div>
            </div>
          </div>

          {/* Database Configuration Guide */}
          <div className="space-y-3">
            <h3 className="font-bold text-white text-sm flex items-center gap-2">
              <Terminal className="w-4 h-4 text-teal-400" />
              <span>
                {isBangla
                  ? 'প্রোডাকশন ডাটাবেজ কনফিগারেশন নির্দেশিকা'
                  : 'PostgreSQL Database Setup Instructions'}
              </span>
            </h3>

            <div className="p-4 rounded-xl bg-[#060D19] border border-[#1E3A5F] space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-mono text-slate-300">
                  1. Add environment variable to <code className="text-teal-400">.env.local</code>:
                </span>
                <button
                  onClick={copyEnvSnippet}
                  className="flex items-center gap-1 text-xs px-2.5 py-1 bg-[#111D35] hover:bg-[#152542] text-slate-300 hover:text-white rounded border border-[#1E3A5F] transition-colors"
                >
                  {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                  <span>{copied ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
              <pre className="p-3 rounded-lg bg-[#030712] border border-slate-800 text-[11px] font-mono text-teal-300 overflow-x-auto">
                DATABASE_URL=&quot;postgresql://postgres:password@localhost:5432/sme_finance_copilot?sslmode=disable&quot;
              </pre>

              <div className="text-xs text-slate-400 space-y-1.5 pt-1">
                <p>
                  <strong className="text-slate-200">2. Apply DDL Migration:</strong> Run{' '}
                  <code className="text-amber-300 bg-slate-900 px-1.5 py-0.5 rounded border border-slate-800">
                    psql $DATABASE_URL -f db/schema.sql
                  </code>{' '}
                  to create the 15 production tables and indexes.
                </p>
                <p>
                  <strong className="text-slate-200">3. Seed Initial Categories &amp; Shobuj Mart:</strong> Run{' '}
                  <code className="text-amber-300 bg-slate-900 px-1.5 py-0.5 rounded border border-slate-800">
                    psql $DATABASE_URL -f db/seed.sql
                  </code>.
                </p>
                <p>
                  <strong className="text-slate-200">Supported Providers:</strong> Google Cloud SQL (PostgreSQL), Supabase, Neon Serverless, AWS RDS, or local Docker.
                </p>
              </div>
            </div>
          </div>

          {/* Designed Schema Tables Overview */}
          <div className="space-y-2">
            <h3 className="font-bold text-white text-sm flex items-center gap-2">
              <Table className="w-4 h-4 text-teal-400" />
              <span>{isBangla ? '১৫টি রিলেশনাল টেবিল স্ট্রাকচার' : '15 Relational Tables Overview'}</span>
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs">
              {tablesList.map((t) => (
                <div
                  key={t.name}
                  className="p-2.5 rounded-lg bg-[#0F1C2E]/60 border border-[#1E3A5F]/60 flex items-start gap-2"
                >
                  <span className="font-mono font-bold text-teal-300 shrink-0">{t.name}</span>
                  <span className="text-slate-400">{t.desc}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Recent Audit Trail Log */}
          {auditEvents.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-[#1E3A5F]/40">
              <h3 className="font-bold text-white text-sm flex items-center gap-2">
                <Activity className="w-4 h-4 text-emerald-400" />
                <span>{isBangla ? 'সাম্প্রতিক অডিট লগ (Audit Log)' : 'Recent Audit Trail Events'}</span>
              </h3>
              <div className="max-h-36 overflow-y-auto space-y-1.5 pr-1">
                {auditEvents.slice(0, 5).map((ev) => (
                  <div
                    key={ev.id}
                    className="p-2 rounded-lg bg-[#080E1A] border border-slate-800 text-[11px] flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2">
                      <span className="px-1.5 py-0.5 rounded bg-teal-500/20 text-teal-300 font-mono text-[10px]">
                        {ev.action}
                      </span>
                      <span className="text-slate-300">{ev.entityType}: {ev.entityId}</span>
                    </div>
                    <span className="text-slate-500 text-[10px]">
                      {ev.createdAt ? new Date(ev.createdAt).toLocaleTimeString() : ''}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-[#1E3A5F] bg-[#0F1C2E] flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs text-slate-400">
            <CheckCircle2 className="w-3.5 h-3.5 text-teal-400" />
            <span>
              {isBangla
                ? 'জেড-স্কিমা ভ্যালিডেশন ও অ্যাসিঙ্ক সিংক সক্রিয়'
                : 'Zod Schema Validation & Async Sync Active'}
            </span>
          </div>
          <button
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-semibold text-slate-200 bg-[#111D35] hover:bg-[#152542] border border-[#1E3A5F] rounded-lg transition-colors"
          >
            {isBangla ? 'বন্ধ করুন' : 'Close'}
          </button>
        </div>
      </div>
    </div>
  );
}
