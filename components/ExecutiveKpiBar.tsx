'use client';

import React from 'react';
import { FinancialHealthMetrics, BusinessProfile } from '@/lib/types';
import { Language, DICTIONARY, formatTaka } from '@/lib/i18n';
import {
  Wallet,
  Clock,
  TrendingUp,
  BookOpen,
  AlertTriangle,
  CreditCard,
} from 'lucide-react';

interface ExecutiveKpiBarProps {
  profile: BusinessProfile;
  metrics: FinancialHealthMetrics;
  language: Language;
}

export function ExecutiveKpiBar({ profile, metrics, language }: ExecutiveKpiBarProps) {
  const t = DICTIONARY[language];

  const runwayBadge =
    metrics.runwayRisk === 'HIGH' ? (
      <span className="text-[11px] font-semibold text-rose-400 flex items-center gap-1">
        <span>🔴</span> {language === 'bn' ? 'উচ্চ ঝুঁকি (<২ মাস)' : 'HIGH RISK (<2 mos)'}
      </span>
    ) : metrics.runwayRisk === 'MEDIUM' ? (
      <span className="text-[11px] font-semibold text-amber-400 flex items-center gap-1">
        <span>🟡</span> {language === 'bn' ? 'সতর্কতা (২-৪ মাস)' : 'MEDIUM RISK (2-4 mos)'}
      </span>
    ) : (
      <span className="text-[11px] font-semibold text-teal-400 flex items-center gap-1">
        <span>🟢</span> {language === 'bn' ? 'নিরাপদ ব্যাকআপ' : 'SAFE BUFFER'}
      </span>
    );

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5 font-tabular">
      {/* 1. Cash in Hand & MFS */}
      <div className="p-4 rounded-xl bg-[#0C1527] border border-[#1E3A5F]/45 hover:border-teal-500/30 transition-all shadow-sm">
        <div className="flex items-center justify-between text-xs text-slate-400 mb-1.5 font-sans">
          <span>{t.kpi.cashInHand}</span>
          <Wallet className="w-3.5 h-3.5 text-teal-400" />
        </div>
        <div className="text-2xl font-bold tracking-tight text-white">
          {formatTaka(metrics.currentCash, language)}
        </div>
        <div className="mt-2 text-[11px] text-slate-400 flex flex-wrap items-center gap-1.5 font-sans">
          <span className="text-teal-400 font-medium">
            {language === 'bn' ? 'নগদ' : 'Cash'}: {formatTaka(profile.cashInHand, language)}
          </span>
          <span>·</span>
          <span className="text-pink-400 font-medium">
            {language === 'bn' ? 'বিকাশ' : 'bKash'}: {formatTaka(profile.bkashBalance, language)}
          </span>
        </div>
      </div>

      {/* 2. Monthly Sales */}
      <div className="p-4 rounded-xl bg-[#0C1527] border border-[#1E3A5F]/45 hover:border-teal-500/30 transition-all shadow-sm">
        <div className="flex items-center justify-between text-xs text-slate-400 mb-1.5 font-sans">
          <span>{t.kpi.monthlySales}</span>
          <TrendingUp className="w-3.5 h-3.5 text-cyan-400" />
        </div>
        <div className="text-2xl font-bold tracking-tight text-white">
          {formatTaka(metrics.monthlyRevenue, language)}
        </div>
        <div className="mt-2 text-[11px] text-slate-400 font-sans">
          <span className="text-slate-300">
            {language === 'bn'
              ? `দৈনিক গড়: ${formatTaka(profile.dailySalesAverage, language)}`
              : `Daily Avg: ${formatTaka(profile.dailySalesAverage, language)}`}
          </span>
        </div>
      </div>

      {/* 3. Net Profit & Margin % */}
      <div className="p-4 rounded-xl bg-[#0C1527] border border-[#1E3A5F]/45 hover:border-teal-500/30 transition-all shadow-sm">
        <div className="flex items-center justify-between text-xs text-slate-400 mb-1.5 font-sans">
          <span>{t.kpi.netProfit}</span>
          <CreditCard className="w-3.5 h-3.5 text-teal-400" />
        </div>
        <div className="text-2xl font-bold tracking-tight text-teal-400">
          {formatTaka(metrics.netProfit, language)}
        </div>
        <div className="mt-2 text-[11px] text-slate-400 flex items-center gap-2 font-sans">
          <span>
            {language === 'bn' ? 'মার্জিন' : 'Margin'}:{' '}
            <strong className="text-white">{metrics.netMarginPercent}%</strong>
          </span>
          <span>·</span>
          <span>
            {language === 'bn' ? 'মোট লাভ' : 'Gross'}:{' '}
            <strong className="text-white">{metrics.grossMarginPercent}%</strong>
          </span>
        </div>
      </div>

      {/* 4. Bakir Khata / Customer Dues */}
      <div className="p-4 rounded-xl bg-[#0C1527] border border-[#1E3A5F]/45 hover:border-rose-500/30 transition-all shadow-sm">
        <div className="flex items-center justify-between text-xs text-slate-400 mb-1.5 font-sans">
          <span>{t.kpi.customerDues}</span>
          <BookOpen className="w-3.5 h-3.5 text-amber-400" />
        </div>
        <div className="text-2xl font-bold tracking-tight text-white">
          {formatTaka(metrics.totalCustomerDues, language)}
        </div>
        <div className="mt-2 text-[11px] text-rose-400 font-medium flex items-center gap-1 font-sans">
          <AlertTriangle className="w-3 h-3 shrink-0" />
          <span>
            {language === 'bn'
              ? `মেয়াদোত্তীর্ণ: ${formatTaka(metrics.overdueCustomerDues, language)}`
              : `Overdue: ${formatTaka(metrics.overdueCustomerDues, language)}`}
          </span>
        </div>
      </div>

      {/* 5. Cash Runway */}
      <div className="p-4 rounded-xl bg-[#0C1527] border border-[#1E3A5F]/45 hover:border-teal-500/30 transition-all shadow-sm">
        <div className="flex items-center justify-between text-xs text-slate-400 mb-1.5 font-sans">
          <span>{t.kpi.cashRunway}</span>
          <Clock className="w-3.5 h-3.5 text-slate-400" />
        </div>
        <div className="text-2xl font-bold tracking-tight text-white flex items-baseline gap-2">
          <span>
            {metrics.runwayMonths > 90
              ? language === 'bn'
                ? 'লাভজনক'
                : 'Profitable'
              : `${metrics.runwayMonths} ${language === 'bn' ? 'মাস' : 'mos'}`}
          </span>
        </div>
        <div className="mt-2 text-xs font-sans">{runwayBadge}</div>
      </div>
    </div>
  );
}
