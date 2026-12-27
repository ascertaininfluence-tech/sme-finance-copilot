'use client';

import React from 'react';
import {
  BusinessProfile,
  FinancialHealthMetrics,
  CustomerDue,
  SupplierPayable,
  Transaction,
} from '@/lib/types';
import { Language, DICTIONARY, formatTaka } from '@/lib/i18n';
import {
  Sparkles,
  ArrowRight,
  TrendingUp,
  AlertTriangle,
  Wallet,
  BookOpen,
  Building,
  CheckCircle2,
  PhoneCall,
  Clock,
} from 'lucide-react';

interface OverviewDashboardProps {
  profile: BusinessProfile;
  metrics: FinancialHealthMetrics;
  customerDues: CustomerDue[];
  supplierPayables: SupplierPayable[];
  transactions: Transaction[];
  language: Language;
  onOpenCopilotWithPrompt: (prompt: string, analysisType?: string) => void;
  onNavigateTab: (tab: string) => void;
  onSelectCustomerForReminder: (customer: CustomerDue) => void;
}

export function OverviewDashboard({
  profile,
  metrics,
  customerDues,
  supplierPayables,
  transactions,
  language,
  onOpenCopilotWithPrompt,
  onNavigateTab,
  onSelectCustomerForReminder,
}: OverviewDashboardProps) {
  const t = DICTIONARY[language];
  const isBangla = language === 'bn';

  const overdueDues = customerDues.filter((d) => d.status !== 'paid' && d.daysOverdue > 0);
  const pendingSuppliers = supplierPayables.filter((s) => s.status !== 'paid');

  return (
    <div className="space-y-6">
      {/* 1. Tagline & Proactive Executive Banner */}
      <div className="p-5 rounded-2xl bg-gradient-to-r from-slate-900 via-slate-900 to-slate-850 border border-slate-800">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-800/80">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-emerald-400">
              <Sparkles className="w-4 h-4" />
              <span>{isBangla ? 'এআই আর্থিক গোয়েন্দা ও সুরক্ষা ড্যাশবোর্ড' : 'AI FINANCIAL INTELLIGENCE DASHBOARD'}</span>
            </div>
            <h1 className="text-xl font-bold tracking-tight text-white mt-1">
              {t.tagline}
            </h1>
            <p className="text-sm text-slate-400 mt-0.5">
              {profile.nameBn || profile.name} · {profile.industryBn || profile.industry} · {profile.location}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              onClick={() =>
                onOpenCopilotWithPrompt(
                  isBangla
                    ? 'আমাদের বর্তমান ক্যাশ ফ্লো, বাকির খাতা এবং লাভ-ক্ষতির ওপর একটি পূর্ণাঙ্গ অডিট ব্রিফিং দিন।'
                    : 'Provide a comprehensive Financial Health Audit and cash flow briefing.',
                  'full_audit'
                )
              }
              className="px-3.5 py-2 text-xs font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 rounded-lg transition-colors whitespace-nowrap shadow-sm"
            >
              {isBangla ? 'পূর্ণাঙ্গ এআই অডিট রিপোর্ট' : 'Full AI Audit Report'}
            </button>
            <button
              onClick={() => onNavigateTab('dues')}
              className="px-3.5 py-2 text-xs font-semibold text-slate-200 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg transition-colors whitespace-nowrap"
            >
              {isBangla ? 'বাকির খাতা দেখুন' : 'View Bakir Khata'}
            </button>
          </div>
        </div>

        {/* 2. Liquid Drawer Breakdown (নগদ, বিকাশ, নগদ MFS, ব্যাংক) */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4 font-tabular">
          <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800">
            <div className="text-xs text-slate-400 mb-1 flex items-center justify-between">
              <span>{isBangla ? 'হাতে নগদ ড্রয়ার' : 'Cash in Hand'}</span>
              <Wallet className="w-3 h-3 text-emerald-400" />
            </div>
            <div className="text-lg font-bold text-white">
              {formatTaka(profile.cashInHand, language)}
            </div>
          </div>

          <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800">
            <div className="text-xs text-slate-400 mb-1 flex items-center justify-between">
              <span>{isBangla ? 'বিকাশ ব্যালেন্স' : 'bKash Balance'}</span>
              <span className="text-[10px] text-pink-400 font-bold">bKash</span>
            </div>
            <div className="text-lg font-bold text-pink-300">
              {formatTaka(profile.bkashBalance, language)}
            </div>
          </div>

          <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800">
            <div className="text-xs text-slate-400 mb-1 flex items-center justify-between">
              <span>{isBangla ? 'নগদ (MFS)' : 'Nagad Balance'}</span>
              <span className="text-[10px] text-orange-400 font-bold">Nagad</span>
            </div>
            <div className="text-lg font-bold text-orange-300">
              {formatTaka(profile.nagadBalance, language)}
            </div>
          </div>

          <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800">
            <div className="text-xs text-slate-400 mb-1 flex items-center justify-between">
              <span>{isBangla ? 'ব্যাংক একাউন্ট' : 'Bank Balance'}</span>
              <Building className="w-3 h-3 text-cyan-400" />
            </div>
            <div className="text-lg font-bold text-cyan-300">
              {formatTaka(profile.bankBalance, language)}
            </div>
          </div>
        </div>

        {/* 3 Executive Actionable Risk Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 mt-4">
          {/* Card 1: Bakir Khata Trapped Cash */}
          <div className="p-3.5 rounded-xl bg-slate-950/80 border border-slate-800 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between text-xs mb-1.5 font-tabular">
                <span className="font-semibold text-rose-400 flex items-center gap-1">
                  <span>🔴</span> {isBangla ? 'উচ্চ ঝুঁকি · বাকির খাতায় টাকা আটকে' : 'HIGH RISK · BAKIR KHATA TRAP'}
                </span>
                <span className="text-slate-500">{metrics.dso}d DSO</span>
              </div>
              <h3 className="text-sm font-semibold text-white">
                {formatTaka(metrics.overdueCustomerDues, language)} {isBangla ? 'মেয়াদোত্তীর্ণ বাকি আটকে আছে' : 'Trapped in Overdue Credit'}
              </h3>
              <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                {isBangla
                  ? `${overdueDues.length} জন গ্রাহকের বকেয়া পরিশোধের তারিখ পার হয়েছে। টাকা তুলতে এখনই ফোনে ও হোয়াটসঅ্যাপে তাগাদা পাঠানো জরুরি।`
                  : `${overdueDues.length} customers have breached payment promises. Immediate collections required.`}
              </p>
            </div>
            <div className="mt-3 pt-2.5 border-t border-slate-800 flex items-center justify-between">
              <span className="text-xs text-emerald-400 font-medium">
                {isBangla ? 'টার্গেট: এই সপ্তাহে ৫০% আদায়' : 'Target: Recover 50%'}
              </span>
              <button
                onClick={() => onNavigateTab('dues')}
                className="text-xs text-slate-300 hover:text-white flex items-center gap-1 font-medium"
              >
                {isBangla ? 'বাকিদার তালিকা' : 'View Debtors'} <ArrowRight className="w-3 h-3" />
              </button>
            </div>
          </div>

          {/* Card 2: Supplier Payables & Rent */}
          <div className="p-3.5 rounded-xl bg-slate-950/80 border border-slate-800 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between text-xs mb-1.5 font-tabular">
                <span className="font-semibold text-amber-400 flex items-center gap-1">
                  <span>🟡</span> {isBangla ? 'সতর্কতা · মহাজন ও দোকান ভাড়া' : 'MEDIUM RISK · SUPPLIER DEBT'}
                </span>
                <span className="text-slate-500">{pendingSuppliers.length} Bills</span>
              </div>
              <h3 className="text-sm font-semibold text-white">
                {formatTaka(metrics.totalSupplierPayables, language)} {isBangla ? 'প্রদেয় পাওনা বকেয়া' : 'Pending Supplier Debts'}
              </h3>
              <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                {isBangla
                  ? 'পাইকারি মহাজন ও দোকান মালিকের ভাড়ার বিল আগামী সপ্তাহে প্রদেয়। নগদ ড্রয়ারের টাকা প্রস্তুত রাখুন।'
                  : 'Wholesale stock debts and shop rent due within 10 days. Protect cash balance.'}
              </p>
            </div>
            <div className="mt-3 pt-2.5 border-t border-slate-800 flex items-center justify-between">
              <span className="text-xs text-amber-300 font-medium">
                {isBangla ? 'পরামর্শ: ৭ দিনের চেক ব্যবহার' : 'Tip: Request Net 15'}
              </span>
              <button
                onClick={() => onNavigateTab('cashflow')}
                className="text-xs text-slate-300 hover:text-white flex items-center gap-1 font-medium"
              >
                {isBangla ? 'হিসাব খাতা' : 'Ledger'} <ArrowRight className="w-3 h-3" />
              </button>
            </div>
          </div>

          {/* Card 3: Working Capital & Loan Readiness */}
          <div className="p-3.5 rounded-xl bg-slate-950/80 border border-slate-800 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between text-xs mb-1.5 font-tabular">
                <span className="font-semibold text-emerald-400 flex items-center gap-1">
                  <span>🟢</span> {isBangla ? 'নিরাপদ · ক্যাশ ব্যাকআপ ও মুনাফা' : 'SAFE · CASH BUFFER'}
                </span>
                <span className="text-slate-500 font-tabular">{metrics.runwayMonths} {isBangla ? 'মাস' : 'mos'}</span>
              </div>
              <h3 className="text-sm font-semibold text-white">
                {isBangla ? `মাসিক নিট লাভ: ${formatTaka(metrics.netProfit, language)}` : `Net Profit: ${formatTaka(metrics.netProfit, language)}`}
              </h3>
              <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                {isBangla
                  ? `আপনার ব্যবসার চলতি মাসের নিট মার্জিন ${metrics.netMarginPercent}%। এসএমই ব্যাংক ঋণ নেওয়ার মতো পর্যাপ্ত ক্যাশ সারপ্লাস রয়েছে।`
                  : `Operating with a healthy ${metrics.netMarginPercent}% net margin. Strong cash flow to service an SME loan EMI.`}
              </p>
            </div>
            <div className="mt-3 pt-2.5 border-t border-slate-800 flex items-center justify-between">
              <span className="text-xs text-slate-400 font-medium">
                {isBangla ? 'লোন হিসাব করুন' : 'Test Loan'}
              </span>
              <button
                onClick={() => onNavigateTab('loan')}
                className="text-xs text-slate-300 hover:text-white flex items-center gap-1 font-medium"
              >
                {isBangla ? 'ক্যালকুলেটর' : 'Calculator'} <ArrowRight className="w-3 h-3" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Priority Bakir Khata Collection Queue & Supplier Debts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Immediate Bakir Khata Reminders */}
        <div className="lg:col-span-7 rounded-xl bg-slate-900/60 border border-slate-800 p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold text-white">
                {isBangla ? 'জরুরি বাকি আদায়ের তালিকা (বাকির খাতা)' : 'Priority Due Collection Queue'}
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                {isBangla
                  ? 'যাদের কাছে টাকা আটকে আছে—এক ক্লিকে ভদ্রভাবে তাগাদা বার্তা পাঠান'
                  : 'Customers with pending balances—send 1-click WhatsApp/SMS reminders'}
              </p>
            </div>
            <button
              onClick={() => onNavigateTab('dues')}
              className="text-xs text-emerald-400 hover:text-emerald-300 font-medium flex items-center gap-1"
            >
              {isBangla ? 'সম্পূর্ণ খাতা' : 'All Dues'} <ArrowRight className="w-3 h-3" />
            </button>
          </div>

          <div className="space-y-3 font-tabular">
            {customerDues.filter((d) => d.status !== 'paid').slice(0, 4).map((due) => {
              const remaining = due.amountDue - (due.paidAmount || 0);
              return (
                <div
                  key={due.id}
                  className="p-3.5 rounded-lg bg-slate-950/70 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-white">
                        {due.customerName}
                      </span>
                      {due.daysOverdue > 0 ? (
                        <span className="text-[11px] font-semibold text-rose-400 bg-rose-950/50 border border-rose-800/40 px-2 py-0.5 rounded">
                          {due.daysOverdue} {isBangla ? 'দিন পার' : 'days overdue'}
                        </span>
                      ) : (
                        <span className="text-[11px] font-medium text-emerald-400 bg-emerald-950/40 px-2 py-0.5 rounded">
                          {isBangla ? 'মেয়াদ চলমান' : 'On Schedule'}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-400 mt-1">
                      মোবাইল: {due.phone} · {due.itemsDescription}
                    </p>
                    {due.notes && (
                      <p className="text-[11px] text-slate-500 italic mt-0.5">
                        &quot;{due.notes}&quot;
                      </p>
                    )}
                  </div>

                  <div className="flex sm:flex-col items-center sm:items-end justify-between gap-1.5 shrink-0">
                    <span className="text-base font-bold text-white text-emerald-400">
                      {formatTaka(remaining, language)}
                    </span>
                    <button
                      onClick={() => onSelectCustomerForReminder(due)}
                      className="px-2.5 py-1 text-xs font-semibold text-emerald-300 bg-emerald-950/50 hover:bg-emerald-900/50 border border-emerald-800/50 rounded transition-colors flex items-center gap-1"
                    >
                      <PhoneCall className="w-3 h-3" />
                      <span>{isBangla ? 'তাগাদা ড্রাফট' : 'Send Reminder'}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: Supplier Payables & Rent */}
        <div className="lg:col-span-5 rounded-xl bg-slate-900/60 border border-slate-800 p-5 font-tabular">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold text-white">
                {isBangla ? 'মহাজন ও সাপ্লায়ারের পাওনা' : 'Upcoming Supplier Debts'}
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                {isBangla ? 'মালের বকেয়া বিল ও দোকান ভাড়া' : 'Wholesale invoices and rent'}
              </p>
            </div>
            <span className="text-xs text-slate-400">
              {formatTaka(metrics.totalSupplierPayables, language)}
            </span>
          </div>

          <div className="space-y-3">
            {supplierPayables.map((sup) => (
              <div
                key={sup.id}
                className="p-3 rounded-lg bg-slate-950/70 border border-slate-800 flex items-center justify-between gap-3"
              >
                <div>
                  <div className="text-sm font-medium text-white">
                    {sup.supplierName}
                  </div>
                  <div className="text-xs text-slate-400 mt-0.5 flex items-center gap-2">
                    <span>{isBangla ? 'মেয়াদ' : 'Due'}: {sup.dueDate}</span>
                    <span>·</span>
                    <span className="text-slate-500">{sup.terms}</span>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <div className="text-sm font-bold text-slate-200">
                    {formatTaka(sup.amount, language)}
                  </div>
                  <span className="text-[11px] text-amber-400 font-medium">
                    {isBangla ? 'প্রদেয়' : 'Pending'}
                  </span>
                </div>
              </div>
            ))}
          </div>

          {/* Simple Bangla SME CFO Tip */}
          <div className="mt-4 p-3 rounded-lg bg-emerald-950/20 border border-emerald-900/30 text-xs text-slate-300 leading-relaxed font-sans">
            <strong className="text-emerald-400 block mb-0.5">
              {isBangla ? '💡 সিএফও পরামর্শ:' : '💡 CFO Working Capital Tip:'}
            </strong>
            {isBangla
              ? 'মহাজনের টাকা দেওয়ার আগে অবশ্যই বাকির খাতা থেকে দ্রুত টাকা তুলুন। কোনো অবস্থাতেই দোকানের জরুরি নগদ তহবিল সম্পূর্ণ খালি করবেন না।'
              : 'Recover customer dues before releasing payments to wholesale suppliers to prevent liquidity traps.'}
          </div>
        </div>
      </div>

      {/* 3. Recent Transactions Ledger */}
      <div className="rounded-xl bg-slate-900/60 border border-slate-800 p-5">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-base font-semibold text-white">
              {isBangla ? 'সাম্প্রতিক বিক্রি ও খরচের হিসাব' : 'Recent Transactions Ledger'}
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              {isBangla ? 'নগদ, বিকাশ ও ব্যাংকে জমা-খরচের রেকর্ড' : 'Daily cash, bKash, and bank entries'}
            </p>
          </div>
          <button
            onClick={() => onNavigateTab('cashflow')}
            className="text-xs text-slate-300 hover:text-white font-medium flex items-center gap-1"
          >
            {isBangla ? 'সম্পূর্ণ লেজার' : 'Full Ledger'} <ArrowRight className="w-3 h-3" />
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-300 font-tabular">
            <thead className="bg-slate-950/80 text-slate-400 border-b border-slate-800 uppercase text-[11px] tracking-wider font-semibold">
              <tr>
                <th className="py-2.5 px-3">{isBangla ? 'তারিখ' : 'Date'}</th>
                <th className="py-2.5 px-3">{isBangla ? 'বিবরণ' : 'Description'}</th>
                <th className="py-2.5 px-3">{isBangla ? 'ক্যাটাগরি' : 'Category'}</th>
                <th className="py-2.5 px-3">{isBangla ? 'মাধ্যম' : 'Method'}</th>
                <th className="py-2.5 px-3 text-right">{isBangla ? 'টাকা' : 'Amount'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {transactions.slice(0, 5).map((tx) => (
                <tr key={tx.id} className="hover:bg-slate-800/40 transition-colors">
                  <td className="py-2.5 px-3 font-mono text-slate-400">{tx.date}</td>
                  <td className="py-2.5 px-3 font-medium text-white">{tx.description}</td>
                  <td className="py-2.5 px-3 text-slate-400">{tx.category}</td>
                  <td className="py-2.5 px-3">
                    <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 text-[11px]">
                      {t.paymentMethods[tx.paymentMethod as keyof typeof t.paymentMethods] || tx.paymentMethod}
                    </span>
                  </td>
                  <td
                    className={`py-2.5 px-3 text-right font-bold text-sm ${
                      tx.type === 'inflow' ? 'text-emerald-400' : 'text-slate-200'
                    }`}
                  >
                    {tx.type === 'inflow' ? '+' : '-'}{formatTaka(tx.amount, language)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
