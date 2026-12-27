'use client';

import React, { useState, useMemo } from 'react';
import {
  BusinessProfile,
  FinancialHealthMetrics,
  CustomerDue,
  SupplierPayable,
  Transaction,
  ForecastHorizon,
  ForecastScenario,
  ForecastAssumptions,
  ForecastDayItem,
  CashflowForecastResult,
} from '@/lib/types';
import { Language, DICTIONARY, formatTaka, formatDateBD } from '@/lib/i18n';
import { buildStructuredCsv } from '@/lib/csv-engine';
import { calculateCashflowForecast, analyzeDataCoverage } from '@/lib/finance-engine';
import {
  TrendingUp,
  TrendingDown,
  Calendar,
  AlertTriangle,
  Sparkles,
  Download,
  ShieldCheck,
  Zap,
  ArrowUpRight,
  ArrowDownRight,
  Info,
  Sliders,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  RotateCcw,
  Clock,
  Layers,
  ChevronRight,
  ChevronDown,
  DollarSign,
  PieChart,
  Eye,
  FileQuestion,
  Filter,
} from 'lucide-react';

interface CashflowForecastViewProps {
  profile: BusinessProfile;
  metrics: FinancialHealthMetrics;
  customerDues: CustomerDue[];
  supplierPayables: SupplierPayable[];
  transactions: Transaction[];
  language: Language;
  onOpenCopilotWithPrompt: (prompt: string, analysisType?: string) => void;
}

export function CashflowForecastView({
  profile,
  metrics,
  customerDues,
  supplierPayables,
  transactions,
  language,
  onOpenCopilotWithPrompt,
}: CashflowForecastViewProps) {
  const t = DICTIONARY[language];
  const isBangla = language === 'bn';

  // 1. Interactive Control States
  const [horizon, setHorizon] = useState<ForecastHorizon>('30d');
  const [scenario, setScenario] = useState<ForecastScenario>('base');
  const [showAssumptionEditor, setShowAssumptionEditor] = useState<boolean>(false);
  const [hoveredDay, setHoveredDay] = useState<ForecastDayItem | null>(null);
  const [selectedDayModal, setSelectedDayModal] = useState<ForecastDayItem | null>(null);

  // Sub-tab view: 'chart' | 'daily_ledger' | 'assumptions_coverage'
  const [activeSubTab, setActiveSubTab] = useState<'chart' | 'ledger' | 'coverage'>('chart');

  // Custom editable assumption overrides (initialized from engine defaults)
  const [customAssumptions, setCustomAssumptions] = useState<Partial<ForecastAssumptions>>({});

  // Reset assumptions to defaults
  const handleResetAssumptions = () => {
    setCustomAssumptions({});
  };

  // 2. Deterministic Calculation via Central Financial Engine
  const forecast: CashflowForecastResult = useMemo(() => {
    return calculateCashflowForecast(profile, transactions, customerDues, supplierPayables, {
      horizon,
      scenario,
      customAssumptions,
    });
  }, [profile, transactions, customerDues, supplierPayables, horizon, scenario, customAssumptions]);

  const {
    openingCash,
    totalProjectedInflow,
    totalProjectedOutflow,
    netProjectedCashflow,
    closingCash,
    minimumProjectedBalance,
    minimumBalanceDate,
    shortfallDates,
    hasCashShortfall,
    assumptions,
    dataCoverage,
    dailyPoints,
    daysCount,
  } = forecast;

  // Max cash across daily points for interactive chart scale
  const maxCashInForecast = useMemo(() => {
    const highestClosing = Math.max(...dailyPoints.map((p) => p.closingCash), openingCash);
    return Math.max(highestClosing, assumptions.safetyBufferMinimum, 1000);
  }, [dailyPoints, openingCash, assumptions.safetyBufferMinimum]);

  const minCashInForecast = useMemo(() => {
    return Math.min(...dailyPoints.map((p) => p.closingCash), 0);
  }, [dailyPoints]);

  // CSV Export (cell-structured with UTF-8 BOM & formula sanitization)
  const exportForecastCSV = () => {
    const headers = [
      'Business Name',
      'Horizon',
      'Scenario',
      'Date',
      'Day',
      'Opening Cash (BDT)',
      'Organic Sales Inflow (BDT)',
      'Customer Collection Inflow (BDT)',
      'Total Projected Inflow (BDT)',
      'Supplier Bills Outflow (BDT)',
      'Recurring OpEx Outflow (BDT)',
      'Loan EMI Outflow (BDT)',
      'Total Projected Outflow (BDT)',
      'Net Flow (BDT)',
      'Closing Cash (BDT)',
      'Is Shortfall',
      'Is Below Safety Buffer',
    ];
    const rows = dailyPoints.map((p) => [
      isBangla ? profile.nameBn : profile.name,
      horizon,
      scenario,
      p.date,
      p.dayLabel,
      p.openingCash,
      p.inflowBreakdown.organicSales,
      p.inflowBreakdown.customerCollection,
      p.projectedInflow,
      p.outflowBreakdown.supplierBills,
      p.outflowBreakdown.recurringOpEx,
      p.outflowBreakdown.loanInstallment,
      p.projectedOutflow,
      p.netFlow,
      p.closingCash,
      p.isShortfall,
      p.isBelowSafetyBuffer,
    ]);
    const csvContent = buildStructuredCsv(headers, rows);
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `SME-Cashflow-${horizon}-${scenario}-${profile.id}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* 1. Top Header Banner with Controls */}
      <div className="p-5 rounded-2xl bg-[#0C1527] border border-[#1E3A5F]/45 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-teal-400" />
            <h2 className="text-lg font-bold text-white tracking-tight">
              {isBangla ? 'ক্যাশ ফ্লো পূর্বাভাস (Cash-Flow Forecast: ৭, ৩০ ও ৯০ দিন)' : 'Cash-Flow Forecast (7, 30 & 90 Days)'}
            </h2>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-teal-500/10 text-teal-300 border border-teal-500/30">
              {daysCount} {isBangla ? 'দিনের মডেল' : 'Days Model'}
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-1 max-w-2xl">
            {isBangla
              ? 'বাস্তব লেজার লেনদেন, বাকির খাতা কালেকশন, মহাজনের বিল, নিয়মিত পরিচালন ব্যয় এবং ঋণের কিস্তির ওপর ভিত্তি করে ভবিষ্যৎ নগদ গতিপথ।'
              : 'Deterministic liquidity projections combining cleared transactions, customer collections, supplier payables, recurring OPEX, and loan installments.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {/* Horizon Selector: 7, 30, 90 Days */}
          <div className="flex items-center p-1 bg-[#060B18] rounded-xl border border-[#15233E] text-xs font-semibold">
            <button
              onClick={() => setHorizon('7d')}
              className={`px-3 py-1.5 rounded-lg transition-colors ${
                horizon === '7d'
                  ? 'bg-teal-500/20 text-teal-300 border border-teal-500/40 shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {isBangla ? '৭ দিন' : '7 Days'}
            </button>
            <button
              onClick={() => setHorizon('30d')}
              className={`px-3 py-1.5 rounded-lg transition-colors ${
                horizon === '30d'
                  ? 'bg-teal-500/20 text-teal-300 border border-teal-500/40 shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {isBangla ? '৩০ দিন (মাসিক)' : '30 Days'}
            </button>
            <button
              onClick={() => setHorizon('90d')}
              className={`px-3 py-1.5 rounded-lg transition-colors ${
                horizon === '90d'
                  ? 'bg-teal-500/20 text-teal-300 border border-teal-500/40 shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {isBangla ? '৯০ দিন (ত্রৈমাসিক)' : '90 Days'}
            </button>
          </div>

          {/* Scenario Selector: Base, Best, Downside */}
          <div className="flex items-center p-1 bg-[#060B18] rounded-xl border border-[#15233E] text-xs font-semibold">
            <button
              onClick={() => setScenario('base')}
              className={`px-2.5 py-1.5 rounded-lg transition-colors ${
                scenario === 'base'
                  ? 'bg-blue-500/20 text-blue-300 border border-blue-500/40'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {isBangla ? 'বেস কেস' : 'Base Case'}
            </button>
            <button
              onClick={() => setScenario('best')}
              className={`px-2.5 py-1.5 rounded-lg transition-colors ${
                scenario === 'best'
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {isBangla ? 'সর্বোচ্চ (Best)' : 'Best Case'}
            </button>
            <button
              onClick={() => setScenario('downside')}
              className={`px-2.5 py-1.5 rounded-lg transition-colors ${
                scenario === 'downside'
                  ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {isBangla ? 'ঝুঁকিপূর্ণ (Downside)' : 'Downside'}
            </button>
          </div>

          <button
            onClick={() => setShowAssumptionEditor(!showAssumptionEditor)}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors ${
              showAssumptionEditor
                ? 'bg-teal-500/20 text-teal-300 border-teal-500/50'
                : 'bg-[#111D35] hover:bg-[#152542] text-slate-300 border-[#1E3A5F]'
            }`}
          >
            <Sliders className="w-3.5 h-3.5" />
            <span>{isBangla ? 'অনুমান পরিবর্তন' : 'Assumptions'}</span>
          </button>

          <button
            onClick={exportForecastCSV}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-300 bg-[#111D35] hover:bg-[#152542] border border-[#1E3A5F] rounded-lg transition-colors"
          >
            <Download className="w-3.5 h-3.5 text-teal-400" />
            <span>CSV</span>
          </button>

          <button
            onClick={() =>
              onOpenCopilotWithPrompt(
                isBangla
                  ? `আমাদের আগামী ${daysCount} দিনের ${scenario} সিনারিও ক্যাশ ফ্লো পূর্বাভাস বিশ্লেষণ করুন। সম্ভাব্য ঘাটতি তারিখ ও সমাধানের সুনির্দিষ্ট পদক্ষেপ কী?`
                  : `Analyze our ${daysCount}-day ${scenario} cashflow projection. Detail liquidity risks, potential shortfall dates, and actionable cashflow mitigation.`,
                'cashflow_stress'
              )
            }
            className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-slate-950 bg-teal-400 hover:bg-teal-300 rounded-lg transition-colors shadow-sm"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{isBangla ? 'সিএফও বিশ্লেষণ' : 'CFO Analysis'}</span>
          </button>
        </div>
      </div>

      {/* 2. Distinction Banner: Actual Historical Records vs Forecast Models */}
      <div className="p-3.5 rounded-xl bg-[#091122] border border-[#1E3A5F]/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2.5">
          <div className="p-1.5 rounded-lg bg-teal-500/10 text-teal-400 border border-teal-500/20 shrink-0">
            <Info className="w-4 h-4" />
          </div>
          <div>
            <span className="font-semibold text-white">
              {isBangla ? 'বাস্তব আর্থিক রেকর্ড বনাম গাণিতিক পূর্বাভাস:' : 'Actual Financial Records vs Forecast:'}
            </span>{' '}
            <span className="text-slate-400">
              {isBangla
                ? `বর্তমান শুরু নগদ (৳${openingCash.toLocaleString()}) প্রকৃত সমন্বিত হিসাব থেকে প্রাপ্ত। পরবর্তী ${daysCount} দিনের হিসাব নির্ধারিত মডেল ও অনুমানের ভিত্তিতে গণনাকৃত।`
                : `Opening balance (৳${openingCash.toLocaleString()}) reflects verified actual ledger balances. Daily values thereafter represent deterministic projections based on contract due dates & assumptions.`}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0 text-[11px]">
          <span className="inline-flex items-center gap-1.5 text-teal-300">
            <span className="w-2.5 h-2.5 rounded-full bg-teal-400" />
            {isBangla ? 'প্রকৃত শুরু রেকর্ড' : 'Actual Starting Record'}
          </span>
          <span className="inline-flex items-center gap-1.5 text-sky-300">
            <span className="w-2.5 h-2.5 rounded-full bg-sky-400 border border-dashed border-white" />
            {isBangla ? 'প্রকল্পিত পূর্বাভাস' : 'Projected Forecast'}
          </span>
        </div>
      </div>

      {/* 3. Top Metrics Strip (Projected Inflow, Outflow, Closing Cash, Minimum Balance, Shortfall Dates) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5 font-tabular">
        {/* Total Projected Inflows */}
        <div className="p-4 rounded-xl bg-[#0C1527] border border-[#1E3A5F]/40 space-y-1">
          <div className="flex items-center justify-between text-xs text-slate-400 font-sans">
            <span>{isBangla ? 'প্রকল্পিত অন্তর্গামী আয় (+)' : 'Projected Inflows'}</span>
            <TrendingUp className="w-3.5 h-3.5 text-teal-400" />
          </div>
          <div className="text-xl font-bold text-teal-300">
            +{formatTaka(totalProjectedInflow, language)}
          </div>
          <div className="text-[11px] text-slate-400 font-sans">
            {isBangla ? 'বিক্রি ও বাকি কালেকশন' : 'Sales & Customer AR'}
          </div>
        </div>

        {/* Total Projected Outflows */}
        <div className="p-4 rounded-xl bg-[#0C1527] border border-[#1E3A5F]/40 space-y-1">
          <div className="flex items-center justify-between text-xs text-slate-400 font-sans">
            <span>{isBangla ? 'প্রকল্পিত বহির্গামী ব্যয় (-)' : 'Projected Outflows'}</span>
            <TrendingDown className="w-3.5 h-3.5 text-rose-400" />
          </div>
          <div className="text-xl font-bold text-rose-400">
            -{formatTaka(totalProjectedOutflow, language)}
          </div>
          <div className="text-[11px] text-slate-400 font-sans">
            {isBangla ? 'মহাজন, অপেক্স ও ঋণের কিস্তি' : 'AP, OpEx & Loan EMI'}
          </div>
        </div>

        {/* Projected Closing Cash */}
        <div className="p-4 rounded-xl bg-[#0C1527] border border-[#1E3A5F]/40 space-y-1">
          <div className="flex items-center justify-between text-xs text-slate-400 font-sans">
            <span>{isBangla ? `${daysCount} দিন পর সমাপনী নগদ` : `Closing Cash (${daysCount}d)`}</span>
            <Zap className="w-3.5 h-3.5 text-sky-400" />
          </div>
          <div
            className={`text-xl font-bold ${
              closingCash >= openingCash
                ? 'text-teal-400'
                : closingCash >= 0
                ? 'text-amber-300'
                : 'text-rose-400'
            }`}
          >
            {formatTaka(closingCash, language)}
          </div>
          <div className="text-[11px] text-slate-400 font-sans">
            {netProjectedCashflow >= 0 ? (
              <span className="text-teal-400 font-semibold">
                +{formatTaka(netProjectedCashflow, language)} {isBangla ? 'বৃদ্ধি' : 'Net'}
              </span>
            ) : (
              <span className="text-rose-400 font-semibold">
                {formatTaka(netProjectedCashflow, language)} {isBangla ? 'হ্রাস' : 'Deficit'}
              </span>
            )}
          </div>
        </div>

        {/* Minimum Expected Balance */}
        <div className="p-4 rounded-xl bg-[#0C1527] border border-[#1E3A5F]/40 space-y-1">
          <div className="flex items-center justify-between text-xs text-slate-400 font-sans">
            <span>{isBangla ? 'সর্বনিম্ন প্রত্যাশিত ব্যালেন্স' : 'Minimum Expected Balance'}</span>
            <ShieldCheck className="w-3.5 h-3.5 text-amber-400" />
          </div>
          <div
            className={`text-xl font-bold ${
              minimumProjectedBalance < 0
                ? 'text-rose-400'
                : minimumProjectedBalance < assumptions.safetyBufferMinimum
                ? 'text-amber-300'
                : 'text-teal-400'
            }`}
          >
            {formatTaka(minimumProjectedBalance, language)}
          </div>
          <div className="text-[11px] text-slate-400 font-sans">
            {isBangla ? 'তারিখ:' : 'On:'} {formatDateBD(minimumBalanceDate)}
          </div>
        </div>

        {/* Shortfall Risk Status */}
        <div className="p-4 rounded-xl bg-[#0C1527] border border-[#1E3A5F]/40 space-y-1">
          <div className="flex items-center justify-between text-xs text-slate-400 font-sans">
            <span>{isBangla ? 'নগদ সংকট সতর্কতা' : 'Cash Shortfall Alert'}</span>
            <AlertTriangle className="w-3.5 h-3.5 text-rose-400" />
          </div>
          <div className="text-lg font-bold">
            {hasCashShortfall ? (
              <span className="text-rose-400">
                🔴 {shortfallDates.length} {isBangla ? 'টি সংকট দিন' : 'Deficit Dates'}
              </span>
            ) : (
              <span className="text-teal-400">🟢 {isBangla ? 'ঘাটতি নেই' : 'No Shortfalls'}</span>
            )}
          </div>
          <div className="text-[11px] text-slate-400 font-sans truncate">
            {hasCashShortfall
              ? `${isBangla ? 'প্রথম সংকট:' : 'First on:'} ${formatDateBD(shortfallDates[0])}`
              : isBangla
              ? 'নিরাপদ নগদ কুশন রয়েছে'
              : 'Safe cash cushion maintained'}
          </div>
        </div>
      </div>

      {/* 4. Interactive Assumptions Editor Panel (Transparent & Editable) */}
      {showAssumptionEditor && (
        <div className="p-5 rounded-2xl bg-[#091122] border border-[#1E3A5F] shadow-xl space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-[#15233E]">
            <div className="flex items-center gap-2">
              <Sliders className="w-4 h-4 text-teal-400" />
              <h3 className="text-sm font-bold text-white">
                {isBangla ? 'স্বচ্ছ ও পরিবর্তনযোগ্য পূর্বাভাস অনুমান (Editable Assumptions)' : 'Transparent & Editable Model Assumptions'}
              </h3>
            </div>
            <button
              onClick={handleResetAssumptions}
              className="flex items-center gap-1 text-xs text-slate-400 hover:text-slate-200 transition-colors"
            >
              <RotateCcw className="w-3 h-3" />
              <span>{isBangla ? 'ডিফল্ট মডেলে ফেরত' : 'Reset to Scenario Defaults'}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs font-tabular">
            {/* Daily Sales Run-rate */}
            <div className="space-y-1.5 font-sans">
              <label className="text-slate-300 font-medium block">
                {isBangla ? 'দৈনিক ভিত্তি বিক্রি (৳/দিন):' : 'Daily Sales Run-rate (BDT):'}
              </label>
              <input
                type="number"
                min="0"
                value={assumptions.dailySalesEstimate}
                onChange={(e) =>
                  setCustomAssumptions((prev) => ({
                    ...prev,
                    dailySalesEstimate: parseFloat(e.target.value) || 0,
                  }))
                }
                className="w-full p-2 rounded-lg bg-[#060B18] border border-[#1E3A5F] text-white font-tabular focus:outline-none focus:border-teal-400"
              />
              <span className="text-[10px] text-slate-500 block">
                {isBangla ? 'ঐতিহাসিক গড় বিক্রির হার' : 'Derived from cleared sales'}
              </span>
            </div>

            {/* Sales Growth / Stress % */}
            <div className="space-y-1.5 font-sans">
              <label className="text-slate-300 font-medium block">
                {isBangla ? 'বিক্রির বৃদ্ধি/হ্রাস শতকরা (%):' : 'Sales Growth Rate (%):'}
              </label>
              <input
                type="number"
                value={assumptions.salesGrowthRatePercent}
                onChange={(e) =>
                  setCustomAssumptions((prev) => ({
                    ...prev,
                    salesGrowthRatePercent: parseFloat(e.target.value) || 0,
                  }))
                }
                className="w-full p-2 rounded-lg bg-[#060B18] border border-[#1E3A5F] text-white font-tabular focus:outline-none focus:border-teal-400"
              />
              <span className="text-[10px] text-slate-500 block">
                {scenario === 'best' ? '+15% Best' : scenario === 'downside' ? '-25% Downside' : '0% Base'}
              </span>
            </div>

            {/* AR Collection Promptness % */}
            <div className="space-y-1.5 font-sans">
              <label className="text-slate-300 font-medium block">
                {isBangla ? 'বাকির আদায় দক্ষতা (%):' : 'Receivable Collection Rate (%):'}
              </label>
              <input
                type="number"
                min="10"
                max="100"
                value={assumptions.receivableCollectionRatePercent}
                onChange={(e) =>
                  setCustomAssumptions((prev) => ({
                    ...prev,
                    receivableCollectionRatePercent: parseFloat(e.target.value) || 50,
                  }))
                }
                className="w-full p-2 rounded-lg bg-[#060B18] border border-[#1E3A5F] text-white font-tabular focus:outline-none focus:border-teal-400"
              />
              <span className="text-[10px] text-slate-500 block">
                {isBangla ? 'ইনভয়েস ডিউ ডেটে কত শতাংশ টাকা উঠবে' : '% of invoice collected on due date'}
              </span>
            </div>

            {/* Monthly Loan Installment EMI */}
            <div className="space-y-1.5 font-sans">
              <label className="text-slate-300 font-medium block">
                {isBangla ? 'মাসিক ঋণের কিস্তি (৳ EMI):' : 'Monthly Loan Installment (BDT):'}
              </label>
              <input
                type="number"
                min="0"
                value={assumptions.loanMonthlyEMI}
                onChange={(e) =>
                  setCustomAssumptions((prev) => ({
                    ...prev,
                    loanMonthlyEMI: parseFloat(e.target.value) || 0,
                  }))
                }
                className="w-full p-2 rounded-lg bg-[#060B18] border border-[#1E3A5F] text-white font-tabular focus:outline-none focus:border-teal-400"
              />
              <span className="text-[10px] text-slate-500 block">
                {isBangla ? `প্রতি মাসের ${assumptions.loanInstallmentDayOfMonth} তারিখে কর্তন` : `Deducted on day ${assumptions.loanInstallmentDayOfMonth}`}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* 5. Sub-navigation Tabs (Interactive Chart vs Detailed Daily Ledger vs Coverage/Limitations) */}
      <div className="flex items-center gap-2 border-b border-[#1E3A5F]/40 pb-2 overflow-x-auto">
        <button
          onClick={() => setActiveSubTab('chart')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
            activeSubTab === 'chart'
              ? 'bg-teal-500/20 text-teal-300 border border-teal-500/40'
              : 'text-slate-400 hover:text-white hover:bg-[#111D35]'
          }`}
        >
          <PieChart className="w-3.5 h-3.5" />
          <span>{isBangla ? 'ইন্টারেক্টিভ ক্যাশফ্লো চার্ট' : 'Interactive Trajectory Chart'}</span>
        </button>

        <button
          onClick={() => setActiveSubTab('ledger')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
            activeSubTab === 'ledger'
              ? 'bg-teal-500/20 text-teal-300 border border-teal-500/40'
              : 'text-slate-400 hover:text-white hover:bg-[#111D35]'
          }`}
        >
          <Clock className="w-3.5 h-3.5" />
          <span>{isBangla ? `দৈনিক লেজার হিসাব (${daysCount} দিন)` : `Daily Forecast Ledger (${daysCount}d)`}</span>
        </button>

        <button
          onClick={() => setActiveSubTab('coverage')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
            activeSubTab === 'coverage'
              ? 'bg-teal-500/20 text-teal-300 border border-teal-500/40'
              : 'text-slate-400 hover:text-white hover:bg-[#111D35]'
          }`}
        >
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>{isBangla ? 'ডেটা কভারেজ ও সীমাবদ্ধতা' : 'Data Coverage & Limitations'}</span>
          {!dataCoverage.isHistoricalSufficient && (
            <span className="w-2 h-2 rounded-full bg-rose-400 animate-pulse" />
          )}
        </button>
      </div>

      {/* 6. TAB 1: INTERACTIVE FORECAST CHART */}
      {activeSubTab === 'chart' && (
        <div className="p-5 rounded-2xl bg-[#0C1527] border border-[#1E3A5F]/45 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#15233E]">
            <div>
              <h3 className="text-sm font-bold text-white">
                {isBangla
                  ? `${daysCount} দিনের নগদ ব্যালেন্সের দৈনিক গতিপথ ও ঘাটতি ঝুঁকি`
                  : `${daysCount}-Day Daily Cash Balance & Shortfall Trajectory`}
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                {isBangla
                  ? 'প্রতিটি বারে মাউস নিলে সংশ্লিষ্ট দিনের শুরু, অন্তর্গামী বিক্রি, বাকি কালেকশন ও বহির্গামী খরচের ব্রেকডাউন দেখা যাবে।'
                  : 'Hover over or click any day to inspect exact breakdown of sales, AR recovery, supplier dues, and closing cash.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-400">
              <span className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded bg-teal-500" />
                <span>{isBangla ? 'নিরাপদ নগদ' : 'Healthy Buffer'}</span>
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded bg-amber-400" />
                <span>{isBangla ? 'বাফারের নিচে' : 'Below Buffer'}</span>
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded bg-rose-500" />
                <span>{isBangla ? 'নগদ সংকট / ঘাটতি' : 'Cash Shortfall (<৳0)'}</span>
              </span>
            </div>
          </div>

          {/* Hover Detail Tooltip Bar */}
          {hoveredDay ? (
            <div className="p-3 rounded-xl bg-[#08101E] border border-teal-500/40 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs font-tabular transition-all">
              <div className="flex items-center gap-2 font-sans">
                <span className="font-bold text-white text-sm">{hoveredDay.dayLabel}</span>
                <span className="text-slate-400">({formatDateBD(hoveredDay.date)})</span>
                {hoveredDay.isShortfall && (
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-500/20 text-rose-300 border border-rose-500/40">
                    🔴 SHORTFALL: -{formatTaka(hoveredDay.shortfallAmount, language)}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-4 text-xs">
                <span>
                  {isBangla ? 'শুরুর ক্যাশ:' : 'Opening:'}{' '}
                  <strong className="text-slate-200">{formatTaka(hoveredDay.openingCash, language)}</strong>
                </span>
                <span>
                  {isBangla ? 'আয় (+):' : 'Inflow:'}{' '}
                  <strong className="text-teal-400">+{formatTaka(hoveredDay.projectedInflow, language)}</strong>
                </span>
                <span>
                  {isBangla ? 'ব্যয় (-):' : 'Outflow:'}{' '}
                  <strong className="text-rose-400">-{formatTaka(hoveredDay.projectedOutflow, language)}</strong>
                </span>
                <span>
                  {isBangla ? 'সমাপনী ব্যালেন্স:' : 'Closing:'}{' '}
                  <strong
                    className={`font-bold ${
                      hoveredDay.isShortfall
                        ? 'text-rose-400'
                        : hoveredDay.isBelowSafetyBuffer
                        ? 'text-amber-300'
                        : 'text-teal-300'
                    }`}
                  >
                    {formatTaka(hoveredDay.closingCash, language)}
                  </strong>
                </span>
              </div>
            </div>
          ) : (
            <div className="p-2.5 rounded-xl bg-[#08101E]/60 border border-[#15233E] text-xs text-slate-400 font-sans flex items-center gap-2">
              <Eye className="w-3.5 h-3.5 text-teal-400 shrink-0" />
              <span>
                {isBangla
                  ? 'চার্টের যেকোনো বারের ওপর মাউস নিয়ে বিস্তারিত ইনপুট ও ব্যালেন্স দেখুন।'
                  : 'Hover over any bar in the trajectory chart to view breakdown of daily inflows, outflows, and net delta.'}
              </span>
            </div>
          )}

          {/* Interactive Chart Bars */}
          <div className="pt-6 pb-2">
            <div className="h-56 w-full flex items-end gap-1 sm:gap-1.5 overflow-x-auto pb-4">
              {dailyPoints.map((point) => {
                const isSelected = hoveredDay?.dayIndex === point.dayIndex;
                const heightPercent = Math.max(
                  8,
                  Math.min(100, (Math.max(0, point.closingCash) / maxCashInForecast) * 100)
                );

                const isShortfall = point.isShortfall;
                const isTight = point.isBelowSafetyBuffer && !isShortfall;

                return (
                  <div
                    key={point.date}
                    onMouseEnter={() => setHoveredDay(point)}
                    onClick={() => setSelectedDayModal(point)}
                    className="flex-1 min-w-[20px] sm:min-w-[28px] max-w-[42px] h-full flex flex-col justify-end items-center group cursor-pointer"
                  >
                    {/* Hover indicator value */}
                    <div className="text-[9px] text-slate-400 opacity-0 group-hover:opacity-100 transition-opacity mb-1 font-tabular whitespace-nowrap">
                      {Math.round(point.closingCash / 1000)}k
                    </div>

                    {/* Bar container */}
                    <div className="w-full bg-[#060B18] rounded-t-md p-0.5 flex items-end h-full relative">
                      <div
                        style={{ height: `${heightPercent}%` }}
                        className={`w-full rounded-t transition-all ${
                          isShortfall
                            ? 'bg-rose-500 shadow-sm shadow-rose-500/50'
                            : isTight
                            ? 'bg-amber-400 shadow-sm shadow-amber-400/40'
                            : 'bg-teal-400 hover:bg-teal-300'
                        } ${isSelected ? 'ring-2 ring-white' : ''}`}
                      />
                    </div>

                    {/* X-axis day index */}
                    <div className="text-[9px] text-slate-500 group-hover:text-white mt-1.5 font-tabular">
                      d{point.dayIndex}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* 7. TAB 2: DETAILED DAILY LEDGER TABLE */}
      {activeSubTab === 'ledger' && (
        <div className="p-5 rounded-2xl bg-[#0C1527] border border-[#1E3A5F]/45 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-[#15233E]">
            <h3 className="text-sm font-bold text-white">
              {isBangla ? `দৈনিক প্রকল্পিত নগদ হিসাব খতিয়ান (${daysCount} দিন)` : `Daily Forecast Ledger (${daysCount} Days)`}
            </h3>
            <span className="text-xs text-slate-400 font-tabular">
              {isBangla ? 'দৃশ্যমান মোট রেকর্ড:' : 'Showing records:'} {dailyPoints.length}
            </span>
          </div>

          <div className="overflow-x-auto rounded-xl border border-[#15233E]">
            <table className="w-full text-xs text-left font-tabular">
              <thead className="bg-[#091122] text-slate-400 font-semibold border-b border-[#15233E] font-sans">
                <tr>
                  <th className="px-3.5 py-3">{isBangla ? 'তারিখ ও দিন' : 'Date & Day'}</th>
                  <th className="px-3.5 py-3">{isBangla ? 'শুরুর ক্যাশ' : 'Opening Cash'}</th>
                  <th className="px-3.5 py-3 text-teal-400">{isBangla ? 'বিক্রি (+)' : 'Organic Sales'}</th>
                  <th className="px-3.5 py-3 text-teal-300">{isBangla ? 'বাকি আদায় (+)' : 'AR Collection'}</th>
                  <th className="px-3.5 py-3 text-rose-400">{isBangla ? 'মহাজনের বিল (-)' : 'Supplier Bills'}</th>
                  <th className="px-3.5 py-3 text-rose-300">{isBangla ? 'পরিচালন ও কিস্তি (-)' : 'OpEx & EMI'}</th>
                  <th className="px-3.5 py-3">{isBangla ? 'নিট প্রবাহ' : 'Net Delta'}</th>
                  <th className="px-3.5 py-3">{isBangla ? 'সমাপনী ব্যালেন্স' : 'Closing Cash'}</th>
                  <th className="px-3.5 py-3 text-right">{isBangla ? 'অবস্থা' : 'Status'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#15233E]">
                {dailyPoints.map((row) => (
                  <tr
                    key={row.date}
                    className={`hover:bg-[#111D35]/50 transition-colors ${
                      row.isShortfall ? 'bg-rose-950/20' : ''
                    }`}
                  >
                    <td className="px-3.5 py-2.5 font-semibold text-white font-sans">
                      <div>{formatDateBD(row.date)}</div>
                      <span className="text-[10px] text-slate-400">{row.dayLabel}</span>
                    </td>
                    <td className="px-3.5 py-2.5 text-slate-300">{formatTaka(row.openingCash, language)}</td>
                    <td className="px-3.5 py-2.5 text-teal-400">+{formatTaka(row.inflowBreakdown.organicSales, language)}</td>
                    <td className="px-3.5 py-2.5 text-teal-300">
                      {row.inflowBreakdown.customerCollection > 0 ? (
                        <span className="font-semibold text-teal-300">
                          +{formatTaka(row.inflowBreakdown.customerCollection, language)}
                        </span>
                      ) : (
                        <span className="text-slate-600">—</span>
                      )}
                    </td>
                    <td className="px-3.5 py-2.5 text-rose-400">
                      {row.outflowBreakdown.supplierBills > 0 ? (
                        <span className="font-semibold text-rose-400">
                          -{formatTaka(row.outflowBreakdown.supplierBills, language)}
                        </span>
                      ) : (
                        <span className="text-slate-600">—</span>
                      )}
                    </td>
                    <td className="px-3.5 py-2.5 text-rose-300">
                      -{formatTaka(row.outflowBreakdown.recurringOpEx + row.outflowBreakdown.loanInstallment, language)}
                    </td>
                    <td className="px-3.5 py-2.5">
                      <span
                        className={`font-semibold ${
                          row.netFlow >= 0 ? 'text-teal-400' : 'text-rose-400'
                        }`}
                      >
                        {row.netFlow >= 0 ? '+' : ''}
                        {formatTaka(row.netFlow, language)}
                      </span>
                    </td>
                    <td className="px-3.5 py-2.5 font-bold text-white">
                      <span
                        className={
                          row.isShortfall
                            ? 'text-rose-400 font-extrabold'
                            : row.isBelowSafetyBuffer
                            ? 'text-amber-300'
                            : 'text-teal-300'
                        }
                      >
                        {formatTaka(row.closingCash, language)}
                      </span>
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-sans">
                      {row.isShortfall ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300 border border-rose-500/30">
                          🔴 {isBangla ? 'নগদ ঘাটতি' : 'Shortfall'}
                        </span>
                      ) : row.isBelowSafetyBuffer ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30">
                          🟡 {isBangla ? 'বাফারের নিচে' : 'Tight Cushion'}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-teal-500/20 text-teal-300 border border-teal-500/30">
                          🟢 {isBangla ? 'স্বাভাবিক' : 'Healthy'}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 8. TAB 3: DATA COVERAGE, ASSUMPTIONS & LIMITATIONS */}
      {activeSubTab === 'coverage' && (
        <div className="space-y-4">
          <div className="p-5 rounded-2xl bg-[#0C1527] border border-[#1E3A5F]/45 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#15233E]">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-teal-400" />
                <h3 className="text-sm font-bold text-white">
                  {isBangla ? 'ডেটা কভারেজ ও পূর্বাভাসের নির্ভরযোগ্যতা অডিট' : 'Data Coverage & Model Reliability Audit'}
                </h3>
              </div>
              <span
                className={`text-[10px] font-bold px-2.5 py-1 rounded-full uppercase ${
                  dataCoverage.isHistoricalSufficient
                    ? 'bg-teal-500/20 text-teal-300 border border-teal-500/30'
                    : 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                }`}
              >
                {dataCoverage.isHistoricalSufficient
                  ? isBangla
                    ? 'পর্যাপ্ত ডেটা কভারেজ'
                    : 'Sufficient Data'
                  : isBangla
                  ? 'অতিরিক্ত তথ্য প্রয়োজন'
                  : 'Insufficient Data'}
              </span>
            </div>

            {/* Coverage Stats Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 font-tabular">
              <div className="p-3.5 rounded-xl bg-[#091122] border border-[#15233E]">
                <div className="text-xs text-slate-400 font-sans">{isBangla ? 'ক্লিয়ারড লেনদেনের সংখ্যা' : 'Cleared Transactions'}</div>
                <div className="text-xl font-bold text-white mt-1">{dataCoverage.transactionCount}</div>
                <div className="text-[10px] text-slate-500 font-sans mt-0.5">
                  {daysCount} {isBangla ? 'দিনের মডেলে ব্যবহৃত' : 'days evaluated'}
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-[#091122] border border-[#15233E]">
                <div className="text-xs text-slate-400 font-sans">{isBangla ? 'ঐতিহাসিক সময়কাল' : 'Historical Days Span'}</div>
                <div className="text-xl font-bold text-teal-300 mt-1">{dataCoverage.historicalDaysCount} {isBangla ? 'দিন' : 'Days'}</div>
                <div className="text-[10px] text-slate-500 font-sans mt-0.5">
                  {dataCoverage.oldestTransactionDate || '—'} থেকে {dataCoverage.newestTransactionDate || '—'}
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-[#091122] border border-[#15233E]">
                <div className="text-xs text-slate-400 font-sans">{isBangla ? 'বর্তমান দৃশ্যমান সিনারিও' : 'Active Scenario'}</div>
                <div className="text-xl font-bold text-sky-300 mt-1 uppercase">{scenario}</div>
                <div className="text-[10px] text-slate-500 font-sans mt-0.5">
                  {isBangla ? 'স্বচ্ছ সূত্র প্রয়োগ' : 'Deterministic math'}
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-[#091122] border border-[#15233E]">
                <div className="text-xs text-slate-400 font-sans">{isBangla ? 'স্থায়ী পরিচালন বার্ন' : 'Recurring Monthly OPEX'}</div>
                <div className="text-xl font-bold text-amber-300 mt-1">
                  {formatTaka(assumptions.recurringMonthlyBurn, language)}
                </div>
                <div className="text-[10px] text-slate-500 font-sans mt-0.5">
                  {isBangla ? 'দৈনিক আনুপাতিক সমন্বিত' : 'Prorated daily'}
                </div>
              </div>
            </div>

            {/* If data is insufficient, explicitly request additional info */}
            {!dataCoverage.isHistoricalSufficient && (
              <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-200 text-xs space-y-2">
                <div className="flex items-center gap-2 font-bold text-amber-300 text-sm font-sans">
                  <AlertCircle className="w-4 h-4 text-amber-400" />
                  <span>
                    {isBangla
                      ? 'সতর্কতা: ঐতিহাসিক লেনদেনের সংখ্যা পূর্বাভাসের তুলনায় অপ্রতুল'
                      : 'Historical Data Sample Insufficient for Complete Horizon'}
                  </span>
                </div>
                <p className="leading-relaxed font-sans text-xs">
                  {isBangla
                    ? 'আমাদের নীতিমালা অনুযায়ী কাল্পনিক ডেটা বানিয়ে দেখানো নিষিদ্ধ। আরও নিখুঁত পূর্বাভাসের জন্য বিগত মাসের লেনদেন বা দৈনন্দিন গড় বিক্রির তথ্য আপডেট করার অনুরোধ করা হচ্ছে।'
                    : 'System policy strictly prohibits inventing fabricated records. Please import past bank statements, register additional sales transactions, or calibrate the baseline daily sales assumption.'}
                </p>
                <div className="pt-1">
                  <button
                    onClick={() => setShowAssumptionEditor(true)}
                    className="px-3 py-1.5 rounded-lg bg-amber-400 text-slate-950 font-bold hover:bg-amber-300 transition-colors text-xs font-sans"
                  >
                    {isBangla ? 'দৈনিক বিক্রির হার ক্যালিব্রেট করুন' : 'Calibrate Daily Sales Baseline'}
                  </button>
                </div>
              </div>
            )}

            {/* Model Limitations & Disclaimers */}
            <div className="p-4 rounded-xl bg-[#091122] border border-[#15233E] space-y-2.5 text-xs font-sans">
              <div className="flex items-center gap-1.5 font-bold text-white">
                <FileQuestion className="w-4 h-4 text-teal-400" />
                <span>{isBangla ? 'পূর্বাভাস মডেলের সীমাবদ্ধতা ও নীতি' : 'Model Limitations & Assumptions'}</span>
              </div>
              <ul className="space-y-1.5 text-slate-400 list-disc list-inside leading-relaxed">
                {(isBangla ? dataCoverage.limitationsBn : dataCoverage.limitations).map(
                  (lim, idx) => (
                    <li key={idx} className="text-slate-300">
                      {lim}
                    </li>
                  )
                )}
                <li className="text-slate-300">
                  {isBangla
                    ? 'কোনো প্রকার এআই বা হ্যালুসিনেটেড কাল্পনিক সংখ্যা ব্যবহার করা হয়নি; প্রতিটি হিসাব সরাসরি গাণিতিক সূত্রের মাধ্যমে নিষ্পন্ন।'
                    : 'Deterministic calculations: figures derive strictly from entered ledger transactions, contract invoices, and calibrated assumptions.'}
                </li>
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* 9. Day Breakdown Inspection Modal */}
      {selectedDayModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-[#091122] border border-[#1E3A5F] shadow-2xl p-5 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#15233E]">
              <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4 text-teal-400" />
                <h3 className="text-sm font-bold text-white">
                  {selectedDayModal.dayLabel} · {formatDateBD(selectedDayModal.date)}
                </h3>
              </div>
              <button
                onClick={() => setSelectedDayModal(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-[#132240]"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3 text-xs font-tabular">
              <div className="p-3 rounded-xl bg-[#060B18] border border-[#15233E] flex items-center justify-between">
                <span className="text-slate-400 font-sans">{isBangla ? 'শুরুর নগদ ব্যালেন্স:' : 'Opening Cash:'}</span>
                <span className="font-bold text-white">{formatTaka(selectedDayModal.openingCash, language)}</span>
              </div>

              {/* Inflows breakdown */}
              <div className="p-3 rounded-xl bg-teal-500/10 border border-teal-500/20 space-y-1.5">
                <div className="font-bold text-teal-400 flex items-center justify-between font-sans">
                  <span>{isBangla ? 'মোট অন্তর্গামী আয় (+):' : 'Total Inflow (+):'}</span>
                  <span>+{formatTaka(selectedDayModal.projectedInflow, language)}</span>
                </div>
                <div className="flex justify-between text-slate-300 text-[11px] font-sans">
                  <span>{isBangla ? 'নৈমিত্তিক বিক্রি:' : 'Organic Sales:'}</span>
                  <span className="font-tabular">+{formatTaka(selectedDayModal.inflowBreakdown.organicSales, language)}</span>
                </div>
                <div className="flex justify-between text-slate-300 text-[11px] font-sans">
                  <span>{isBangla ? 'গ্রাহকের বাকি আদায়:' : 'Customer AR:'}</span>
                  <span className="font-tabular">+{formatTaka(selectedDayModal.inflowBreakdown.customerCollection, language)}</span>
                </div>
              </div>

              {/* Outflows breakdown */}
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 space-y-1.5">
                <div className="font-bold text-rose-400 flex items-center justify-between font-sans">
                  <span>{isBangla ? 'মোট বহির্গামী ব্যয় (-):' : 'Total Outflow (-):'}</span>
                  <span>-{formatTaka(selectedDayModal.projectedOutflow, language)}</span>
                </div>
                <div className="flex justify-between text-slate-300 text-[11px] font-sans">
                  <span>{isBangla ? 'মহাজনের বিল পরিশোধ:' : 'Supplier Bills:'}</span>
                  <span className="font-tabular">-{formatTaka(selectedDayModal.outflowBreakdown.supplierBills, language)}</span>
                </div>
                <div className="flex justify-between text-slate-300 text-[11px] font-sans">
                  <span>{isBangla ? 'স্থায়ী পরিচালন অপেক্স:' : 'Recurring OpEx:'}</span>
                  <span className="font-tabular">-{formatTaka(selectedDayModal.outflowBreakdown.recurringOpEx, language)}</span>
                </div>
                {selectedDayModal.outflowBreakdown.loanInstallment > 0 && (
                  <div className="flex justify-between text-amber-300 text-[11px] font-sans">
                    <span>{isBangla ? 'ঋণের কিস্তি (EMI):' : 'Loan Installment:'}</span>
                    <span className="font-tabular font-bold">-{formatTaka(selectedDayModal.outflowBreakdown.loanInstallment, language)}</span>
                  </div>
                )}
              </div>

              {/* Closing result */}
              <div
                className={`p-3 rounded-xl border flex items-center justify-between font-bold ${
                  selectedDayModal.isShortfall
                    ? 'bg-rose-500/20 border-rose-500/40 text-rose-300'
                    : 'bg-[#060B18] border-[#15233E] text-white'
                }`}
              >
                <span className="font-sans">{isBangla ? 'সমাপনী ব্যালেন্স:' : 'Closing Balance:'}</span>
                <span className="text-base">{formatTaka(selectedDayModal.closingCash, language)}</span>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                onClick={() => setSelectedDayModal(null)}
                className="px-4 py-1.5 text-xs font-semibold text-slate-300 bg-[#111D35] hover:bg-[#152542] rounded-lg"
              >
                {isBangla ? 'বন্ধ করুন' : 'Close'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
