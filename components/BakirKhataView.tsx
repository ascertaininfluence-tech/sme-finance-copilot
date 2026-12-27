'use client';

import React, { useState, useMemo } from 'react';
import { CustomerDue, FinancialHealthMetrics, BusinessProfile, PaymentMethod, PaymentRecord } from '@/lib/types';
import { Language, DICTIONARY, formatTaka, formatDateBD } from '@/lib/i18n';
import { EmptyState } from '@/components/ui/EmptyState';
import { ModalInvoiceReceipt } from '@/components/ModalInvoiceReceipt';
import {
  BookOpen,
  Plus,
  Sparkles,
  PhoneCall,
  Search,
  CheckCircle2,
  AlertTriangle,
  Check,
  FileText,
  Printer,
  User,
  Users,
  Clock,
  ChevronDown,
  ChevronUp,
  History,
  ArrowRight,
  ShieldAlert,
  Wallet,
} from 'lucide-react';

interface BakirKhataViewProps {
  customerDues: CustomerDue[];
  metrics: FinancialHealthMetrics;
  profile: BusinessProfile;
  language: Language;
  onOpenAddDueModal: () => void;
  onSelectCustomerForReminder: (customer: CustomerDue) => void;
  onRecordDuePayment: (dueId: string, amountPaid: number, method?: PaymentMethod, notes?: string) => void;
  onOpenCopilotWithPrompt: (prompt: string, analysisType?: string) => void;
}

export function BakirKhataView({
  customerDues,
  metrics,
  profile,
  language,
  onOpenAddDueModal,
  onSelectCustomerForReminder,
  onRecordDuePayment,
  onOpenCopilotWithPrompt,
}: BakirKhataViewProps) {
  const t = DICTIONARY[language];
  const isBangla = language === 'bn';

  // Sub-view Tabs
  const [activeSubTab, setActiveSubTab] = useState<'ledger' | 'profiles' | 'aging'>('ledger');

  // Ledger Filter & Search
  const [filter, setFilter] = useState<'all' | 'overdue' | 'partial' | 'paid'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Collect Payment Modal State
  const [collectingDue, setCollectingDue] = useState<CustomerDue | null>(null);
  const [collectAmount, setCollectAmount] = useState<string>('');
  const [collectMethod, setCollectMethod] = useState<PaymentMethod>('cash');
  const [collectNotes, setCollectNotes] = useState<string>('');

  // Invoice / Receipt Preview Modal State
  const [printModalState, setPrintModalState] = useState<{
    isOpen: boolean;
    mode: 'invoice' | 'receipt';
    due: CustomerDue | null;
    paymentRecord?: PaymentRecord | null;
  }>({
    isOpen: false,
    mode: 'invoice',
    due: null,
  });

  // Expanded History Rows
  const [expandedDueIds, setExpandedDueIds] = useState<Record<string, boolean>>({});

  const toggleExpand = (id: string) => {
    setExpandedDueIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  // Filtered Ledger Dues
  const filteredDues = useMemo(() => {
    return customerDues.filter((due) => {
      const remaining = due.amountDue - (due.paidAmount || 0);
      if (filter === 'overdue' && (due.status === 'paid' || due.daysOverdue <= 0)) return false;
      if (filter === 'partial' && (due.status !== 'partial' || remaining <= 0)) return false;
      if (filter === 'paid' && due.status !== 'paid') return false;

      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        return (
          due.customerName.toLowerCase().includes(q) ||
          due.phone.includes(q) ||
          due.itemsDescription.toLowerCase().includes(q) ||
          (due.invoiceNumber && due.invoiceNumber.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [customerDues, filter, searchQuery]);

  // Aggregated Customer Profiles
  const customerProfiles = useMemo(() => {
    const map = new Map<string, {
      name: string;
      phone: string;
      address?: string;
      totalInvoiced: number;
      totalPaid: number;
      outstanding: number;
      invoiceCount: number;
      riskRating: 'HIGH' | 'MEDIUM' | 'LOW';
      latestDueDate?: string;
    }>();

    for (const due of customerDues) {
      const key = `${due.customerName.trim().toLowerCase()}_${due.phone.trim()}`;
      const existing = map.get(key);
      const remaining = Math.max(0, due.amountDue - (due.paidAmount || 0));

      if (existing) {
        existing.totalInvoiced += due.amountDue;
        existing.totalPaid += (due.paidAmount || 0);
        existing.outstanding += remaining;
        existing.invoiceCount += 1;
        if (due.riskRating === 'HIGH') existing.riskRating = 'HIGH';
        else if (due.riskRating === 'MEDIUM' && existing.riskRating !== 'HIGH') existing.riskRating = 'MEDIUM';
      } else {
        map.set(key, {
          name: due.customerName,
          phone: due.phone,
          address: due.customerAddress,
          totalInvoiced: due.amountDue,
          totalPaid: due.paidAmount || 0,
          outstanding: remaining,
          invoiceCount: 1,
          riskRating: due.riskRating,
          latestDueDate: due.dueDate,
        });
      }
    }

    return Array.from(map.values()).sort((a, b) => b.outstanding - a.outstanding);
  }, [customerDues]);

  // Aging Summary & Brackets
  const agingBrackets = useMemo(() => {
    const currentList: CustomerDue[] = [];
    const days1to30List: CustomerDue[] = [];
    const days31to60List: CustomerDue[] = [];
    const days60PlusList: CustomerDue[] = [];

    let currentTotal = 0;
    let days1to30Total = 0;
    let days31to60Total = 0;
    let days60PlusTotal = 0;

    for (const due of customerDues) {
      if (due.status === 'paid') continue;
      const rem = Math.max(0, due.amountDue - (due.paidAmount || 0));
      if (rem <= 0) continue;

      if (due.daysOverdue <= 0) {
        currentTotal += rem;
        currentList.push(due);
      } else if (due.daysOverdue <= 30) {
        days1to30Total += rem;
        days1to30List.push(due);
      } else if (due.daysOverdue <= 60) {
        days31to60Total += rem;
        days31to60List.push(due);
      } else {
        days60PlusTotal += rem;
        days60PlusList.push(due);
      }
    }

    const totalOpenAR = currentTotal + days1to30Total + days31to60Total + days60PlusTotal;

    return {
      current: { total: currentTotal, list: currentList, pct: totalOpenAR > 0 ? (currentTotal / totalOpenAR) * 100 : 0 },
      days1to30: { total: days1to30Total, list: days1to30List, pct: totalOpenAR > 0 ? (days1to30Total / totalOpenAR) * 100 : 0 },
      days31to60: { total: days31to60Total, list: days31to60List, pct: totalOpenAR > 0 ? (days31to60Total / totalOpenAR) * 100 : 0 },
      days60Plus: { total: days60PlusTotal, list: days60PlusList, pct: totalOpenAR > 0 ? (days60PlusTotal / totalOpenAR) * 100 : 0 },
      totalOpenAR,
    };
  }, [customerDues]);

  // Quick or Full Payment Handler
  const handleOpenCollectModal = (due: CustomerDue) => {
    const rem = due.amountDue - (due.paidAmount || 0);
    setCollectingDue(due);
    setCollectAmount(rem.toString());
    setCollectMethod('cash');
    setCollectNotes('');
  };

  const handleConfirmCollect = (e: React.FormEvent) => {
    e.preventDefault();
    if (!collectingDue) return;
    const amt = parseFloat(collectAmount);
    if (isNaN(amt) || amt <= 0) return;

    onRecordDuePayment(collectingDue.id, amt, collectMethod, collectNotes);
    setCollectingDue(null);
  };

  const openInvoicePrint = (due: CustomerDue) => {
    setPrintModalState({
      isOpen: true,
      mode: 'invoice',
      due,
    });
  };

  const openReceiptPrint = (due: CustomerDue, record?: PaymentRecord) => {
    setPrintModalState({
      isOpen: true,
      mode: 'receipt',
      due,
      paymentRecord: record || (due.paymentHistory && due.paymentHistory[0]) || null,
    });
  };

  return (
    <div className="space-y-6">
      {/* 1. Top Header & Action Banner */}
      <div className="p-5 rounded-2xl bg-[#0C1527] border border-[#1E3A5F]/45 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-teal-400" />
            <h2 className="text-lg font-bold text-white tracking-tight">
              {isBangla ? 'বাকির খাতা ও গ্রাহক রিসিভেবল (Customer Receivables)' : 'Customer Credit Ledger & Receivables'}
            </h2>
          </div>
          <p className="text-xs text-slate-400 mt-1 max-w-xl">
            {isBangla
              ? 'গ্রাহকের বাকির চালান, কিস্তিতে আদায়, এজিং বিশ্লেষণ ও প্রিন্টযোগ্য রসিদ। দ্রুত আদায়ের কৌশল বজায় রাখুন।'
              : 'Track customer invoices, partial installment payments, aging report & printable money receipts.'}
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            onClick={onOpenAddDueModal}
            className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-950 bg-teal-400 hover:bg-teal-300 rounded-lg transition-colors shadow-sm"
          >
            <Plus className="w-4 h-4" />
            <span>{isBangla ? '+ নতুন চালান / বাকি লিখুন' : '+ New Invoice / Due'}</span>
          </button>
          <button
            onClick={() =>
              onOpenCopilotWithPrompt(
                isBangla
                  ? `আমাদের মোট ${customerDues.length} জন গ্রাহকের বাকির খাতা অডিট করুন। মোট বকেয়া ৳${metrics.totalCustomerDues.toLocaleString()} টাকার মধ্যে ৳${metrics.overdueCustomerDues.toLocaleString()} মেয়াদোত্তীর্ণ। দ্রুত আদায়ের কৌশল তৈরি করুন।`
                  : `Audit our Bakir Khata with ${customerDues.length} customers and ৳${metrics.totalCustomerDues.toLocaleString()} outstanding dues. Formulate recovery sequences.`,
                'dues_triage'
              )
            }
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-200 bg-[#111D35] hover:bg-[#152542] border border-[#1E3A5F] rounded-lg transition-colors whitespace-nowrap"
          >
            <Sparkles className="w-3.5 h-3.5 text-teal-400" />
            <span>{isBangla ? 'এআই কালেকশন অডিট' : 'AI Dues Triage'}</span>
          </button>
        </div>
      </div>

      {/* 2. Four Summary Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 font-tabular">
        <div className="p-4 rounded-xl bg-[#0C1527] border border-[#1E3A5F]/45">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-1 font-sans">
            <span>{isBangla ? 'মোট বকেয়া পাওনা' : 'Total Open Receivables'}</span>
            <BookOpen className="w-3.5 h-3.5 text-teal-400" />
          </div>
          <div className="text-2xl font-bold text-white">
            {formatTaka(metrics.totalCustomerDues, language)}
          </div>
          <p className="text-xs text-slate-500 mt-1 font-sans">
            {customerDues.filter((d) => d.status !== 'paid').length} {isBangla ? 'টি সক্রিয় বাকির চালান' : 'Active Credit Invoices'}
          </p>
        </div>

        <div className="p-4 rounded-xl bg-[#0C1527] border border-[#1E3A5F]/45">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-1 font-sans">
            <span>{isBangla ? 'মেয়াদোত্তীর্ণ বকেয়া' : 'Overdue Receivables'}</span>
            <AlertTriangle className="w-3.5 h-3.5 text-rose-400" />
          </div>
          <div className="text-2xl font-bold text-rose-400">
            {formatTaka(metrics.overdueCustomerDues, language)}
          </div>
          <p className="text-xs text-rose-400/80 mt-1 font-sans">
            {customerDues.filter((d) => d.status !== 'paid' && d.daysOverdue > 0).length} {isBangla ? 'জন গ্রাহকের মেয়াদ পার হয়েছে' : 'Accounts past due date'}
          </p>
        </div>

        <div className="p-4 rounded-xl bg-[#0C1527] border border-[#1E3A5F]/45">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-1 font-sans">
            <span>{t.duesModule.dsoLabel}</span>
            <span className="text-amber-400 text-xs font-mono font-bold">DSO</span>
          </div>
          <div className="text-2xl font-bold text-white">
            {metrics.dso} {isBangla ? 'দিন' : 'Days'}
          </div>
          <p className="text-xs text-slate-500 mt-1 font-sans">
            {isBangla ? 'গড় আদায় সময় (টার্গেট ৩০ দিনের নিচে)' : 'Average collection period (Target <30d)'}
          </p>
        </div>

        <div className="p-4 rounded-xl bg-[#0C1527] border border-[#1E3A5F]/45">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-1 font-sans">
            <span>{isBangla ? 'আদায় করা মোট বাকি' : 'Total Recovered'}</span>
            <CheckCircle2 className="w-3.5 h-3.5 text-teal-400" />
          </div>
          <div className="text-2xl font-bold text-teal-400">
            {formatTaka(
              customerDues.reduce((s, d) => s + (d.paidAmount || 0), 0),
              language
            )}
          </div>
          <p className="text-xs text-slate-500 mt-1 font-sans">
            {isBangla ? 'ক্যাশ ও ব্যাংকে সফল জমা' : 'Deposited to liquid accounts'}
          </p>
        </div>
      </div>

      {/* 3. Sub-Navigation Tabs */}
      <div className="flex items-center gap-2 p-1 bg-[#091122] rounded-xl border border-[#1E3A5F]/40 font-sans text-xs">
        <button
          onClick={() => setActiveSubTab('ledger')}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-colors ${
            activeSubTab === 'ledger'
              ? 'bg-teal-500/20 text-teal-300 font-semibold border border-teal-500/30'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <FileText className="w-3.5 h-3.5" />
          <span>{isBangla ? 'ইনভয়েস ও বকেয়া লেজার' : 'Invoices & Receivables'}</span>
          <span className="px-1.5 py-0.2 rounded-full bg-slate-800 text-[10px] text-slate-300">
            {customerDues.length}
          </span>
        </button>

        <button
          onClick={() => setActiveSubTab('profiles')}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-colors ${
            activeSubTab === 'profiles'
              ? 'bg-teal-500/20 text-teal-300 font-semibold border border-teal-500/30'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <Users className="w-3.5 h-3.5" />
          <span>{isBangla ? 'গ্রাহক প্রোফাইল ডিরেক্টরি' : 'Customer Profiles'}</span>
          <span className="px-1.5 py-0.2 rounded-full bg-slate-800 text-[10px] text-slate-300">
            {customerProfiles.length}
          </span>
        </button>

        <button
          onClick={() => setActiveSubTab('aging')}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-colors ${
            activeSubTab === 'aging'
              ? 'bg-teal-500/20 text-teal-300 font-semibold border border-teal-500/30'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <Clock className="w-3.5 h-3.5" />
          <span>{isBangla ? 'বকেয়ার বয়স রিপোর্ট (Aging Analysis)' : 'AR Aging Report'}</span>
        </button>
      </div>

      {/* 4. TAB CONTENT: Invoices & Receivables Ledger */}
      {activeSubTab === 'ledger' && (
        <div className="rounded-2xl bg-[#0C1527] border border-[#1E3A5F]/45 overflow-hidden font-tabular">
          {/* Table Filters & Search */}
          <div className="p-4 border-b border-[#15233E] flex flex-col sm:flex-row sm:items-center justify-between gap-3 font-sans">
            <div className="flex items-center gap-1.5 p-1 bg-[#070D1E] rounded-lg border border-[#15233E] text-xs font-medium">
              <button
                onClick={() => setFilter('all')}
                className={`px-3 py-1 rounded transition-colors ${
                  filter === 'all'
                    ? 'bg-[#111D35] text-white font-semibold'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {isBangla ? `সবগুলো (${customerDues.length})` : `All (${customerDues.length})`}
              </button>
              <button
                onClick={() => setFilter('overdue')}
                className={`px-3 py-1 rounded transition-colors ${
                  filter === 'overdue'
                    ? 'bg-rose-950/60 text-rose-300 font-semibold border border-rose-800/40'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {isBangla
                  ? `মেয়াদোত্তীর্ণ (${customerDues.filter((d) => d.status !== 'paid' && d.daysOverdue > 0).length})`
                  : 'Overdue'}
              </button>
              <button
                onClick={() => setFilter('partial')}
                className={`px-3 py-1 rounded transition-colors ${
                  filter === 'partial'
                    ? 'bg-amber-950/60 text-amber-300 font-semibold border border-amber-800/40'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {isBangla ? 'আংশিক পরিশোধ' : 'Partial'}
              </button>
              <button
                onClick={() => setFilter('paid')}
                className={`px-3 py-1 rounded transition-colors ${
                  filter === 'paid'
                    ? 'bg-teal-950/60 text-teal-300 font-semibold border border-teal-800/40'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {isBangla ? 'পরিশোধিত' : 'Cleared'}
              </button>
            </div>

            <div className="relative font-sans">
              <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-500" />
              <input
                type="text"
                placeholder={isBangla ? 'নাম, ফোন বা চালান নং...' : 'Search name, phone or invoice #...'}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-8 pr-3 py-1.5 bg-[#070D1E] border border-[#15233E] rounded-lg text-xs text-white placeholder-slate-500 focus:outline-none focus:border-teal-400 w-full sm:w-64"
              />
            </div>
          </div>

          {/* Table */}
          <div className="overflow-x-auto">
            {filteredDues.length === 0 ? (
              <EmptyState
                icon={BookOpen}
                title={isBangla ? 'কোনো বাকির রেকর্ড পাওয়া যায়নি' : 'No Customer Dues Found'}
                description={
                  isBangla
                    ? 'ফিল্টার পরিবর্তন করুন অথবা নতুন গ্রাহকের বাকির হিসাব যুক্ত করুন।'
                    : 'Adjust your search filter or record a new customer credit line.'
                }
                actionLabel={isBangla ? '+ নতুন চালান লিখুন' : '+ Record Due'}
                onAction={onOpenAddDueModal}
              />
            ) : (
              <table className="w-full text-left text-xs text-slate-300">
                <thead className="bg-[#091122] text-slate-400 border-b border-[#15233E] uppercase text-[11px] tracking-wider font-semibold font-sans">
                  <tr>
                    <th className="py-3 px-3"># চালান ও গ্রাহক</th>
                    <th className="py-3 px-3">ফোন নম্বর</th>
                    <th className="py-3 px-3">মালের বিবরণ</th>
                    <th className="py-3 px-3 text-right">মোট চালান</th>
                    <th className="py-3 px-3 text-right">জমা দেওয়া</th>
                    <th className="py-3 px-3 text-right">অবশিষ্ট বকেয়া</th>
                    <th className="py-3 px-3 text-center">মেয়াদ তারিখ</th>
                    <th className="py-3 px-3 text-right">অ্যাকশন</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#15233E]">
                  {filteredDues.map((due) => {
                    const remaining = due.amountDue - (due.paidAmount || 0);
                    const isPaid = due.status === 'paid';
                    const isExpanded = !!expandedDueIds[due.id];
                    const hasPayments = (due.paymentHistory && due.paymentHistory.length > 0) || (due.paidAmount > 0);

                    return (
                      <React.Fragment key={due.id}>
                        <tr className="hover:bg-[#111D35]/50 transition-colors">
                          <td className="py-3 px-3 font-sans">
                            <div className="flex items-center gap-1.5">
                              <span className="font-mono text-[10px] text-teal-400 bg-teal-950/50 px-1.5 py-0.5 rounded border border-teal-800/40">
                                {due.invoiceNumber || `INV-${due.id.slice(-4)}`}
                              </span>
                              <span className="font-semibold text-white">{due.customerName}</span>
                            </div>
                            {due.notes && (
                              <div className="text-[11px] text-slate-500 italic truncate max-w-xs mt-0.5">
                                &quot;{due.notes}&quot;
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-3 font-mono text-slate-300">{due.phone}</td>
                          <td className="py-3 px-3 text-slate-300 font-sans max-w-xs truncate">
                            {due.itemsDescription}
                          </td>
                          <td className="py-3 px-3 text-right font-medium text-slate-300">
                            {formatTaka(due.amountDue, language)}
                          </td>
                          <td className="py-3 px-3 text-right text-teal-400 font-medium">
                            {formatTaka(due.paidAmount || 0, language)}
                          </td>
                          <td className="py-3 px-3 text-right font-bold text-white text-sm">
                            {formatTaka(remaining, language)}
                          </td>
                          <td className="py-3 px-3 text-center font-sans">
                            {isPaid ? (
                              <span className="px-2 py-0.5 rounded text-[11px] font-medium bg-teal-950/40 text-teal-400 border border-teal-800/40">
                                {isBangla ? 'পরিশোধিত' : 'Cleared'}
                              </span>
                            ) : due.daysOverdue > 0 ? (
                              <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-rose-950/50 text-rose-300 border border-rose-800/50">
                                {due.daysOverdue} {isBangla ? 'দিন পার' : 'd Overdue'}
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded text-[11px] text-slate-400 bg-slate-800">
                                {formatDateBD(due.dueDate, language)}
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-3 text-right font-sans">
                            <div className="flex items-center justify-end gap-1.5">
                              {/* Collect Partial/Full Payment */}
                              {!isPaid && (
                                <button
                                  onClick={() => handleOpenCollectModal(due)}
                                  className="px-2.5 py-1 text-[11px] font-semibold text-slate-950 bg-teal-400 hover:bg-teal-300 rounded transition-colors"
                                >
                                  {isBangla ? 'জমা নিন' : 'Collect'}
                                </button>
                              )}

                              {/* View / Print Invoice */}
                              <button
                                onClick={() => openInvoicePrint(due)}
                                className="p-1.5 text-slate-400 hover:text-white bg-slate-800 hover:bg-slate-700 rounded transition-colors"
                                title={isBangla ? 'চালান ইনভয়েস প্রিন্ট' : 'Print Invoice'}
                              >
                                <FileText className="w-3.5 h-3.5" />
                              </button>

                              {/* View / Print Money Receipt */}
                              {due.paidAmount > 0 && (
                                <button
                                  onClick={() => openReceiptPrint(due)}
                                  className="p-1.5 text-teal-400 hover:text-teal-200 bg-teal-950/40 border border-teal-800/40 rounded transition-colors"
                                  title={isBangla ? 'টাকা প্রাপ্তি রসিদ প্রিন্ট' : 'Print Money Receipt'}
                                >
                                  <Printer className="w-3.5 h-3.5" />
                                </button>
                              )}

                              {/* Remind Draft Notice */}
                              {!isPaid && (
                                <button
                                  onClick={() => onSelectCustomerForReminder(due)}
                                  className="px-2 py-1 text-[11px] text-teal-300 bg-teal-950/50 hover:bg-teal-900/50 border border-teal-800/50 rounded transition-colors flex items-center gap-1"
                                  title="Send SMS or WhatsApp reminder"
                                >
                                  <PhoneCall className="w-3 h-3" />
                                  <span>{isBangla ? 'তাগাদা' : 'Remind'}</span>
                                </button>
                              )}

                              {/* Toggle Payment History */}
                              {hasPayments && (
                                <button
                                  onClick={() => toggleExpand(due.id)}
                                  className="p-1.5 text-slate-400 hover:text-slate-200 transition-colors"
                                  title="Payment History"
                                >
                                  {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>

                        {/* Collapsible Payment History Row */}
                        {isExpanded && (
                          <tr className="bg-[#070D1E]/80 border-b border-[#15233E]">
                            <td colSpan={8} className="p-3 pl-8 text-xs font-sans">
                              <div className="flex items-center gap-2 mb-2 text-slate-400 font-semibold">
                                <History className="w-3.5 h-3.5 text-teal-400" />
                                <span>{isBangla ? 'পরিশোধ ও জমার ইতিহাস (Payment Records):' : 'Payment Collection History:'}</span>
                              </div>
                              {due.paymentHistory && due.paymentHistory.length > 0 ? (
                                <div className="space-y-1.5 font-tabular">
                                  {due.paymentHistory.map((rec) => (
                                    <div
                                      key={rec.id}
                                      className="flex items-center justify-between p-2 rounded bg-slate-900/70 border border-slate-800 text-slate-300 text-xs"
                                    >
                                      <div className="flex items-center gap-3">
                                        <span className="font-mono text-slate-400">{rec.date}</span>
                                        <span className="px-2 py-0.5 rounded bg-slate-800 text-[10px] uppercase font-semibold text-slate-300">
                                          {rec.paymentMethod.replace('_', ' ')}
                                        </span>
                                        <span className="text-slate-400 font-mono text-[11px]">
                                          {rec.receiptNumber || 'MR-AUTO'}
                                        </span>
                                        {rec.notes && <span className="text-slate-500 italic">&quot;{rec.notes}&quot;</span>}
                                      </div>
                                      <div className="flex items-center gap-3 font-semibold text-teal-400">
                                        <span>+ {formatTaka(rec.amount, language)}</span>
                                        <button
                                          onClick={() => openReceiptPrint(due, rec)}
                                          className="text-[10px] text-slate-400 hover:text-white underline font-sans"
                                        >
                                          {isBangla ? 'রসিদ' : 'Receipt'}
                                        </button>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              ) : (
                                <div className="p-2 rounded bg-slate-900/70 border border-slate-800 text-slate-400 flex items-center justify-between">
                                  <span>{isBangla ? 'প্রাথমিক নগদ আদায়:' : 'Initial Payment:'}</span>
                                  <span className="font-bold text-teal-400">{formatTaka(due.paidAmount, language)}</span>
                                </div>
                              )}
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* 5. TAB CONTENT: Customer Profiles Directory */}
      {activeSubTab === 'profiles' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {customerProfiles.map((cp) => {
              return (
                <div
                  key={`${cp.name}_${cp.phone}`}
                  className="p-4 rounded-xl bg-[#0C1527] border border-[#1E3A5F]/45 flex flex-col justify-between space-y-3 font-sans"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-full bg-teal-500/10 border border-teal-500/30 flex items-center justify-center text-teal-400 font-bold text-xs">
                          {cp.name.slice(0, 1)}
                        </div>
                        <div>
                          <h4 className="font-bold text-white text-sm">{cp.name}</h4>
                          <p className="text-xs text-slate-400 font-mono mt-0.5">{cp.phone}</p>
                        </div>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          cp.riskRating === 'HIGH'
                            ? 'bg-rose-950/60 text-rose-300 border border-rose-800/40'
                            : cp.riskRating === 'MEDIUM'
                            ? 'bg-amber-950/60 text-amber-300 border border-amber-800/40'
                            : 'bg-teal-950/60 text-teal-300 border border-teal-800/40'
                        }`}
                      >
                        {cp.riskRating} RISK
                      </span>
                    </div>

                    {cp.address && (
                      <p className="text-[11px] text-slate-500 mt-2">
                        📍 {cp.address}
                      </p>
                    )}
                  </div>

                  <div className="pt-3 border-t border-[#15233E] grid grid-cols-3 gap-2 text-center font-tabular">
                    <div>
                      <span className="text-[10px] text-slate-500 block">{isBangla ? 'মোট বাকির চালান' : 'Invoiced'}</span>
                      <span className="font-semibold text-xs text-slate-300">{formatTaka(cp.totalInvoiced, language)}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-500 block">{isBangla ? 'আদায়কৃত' : 'Recovered'}</span>
                      <span className="font-semibold text-xs text-teal-400">{formatTaka(cp.totalPaid, language)}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-500 block">{isBangla ? 'বর্তমান বকেয়া' : 'Balance'}</span>
                      <span className="font-bold text-xs text-rose-400">{formatTaka(cp.outstanding, language)}</span>
                    </div>
                  </div>

                  <div className="pt-1 flex items-center justify-between text-xs">
                    <span className="text-slate-500 text-[11px]">
                      {cp.invoiceCount} {isBangla ? 'টি চালান' : 'invoices recorded'}
                    </span>
                    <button
                      onClick={() => {
                        setSearchQuery(cp.name);
                        setActiveSubTab('ledger');
                      }}
                      className="text-teal-400 hover:text-teal-300 font-medium flex items-center gap-1 text-[11px]"
                    >
                      <span>{isBangla ? 'চালানগুলো দেখুন' : 'View Ledger'}</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 6. TAB CONTENT: Aging Analysis Report */}
      {activeSubTab === 'aging' && (
        <div className="space-y-6 font-sans">
          {/* Visual Aging Distribution Progress Bar */}
          <div className="p-5 rounded-2xl bg-[#0C1527] border border-[#1E3A5F]/45 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-bold text-white text-base">
                  {isBangla ? 'বকেয়া দেনার বয়স কাঠামো (AR Aging Distribution)' : 'Receivables Aging Distribution'}
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  {isBangla
                    ? 'মেয়াদ অনুযায়ী মোট বকেয়ার শ্রেণিবিভাগ। ৬০ দিনের বেশি পুরোনো বাকি দ্রুত আদায়ে ব্যবস্থা নিন।'
                    : 'Breakdown of outstanding balances across maturity buckets to control default risks.'}
                </p>
              </div>
              <div className="text-right font-tabular">
                <span className="text-xs text-slate-400 block">{isBangla ? 'মোট খোলা বকেয়া' : 'Total Open AR'}</span>
                <span className="text-xl font-black text-white">{formatTaka(agingBrackets.totalOpenAR, language)}</span>
              </div>
            </div>

            {/* Progress Bar */}
            <div className="w-full h-4 bg-slate-950 rounded-full overflow-hidden flex border border-slate-800">
              <div
                style={{ width: `${agingBrackets.current.pct}%` }}
                className="bg-emerald-500 h-full transition-all"
                title={`Current: ${agingBrackets.current.pct.toFixed(1)}%`}
              />
              <div
                style={{ width: `${agingBrackets.days1to30.pct}%` }}
                className="bg-teal-400 h-full transition-all"
                title={`1-30 Days: ${agingBrackets.days1to30.pct.toFixed(1)}%`}
              />
              <div
                style={{ width: `${agingBrackets.days31to60.pct}%` }}
                className="bg-amber-400 h-full transition-all"
                title={`31-60 Days: ${agingBrackets.days31to60.pct.toFixed(1)}%`}
              />
              <div
                style={{ width: `${agingBrackets.days60Plus.pct}%` }}
                className="bg-rose-500 h-full transition-all"
                title={`60+ Days: ${agingBrackets.days60Plus.pct.toFixed(1)}%`}
              />
            </div>

            {/* 4 Brackets Legend */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 font-tabular">
              <div className="p-3 rounded-xl bg-slate-950 border border-emerald-900/30">
                <div className="flex items-center gap-1.5 text-xs text-emerald-400 font-semibold mb-1">
                  <div className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                  <span>{isBangla ? 'চলতি (Current: 0 দিন)' : 'Current (On Time)'}</span>
                </div>
                <div className="text-lg font-bold text-white">{formatTaka(agingBrackets.current.total, language)}</div>
                <div className="text-[11px] text-slate-500 mt-0.5">{agingBrackets.current.list.length} {isBangla ? 'জন গ্রাহক' : 'debtors'}</div>
              </div>

              <div className="p-3 rounded-xl bg-slate-950 border border-teal-900/30">
                <div className="flex items-center gap-1.5 text-xs text-teal-400 font-semibold mb-1">
                  <div className="w-2.5 h-2.5 rounded-full bg-teal-400" />
                  <span>{isBangla ? '১-৩০ দিন পার (Mild)' : '1 - 30 Days Overdue'}</span>
                </div>
                <div className="text-lg font-bold text-white">{formatTaka(agingBrackets.days1to30.total, language)}</div>
                <div className="text-[11px] text-slate-500 mt-0.5">{agingBrackets.days1to30.list.length} {isBangla ? 'জন গ্রাহক' : 'debtors'}</div>
              </div>

              <div className="p-3 rounded-xl bg-slate-950 border border-amber-900/30">
                <div className="flex items-center gap-1.5 text-xs text-amber-400 font-semibold mb-1">
                  <div className="w-2.5 h-2.5 rounded-full bg-amber-400" />
                  <span>{isBangla ? '৩১-৬০ দিন পার (Moderate)' : '31 - 60 Days Overdue'}</span>
                </div>
                <div className="text-lg font-bold text-white">{formatTaka(agingBrackets.days31to60.total, language)}</div>
                <div className="text-[11px] text-slate-500 mt-0.5">{agingBrackets.days31to60.list.length} {isBangla ? 'জন গ্রাহক' : 'debtors'}</div>
              </div>

              <div className="p-3 rounded-xl bg-slate-950 border border-rose-900/30">
                <div className="flex items-center gap-1.5 text-xs text-rose-400 font-semibold mb-1">
                  <div className="w-2.5 h-2.5 rounded-full bg-rose-500" />
                  <span>{isBangla ? '৬০+ দিন পার (High Risk)' : '60+ Days Overdue'}</span>
                </div>
                <div className="text-lg font-bold text-rose-400">{formatTaka(agingBrackets.days60Plus.total, language)}</div>
                <div className="text-[11px] text-slate-500 mt-0.5">{agingBrackets.days60Plus.list.length} {isBangla ? 'জন গ্রাহক' : 'debtors'}</div>
              </div>
            </div>
          </div>

          {/* Aging Debtors Triage List */}
          <div className="p-5 rounded-2xl bg-[#0C1527] border border-[#1E3A5F]/45 space-y-4">
            <h4 className="font-bold text-white text-sm">
              {isBangla ? 'উচ্চ ঝুঁকিপূর্ণ মেয়াদোত্তীর্ণ তালিকা (Immediate Action Required)' : 'High Priority Overdue Accounts'}
            </h4>
            <div className="space-y-2">
              {[...agingBrackets.days60Plus.list, ...agingBrackets.days31to60.list].map((due) => {
                const rem = due.amountDue - (due.paidAmount || 0);
                return (
                  <div
                    key={due.id}
                    className="p-3 rounded-xl bg-slate-950/80 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-white">{due.customerName}</span>
                        <span className="text-slate-400 font-mono">({due.phone})</span>
                        <span className="px-2 py-0.2 rounded text-[10px] bg-rose-950/50 text-rose-300 font-bold border border-rose-800/40">
                          {due.daysOverdue} {isBangla ? 'দিন মেয়াদ পার' : 'days overdue'}
                        </span>
                      </div>
                      <p className="text-slate-400 mt-0.5 font-sans">{due.itemsDescription}</p>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-3 font-tabular">
                      <span className="text-sm font-bold text-rose-400">{formatTaka(rem, language)}</span>
                      <div className="flex items-center gap-1.5 font-sans">
                        <button
                          onClick={() => handleOpenCollectModal(due)}
                          className="px-2.5 py-1 text-slate-950 bg-teal-400 hover:bg-teal-300 font-semibold rounded"
                        >
                          {isBangla ? 'জমা নিন' : 'Collect'}
                        </button>
                        <button
                          onClick={() => onSelectCustomerForReminder(due)}
                          className="px-2.5 py-1 text-teal-300 bg-teal-950/50 hover:bg-teal-900/50 border border-teal-800/40 rounded flex items-center gap-1"
                        >
                          <PhoneCall className="w-3 h-3" />
                          <span>{isBangla ? 'তাগাদা' : 'Remind'}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* 7. Modal: Collect Partial/Full Payment */}
      {collectingDue && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-slate-900 border border-slate-800 shadow-2xl p-6 font-sans">
            <div className="flex items-center justify-between pb-4 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <Wallet className="w-5 h-5 text-teal-400" />
                <div>
                  <h3 className="font-bold text-white text-base">
                    {isBangla ? 'বাকির টাকা জমা নিন' : 'Collect Customer Payment'}
                  </h3>
                  <p className="text-xs text-slate-400">
                    {collectingDue.customerName} · বকেয়া: {formatTaka(collectingDue.amountDue - (collectingDue.paidAmount || 0), language)}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setCollectingDue(null)}
                className="text-slate-400 hover:text-white"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleConfirmCollect} className="mt-4 space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-200 mb-1">
                  {isBangla ? 'জমার পরিমাণ (টাকা) *' : 'Payment Amount (BDT) *'}
                </label>
                <input
                  type="number"
                  required
                  min="1"
                  step="any"
                  value={collectAmount}
                  onChange={(e) => setCollectAmount(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-white font-bold text-sm focus:outline-none focus:border-teal-400 font-tabular"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-200 mb-1">
                  {isBangla ? 'পেমেন্ট গ্রহণের মাধ্যম *' : 'Deposit Account / Payment Method *'}
                </label>
                <select
                  value={collectMethod}
                  onChange={(e) => setCollectMethod(e.target.value as PaymentMethod)}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white focus:outline-none focus:border-teal-400"
                >
                  <option value="cash">{isBangla ? 'নগদ ক্যাশ (Cash Drawer)' : 'Cash Drawer'}</option>
                  <option value="bkash_merchant">{isBangla ? 'বিকাশ মার্চেন্ট (bKash Merchant)' : 'bKash Merchant'}</option>
                  <option value="nagad">{isBangla ? 'নগদ (Nagad)' : 'Nagad'}</option>
                  <option value="bank">{isBangla ? 'ব্যাংক ট্রান্সফার (Bank Deposit)' : 'Bank Transfer'}</option>
                </select>
              </div>

              <div>
                <label className="block font-medium text-slate-300 mb-1">
                  {isBangla ? 'নোট / রসিদ মন্তব্য' : 'Notes / Remarks'}
                </label>
                <input
                  type="text"
                  placeholder={isBangla ? 'যেমন: নগদ পরিশোধ, কোনো অবশিষ্ট নেই' : 'e.g. Cash settlement'}
                  value={collectNotes}
                  onChange={(e) => setCollectNotes(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white focus:outline-none focus:border-teal-400"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setCollectingDue(null)}
                  className="px-4 py-2 text-slate-400 hover:text-white"
                >
                  {isBangla ? 'বাতিল' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-teal-400 hover:bg-teal-300 text-slate-950 font-bold rounded-lg transition-colors shadow-sm"
                >
                  {isBangla ? 'জমা নিশ্চিত করুন' : 'Confirm Collection'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 8. Modal: Printable Invoice / Receipt Preview */}
      <ModalInvoiceReceipt
        isOpen={printModalState.isOpen}
        mode={printModalState.mode}
        customerDue={printModalState.due}
        paymentRecord={printModalState.paymentRecord}
        profile={profile}
        language={language}
        onClose={() => setPrintModalState((prev) => ({ ...prev, isOpen: false }))}
      />
    </div>
  );
}
