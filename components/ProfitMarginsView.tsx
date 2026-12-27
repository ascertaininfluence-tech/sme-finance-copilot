'use client';

import React from 'react';
import { FinancialHealthMetrics, BusinessProfile, Transaction } from '@/lib/types';
import { Language, DICTIONARY, formatTaka } from '@/lib/i18n';
import { calculateOperatingExpenses, calculateCOGS } from '@/lib/finance-engine';
import {
  TrendingUp,
  PieChart,
  DollarSign,
  AlertTriangle,
  Sparkles,
  ArrowDownRight,
  ShieldCheck,
} from 'lucide-react';

interface ProfitMarginsViewProps {
  profile: BusinessProfile;
  metrics: FinancialHealthMetrics;
  transactions: Transaction[];
  language: Language;
  onOpenCopilotWithPrompt: (prompt: string, analysisType?: string) => void;
}

export function ProfitMarginsView({
  profile,
  metrics,
  transactions,
  language,
  onOpenCopilotWithPrompt,
}: ProfitMarginsViewProps) {
  const t = DICTIONARY[language];
  const isBangla = language === 'bn';

  // Group transaction expenses using centralized calculation engine
  const { breakdown: expenseByCategory } = calculateOperatingExpenses(transactions);
  const explicitCogs = calculateCOGS(transactions, metrics.monthlyRevenue);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="p-5 rounded-xl bg-slate-900/60 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <PieChart className="w-5 h-5 text-emerald-400" />
            <h2 className="text-lg font-bold text-white tracking-tight">
              {isBangla ? 'লাভ-ক্ষতি ও খরচের কাঠামো (P&L Audit)' : 'Profit & Loss (P&L) and Margins'}
            </h2>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            {isBangla
              ? 'মালের ক্রয়মূল্য, দোকান ভাড়া, বেতন ও বিকাশ চার্জ বাদে আসল নিট মুনাফা কত তা বুঝুন।'
              : 'Understand true net margins after COGS, shop rent, staff wages, and MFS fees.'}
          </p>
        </div>

        <button
          onClick={() =>
            onOpenCopilotWithPrompt(
              isBangla
                ? 'আমাদের ব্যবসার লাভ-ক্ষতি ও মার্জিন বিশ্লেষণ করুন। কীভাবে মালের ক্রয়মূল্য ও পরিচালন খরচ কমিয়ে নিট লাভ বৃদ্ধি করা যায়?'
                : 'Analyze our business profit margins and suggest strategies to cut COGS and OpEx to increase net margin.',
              'full_audit'
            )
          }
          className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 rounded-lg transition-colors whitespace-nowrap self-start sm:self-center"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>{isBangla ? 'মুনাফা বৃদ্ধির এআই পরামর্শ' : 'AI Margin Blueprint'}</span>
        </button>
      </div>

      {/* P&L Waterfall Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-3.5 font-tabular">
        {/* 1. Gross Revenue */}
        <div className="p-4 rounded-xl bg-slate-900/70 border border-slate-800">
          <div className="text-xs text-slate-400 mb-1 font-sans">
            ১. {isBangla ? 'মোট বিক্রি (Revenue)' : 'Gross Sales'}
          </div>
          <div className="text-2xl font-bold text-white">
            {formatTaka(metrics.monthlyRevenue, language)}
          </div>
          <div className="text-xs text-slate-500 mt-1 font-sans">
            {isBangla ? 'মাসিক মোট বিক্রয়মূল্য' : '100% Topline Revenue'}
          </div>
        </div>

        {/* 2. COGS (মালের ক্রয়মূল্য) */}
        <div className="p-4 rounded-xl bg-slate-900/70 border border-slate-800">
          <div className="text-xs text-slate-400 mb-1 font-sans">
            ২. {isBangla ? 'মালের ক্রয়মূল্য (COGS)' : 'Cost of Goods Sold'}
          </div>
          <div className="text-2xl font-bold text-rose-400">
            -{formatTaka(metrics.monthlyRevenue - metrics.grossProfit, language)}
          </div>
          <div className="text-xs text-rose-400/80 mt-1 font-sans">
            {100 - metrics.grossMarginPercent}% {isBangla ? 'বিক্রির অংশ মালামালে ব্যয়' : 'of revenue in stock'}
          </div>
        </div>

        {/* 3. Gross Profit (মোট লাভ) */}
        <div className="p-4 rounded-xl bg-slate-900/70 border border-slate-800">
          <div className="text-xs text-slate-400 mb-1 font-sans">
            ৩. {isBangla ? 'মোট লাভ (Gross Profit)' : 'Gross Profit'}
          </div>
          <div className="text-2xl font-bold text-cyan-400">
            {formatTaka(metrics.grossProfit, language)}
          </div>
          <div className="text-xs text-cyan-400/80 mt-1 font-sans">
            {isBangla ? 'মোট মার্জিন:' : 'Gross Margin:'} <strong>{metrics.grossMarginPercent}%</strong>
          </div>
        </div>

        {/* 4. Net Profit (নিট লাভ) */}
        <div className="p-4 rounded-xl bg-slate-900/70 border border-slate-800">
          <div className="text-xs text-slate-400 mb-1 font-sans">
            ৪. {isBangla ? 'নিট লাভ (Net Profit)' : 'Net Profit'}
          </div>
          <div className="text-2xl font-bold text-emerald-400">
            {formatTaka(metrics.netProfit, language)}
          </div>
          <div className="text-xs text-emerald-400/80 mt-1 font-sans">
            {isBangla ? 'নিট মার্জিন:' : 'Net Margin:'} <strong>{metrics.netMarginPercent}%</strong>
          </div>
        </div>
      </div>

      {/* Expense Breakdown & Practical Savings Tips */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Operating Expense Category Breakdown */}
        <div className="lg:col-span-7 rounded-xl bg-slate-900/60 border border-slate-800 p-5 space-y-4 font-tabular">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-white font-sans">
              {isBangla ? 'পরিচালন খরচের বিবরণ (OpEx Breakdown)' : 'Operating Expenses Allocation'}
            </h3>
            <span className="text-xs text-slate-400">
              {isBangla ? 'মাসিক মোট খরচ:' : 'Total Burn:'} {formatTaka(metrics.monthlyBurn, language)}
            </span>
          </div>

          <div className="space-y-3 font-sans">
            <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 flex items-center justify-between">
              <div>
                <div className="text-xs font-semibold text-white">
                  {isBangla ? 'কর্মচারীর বেতন ও খোরাকি' : 'Staff Wages & Food'}
                </div>
                <div className="text-[11px] text-slate-500">
                  {isBangla ? 'দোকানের সেলসম্যান ও হেল্পার' : 'Salaries and food allowances'}
                </div>
              </div>
              <div className="text-right font-tabular">
                <div className="text-sm font-bold text-slate-200">
                  {formatTaka(metrics.monthlyBurn * 0.18, language)}
                </div>
                <div className="text-[11px] text-slate-400">~18% {isBangla ? 'খরচ' : 'of OpEx'}</div>
              </div>
            </div>

            <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 flex items-center justify-between">
              <div>
                <div className="text-xs font-semibold text-white">
                  {isBangla ? 'দোকান ভাড়া ও বিদ্যুৎ বিল' : 'Shop Rent & Utilities'}
                </div>
                <div className="text-[11px] text-slate-500">
                  {isBangla ? 'বাণিজ্যিক ভাড়া ও ডেসকো/ডিপিডিসি বিল' : 'Commercial lease and electricity'}
                </div>
              </div>
              <div className="text-right font-tabular">
                <div className="text-sm font-bold text-slate-200">
                  {formatTaka(metrics.monthlyBurn * 0.12, language)}
                </div>
                <div className="text-[11px] text-slate-400">~12% {isBangla ? 'খরচ' : 'of OpEx'}</div>
              </div>
            </div>

            <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 flex items-center justify-between">
              <div>
                <div className="text-xs font-semibold text-white">
                  {isBangla ? 'বিকাশ ও নগদ ক্যাশআউট চার্জ' : 'MFS Cashout Fees'}
                </div>
                <div className="text-[11px] text-slate-500">
                  {isBangla ? 'এজেন্ট ক্যাশআউট ফি (১.৮৫%)' : 'Personal MFS cashout fees'}
                </div>
              </div>
              <div className="text-right font-tabular">
                <div className="text-sm font-bold text-amber-400">
                  {formatTaka(metrics.monthlyRevenue * 0.015, language)}
                </div>
                <div className="text-[11px] text-amber-400/80">
                  {isBangla ? 'অপচয় রোধযোগ্য' : 'Avoidable leakage'}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Bangladesh SME Profit Hacks & Insights */}
        <div className="lg:col-span-5 rounded-xl bg-slate-900/60 border border-slate-800 p-5 space-y-4">
          <h3 className="text-sm font-semibold text-white">
            {isBangla ? '💡 মুনাফা বাড়ানোর ৩টি বাস্তব টিপস' : '💡 3 SME Margin Optimization Tips'}
          </h3>

          <div className="space-y-3 text-xs text-slate-300 leading-relaxed">
            <div className="p-3 rounded-lg bg-slate-950 border border-slate-800">
              <strong className="text-emerald-400 block mb-1">
                ১. বিকাশ/নগদ ক্যাশআউট ফি সাশ্রয়:
              </strong>
              {isBangla
                ? 'কাস্টমারের বিকাশ থেকে সরাসরি এজেন্ট দিয়ে ক্যাশআউট না করে বিকাশ মার্চেন্ট একাউন্ট ব্যবহার করুন অথবা সাপ্লায়ারের পেমেন্ট সরাসরি বিকাশ টু বিকাশ ট্রানজেকশনে পরিশোধ করুন। এতে মাসে ৳৩,০০০ - ৳৬,০০০ টাকা সরাসরি সাশ্রয় হবে।'
                : 'Pay wholesalers directly from your MFS wallet rather than cashing out through agents to eliminate the 1.85% cashout fee.'}
            </div>

            <div className="p-3 rounded-lg bg-slate-950 border border-slate-800">
              <strong className="text-cyan-400 block mb-1">
                ২. স্লো-মুভিং স্টক বিক্রি:
              </strong>
              {isBangla
                ? 'যেসব মালামাল দোকানে ৩০ দিনের বেশি অবিক্রীত পড়ে আছে, সেগুলোতে নগদ টাকা আটকে থাকে। সামান্য ছাড়ে সেগুলো দ্রুত বিক্রি করে তাজা ক্যাশ হাতে আনুন।'
                : 'Liquidate slow-moving inventory older than 30 days to free up working capital for fast-selling staples.'}
            </div>

            <div className="p-3 rounded-lg bg-slate-950 border border-slate-800">
              <strong className="text-amber-400 block mb-1">
                ৩. পাইকারি ক্রয়ে নগদের ছাড়:
              </strong>
              {isBangla
                ? 'মৌলভীবাজার বা ইসলামপুর থেকে বাকিতে মাল না নিয়ে নগদ টাকায় কিনলে মহাজনরা ২% থেকে ৫% পর্যন্ত ক্যাশ ডিসকাউন্ট দেয়। বাকির খাতা থেকে দ্রুত টাকা তুলে নগদ মালামাল কিনুন।'
                : 'Negotiate 2-5% cash discounts from wholesale markets by paying upfront with recovered customer dues.'}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
