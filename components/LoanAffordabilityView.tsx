'use client';

import React, { useState, useMemo } from 'react';
import { FinancialHealthMetrics, BusinessProfile, Transaction, CustomerDue, SupplierPayable, LoanScenarioComparison } from '@/lib/types';
import { calculateLoanAffordability, calculateLoanEMI } from '@/lib/finance-engine';
import { Language, DICTIONARY, formatTaka } from '@/lib/i18n';
import { buildStructuredCsv } from '@/lib/csv-engine';
import {
  CreditCard,
  Sparkles,
  AlertTriangle,
  CheckCircle2,
  Sliders,
  DollarSign,
  Scale,
  ShieldCheck,
  ShieldAlert,
  Percent,
  Calendar,
  Layers,
  ArrowRight,
  TrendingDown,
  TrendingUp,
  Download,
  Info,
  RefreshCw,
  Wallet,
  Clock,
  HelpCircle,
  FileSpreadsheet,
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

interface LoanAffordabilityViewProps {
  profile: BusinessProfile;
  metrics: FinancialHealthMetrics;
  language: Language;
  transactions?: Transaction[];
  customerDues?: CustomerDue[];
  supplierPayables?: SupplierPayable[];
}

export function LoanAffordabilityView({
  profile,
  metrics,
  language,
  transactions = [],
  customerDues = [],
  supplierPayables = [],
}: LoanAffordabilityViewProps) {
  const t = DICTIONARY[language];
  const isBangla = language === 'bn';

  // Existing debt detected from actual records
  const detectedExistingDebt = useMemo(() => {
    const loanTx = transactions.find((t) => t.type === 'outflow' && t.category === 'ঋণ পরিশোধ (Loan Repayment)');
    return loanTx ? loanTx.amount : (profile.id === 'shobuj_mart' ? 23500 : 0);
  }, [transactions, profile.id]);

  const [loanAmount, setLoanAmount] = useState<number>(500000);
  const [interestRate, setInterestRate] = useState<number>(11.5);
  const [tenureMonths, setTenureMonths] = useState<number>(24);
  const [existingDebt, setExistingDebt] = useState<number>(detectedExistingDebt);
  const [monthlyFreeCashFlow, setMonthlyFreeCashFlow] = useState<number>(
    metrics.netProfit > 5000 ? metrics.netProfit : 55000
  );
  const [processingFee, setProcessingFee] = useState<number>(5000);
  const [gracePeriodMonths, setGracePeriodMonths] = useState<number>(0);

  // Table display controls
  const [showFullSchedule, setShowFullSchedule] = useState<boolean>(false);
  const [selectedScenarioTab, setSelectedScenarioTab] = useState<string>('base');

  // AI CFO Consultation
  const [aiReport, setAiReport] = useState<string>('');
  const [loadingAi, setLoadingAi] = useState<boolean>(false);

  // Calculation execution with memoization
  const simulation = useMemo(() => {
    return calculateLoanAffordability(
      loanAmount,
      interestRate,
      tenureMonths,
      monthlyFreeCashFlow,
      {
        existingMonthlyDebt: existingDebt,
        processingFee,
        gracePeriodMonths,
        profile,
        metrics,
        transactions,
        customerDues,
      }
    );
  }, [
    loanAmount,
    interestRate,
    tenureMonths,
    monthlyFreeCashFlow,
    existingDebt,
    processingFee,
    gracePeriodMonths,
    profile,
    metrics,
    transactions,
    customerDues,
  ]);

  // Apply scenario to active inputs
  const handleApplyScenario = (scenario: LoanScenarioComparison) => {
    setLoanAmount(scenario.principalAmount);
    setInterestRate(scenario.annualInterestRate);
    setTenureMonths(scenario.loanTenureMonths);
    setSelectedScenarioTab(scenario.id);
  };

  // Sync cash flow from recorded financial metrics
  const handleSyncFreeCashFlow = () => {
    const recordedProfit = metrics.netProfit > 0 ? metrics.netProfit : 45000;
    setMonthlyFreeCashFlow(recordedProfit);
  };

  // Quick 1% fee calculation
  const handleSetOnePercentFee = () => {
    setProcessingFee(Math.round(loanAmount * 0.01));
  };

  // CSV Export for Amortization Schedule (cell-structured with UTF-8 BOM)
  const handleExportScheduleCsv = () => {
    if (!simulation.schedule || simulation.schedule.length === 0) return;

    const headers = [
      'Business Name',
      'Loan Principal (BDT)',
      'Interest Rate (%)',
      'Tenure (Months)',
      'Month',
      'Beginning Balance (BDT)',
      'EMI (BDT)',
      'Principal (BDT)',
      'Interest (BDT)',
      'Ending Balance (BDT)',
      'Note',
    ];
    const rows = simulation.schedule.map((row) => [
      isBangla ? profile.nameBn : profile.name,
      loanAmount,
      interestRate,
      tenureMonths,
      row.month,
      row.beginningBalance,
      row.emi,
      row.principalPayment,
      row.interestPayment,
      row.endingBalance,
      row.isGracePeriod ? 'Grace Period (Interest Only)' : 'Active Amortization',
    ]);

    const csvContent = buildStructuredCsv(headers, rows);
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `Loan_Amortization_Schedule_${loanAmount}_BDT.csv`);
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const handleRunAiLoanAudit = async () => {
    setLoadingAi(true);
    try {
      const res = await fetch('/api/cfo/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          analysisType: 'loan_assessment',
          language,
          profile,
          metrics,
          loanParams: simulation,
        }),
      });
      const data = await res.json();
      if (data.success && data.report) {
        setAiReport(data.report);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingAi(false);
    }
  };

  // Readiness badge colors
  const readinessBg =
    simulation.readinessLevel === 'HIGH'
      ? 'bg-emerald-950/60 border-emerald-700/60 text-emerald-400'
      : simulation.readinessLevel === 'MODERATE'
      ? 'bg-amber-950/60 border-amber-700/60 text-amber-400'
      : 'bg-rose-950/60 border-rose-700/60 text-rose-400';

  const readinessScore = simulation.readinessScore || 70;
  const dbrPercent = simulation.debtBurdenRatioPercent || 0;
  const cushion = simulation.freeCashFlowCushion || 0;

  return (
    <div className="space-y-6">
      {/* 1. Header & AI Action */}
      <div className="p-5 rounded-xl bg-slate-900/60 border border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Scale className="w-5 h-5 text-emerald-400" />
            <h2 className="text-lg font-bold text-white tracking-tight">
              {t.loanModule.title}
            </h2>
            <span className="px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider rounded-md bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
              {isBangla ? 'বাংলাদেশী এসএমই ভার্সন' : 'Bangladesh SME Edition'}
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-1 max-w-2xl">
            {t.loanModule.subtitle}
          </p>
        </div>

        <div className="flex items-center gap-2 self-start md:self-center">
          <button
            onClick={handleRunAiLoanAudit}
            disabled={loadingAi}
            className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 disabled:opacity-50 rounded-lg transition-colors shadow-sm"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{loadingAi ? (isBangla ? 'যাচাই করা হচ্ছে...' : 'Auditing...') : (isBangla ? 'এআই ভার্চুয়াল সিএফও পরামর্শ' : 'Virtual CFO Assessment')}</span>
          </button>
        </div>
      </div>

      {/* 2. ACTIVE LOAN FACILITY DETECTED FROM RECORDS */}
      {detectedExistingDebt > 0 && (
        <div className="p-4 rounded-xl bg-teal-950/40 border border-teal-800/40 text-teal-200 flex items-start justify-between gap-3 text-xs">
          <div className="flex items-start gap-3">
            <CreditCard className="w-5 h-5 text-teal-400 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <div className="font-bold text-white text-sm flex items-center gap-2">
                <span>{isBangla ? 'বিদ্যমান ব্যাংক ঋণ সুবিধা শনাক্ত:' : 'Active Bank Loan Facility:'}</span>
                <span className="text-teal-300">
                  {profile.id === 'shobuj_mart'
                    ? (isBangla ? 'ব্র্যাক ব্যাংক এসএমই তারুণ্য মেয়াদি ঋণ' : 'BRAC Bank SME Tarunno Term Loan')
                    : (isBangla ? 'চলতি ব্যাংক ঋণ কিস্তি' : 'Existing SME Loan Facility')}
                </span>
              </div>
              <p className="text-[11px] text-slate-300">
                {isBangla
                  ? `মাসিক কিস্তি: ৳${detectedExistingDebt.toLocaleString()} (বকেয়া আসল: ~৳৩,৮৫,০০০, অবশিষ্ট ১৮ মাস)। এই কিস্তি স্বয়ংক্রিয়ভাবে আপনার ডেট সার্ভিস কভারেজ রেশিও (DSCR) ও ঋণ সক্ষমতা মডেলে অন্তর্ভুক্ত করা হয়েছে।`
                  : `Monthly Installment: ৳${detectedExistingDebt.toLocaleString()} (~৳385,000 outstanding balance, 18 months remaining). This liability is factored into your Debt Service Coverage Ratio (DSCR) calculations.`}
              </p>
            </div>
          </div>
          <span className="px-2 py-1 rounded bg-teal-500/20 text-teal-300 text-[10px] font-bold shrink-0 uppercase border border-teal-500/30">
            {isBangla ? 'লাইভ অন্তর্ভুক্ত' : 'Factored In'}
          </span>
        </div>
      )}

      {/* 3. REGULATORY & LENDING DISCLAIMER BANNER (Prominent compliance banner) */}
      <div className="p-4 rounded-xl bg-amber-950/30 border border-amber-800/40 text-amber-200 flex items-start gap-3 text-xs leading-relaxed">
        <ShieldAlert className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <p className="font-semibold text-amber-300 flex items-center gap-1.5">
            <span>{isBangla ? 'বিধিবদ্ধ ব্যাংকিং ও নিয়ন্ত্রণমূলক সতর্কতা:' : 'Regulatory & Bank Policy Notice:'}</span>
            <span className="text-[11px] font-normal opacity-90">
              {isBangla ? '(আর্থিক স্বচ্ছতা নির্দেশিকা)' : '(Internal Cash Flow Simulation)'}
            </span>
          </p>
          <p className="text-[11px] text-amber-200/90 leading-relaxed font-sans">
            {isBangla ? simulation.disclaimerTextBn : simulation.disclaimerText}
          </p>
        </div>
      </div>

      {/* 3. Main Grid: Inputs (Left) and Results / Readiness (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Interactive Input Configuration */}
        <div className="lg:col-span-7 rounded-xl bg-slate-900/60 border border-slate-800 p-5 space-y-6">
          <div className="flex items-center justify-between pb-2 border-b border-slate-800">
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <Sliders className="w-4 h-4 text-emerald-400" />
              <span>{isBangla ? 'ঋণ ও আর্থিক ইনপুট প্যারামিটার' : 'Loan & Financial Parameters'}</span>
            </h3>
            <span className="text-xs text-slate-400 font-sans">
              {isBangla ? 'হ্রাসমান সুদের হিসাব (Reducing Balance)' : 'Reducing Balance Amortization'}
            </span>
          </div>

          {/* 1. Principal Amount */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-medium">
              <label htmlFor="input-principal" className="text-slate-300 font-sans flex items-center gap-1.5">
                <span>{t.loanModule.loanAmount}</span>
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="input-principal"
                  type="number"
                  min="50000"
                  max="50000000"
                  step="50000"
                  value={loanAmount}
                  onChange={(e) => setLoanAmount(Math.max(0, parseInt(e.target.value) || 0))}
                  className="w-36 px-2.5 py-1 text-right text-xs font-bold text-emerald-400 bg-slate-950 border border-slate-700 rounded-md font-tabular focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>
            <input
              type="range"
              min="100000"
              max="5000000"
              step="50000"
              value={loanAmount}
              onChange={(e) => setLoanAmount(parseInt(e.target.value))}
              className="w-full accent-emerald-400 cursor-pointer"
            />
            {/* Quick preset buttons */}
            <div className="flex flex-wrap gap-1.5 pt-1">
              {[
                { label: isBangla ? '১ লাখ' : '100k', value: 100000 },
                { label: isBangla ? '৩ লাখ' : '300k', value: 300000 },
                { label: isBangla ? '৫ লাখ' : '500k', value: 500000 },
                { label: isBangla ? '১০ লাখ' : '1M', value: 1000000 },
                { label: isBangla ? '২৫ লাখ' : '2.5M', value: 2500000 },
                { label: isBangla ? '৫০ লাখ' : '5M', value: 5000000 },
              ].map((btn) => (
                <button
                  key={btn.value}
                  type="button"
                  onClick={() => setLoanAmount(btn.value)}
                  className={`px-2 py-1 text-[11px] rounded font-medium transition-colors ${
                    loanAmount === btn.value
                      ? 'bg-emerald-500/30 text-emerald-300 border border-emerald-500/50'
                      : 'bg-slate-950 text-slate-400 hover:text-white border border-slate-800'
                  }`}
                >
                  ৳{btn.label}
                </button>
              ))}
            </div>
          </div>

          {/* 2. Annual Interest Rate */}
          <div className="space-y-2 pt-2 border-t border-slate-800/80">
            <div className="flex items-center justify-between text-xs font-medium">
              <label htmlFor="input-rate" className="text-slate-300 font-sans flex items-center gap-1.5">
                <Percent className="w-3.5 h-3.5 text-slate-400" />
                <span>{t.loanModule.interestRate}</span>
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  id="input-rate"
                  type="number"
                  min="0"
                  max="30"
                  step="0.5"
                  value={interestRate}
                  onChange={(e) => setInterestRate(Math.max(0, parseFloat(e.target.value) || 0))}
                  className="w-20 px-2 py-1 text-right text-xs font-bold text-white bg-slate-950 border border-slate-700 rounded-md font-tabular focus:outline-none focus:border-emerald-500"
                />
                <span className="text-xs text-slate-400">%</span>
              </div>
            </div>
            <input
              type="range"
              min="0"
              max="20"
              step="0.5"
              value={interestRate}
              onChange={(e) => setInterestRate(parseFloat(e.target.value))}
              className="w-full accent-emerald-400 cursor-pointer"
            />
            {/* Quick benchmark presets */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5 pt-1">
              {[
                { label: isBangla ? '০% সুদমুক্ত' : '0% Islamic', val: 0, desc: isBangla ? 'কর্জ হাসানা' : 'Zero-Interest' },
                { label: isBangla ? '৭% রিফাইন্যান্স' : '7% BB Refinance', val: 7.0, desc: isBangla ? 'বিবি স্কিম' : 'Cottage/Micro' },
                { label: isBangla ? '৯% প্রায়োরিটি' : '9% Priority', val: 9.0, desc: isBangla ? 'উৎপাদন খাত' : 'Priority SME' },
                { label: isBangla ? '১১.৫% বাণিজ্যিক' : '11.5% Bank', val: 11.5, desc: isBangla ? 'স্ট্যান্ডার্ড ব্যাংক' : 'Commercial' },
                { label: isBangla ? '১৬% এনজিও' : '16% MFI/NGO', val: 16.0, desc: isBangla ? 'মাইক্রোফাইন্যান্স' : 'Microfinance' },
              ].map((bench) => (
                <button
                  key={bench.val}
                  type="button"
                  onClick={() => setInterestRate(bench.val)}
                  className={`px-2 py-1.5 text-[11px] text-center rounded border transition-colors flex flex-col items-center ${
                    interestRate === bench.val
                      ? 'bg-slate-800 border-emerald-500 text-emerald-300'
                      : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                  }`}
                >
                  <span className="font-bold">{bench.label}</span>
                  <span className="text-[9px] text-slate-500">{bench.desc}</span>
                </button>
              ))}
            </div>
          </div>

          {/* 3. Loan Tenure in Months */}
          <div className="space-y-2 pt-2 border-t border-slate-800/80">
            <div className="flex items-center justify-between text-xs font-medium">
              <label htmlFor="input-tenure" className="text-slate-300 font-sans flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-slate-400" />
                <span>{t.loanModule.tenureMonths}</span>
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  id="input-tenure"
                  type="number"
                  min="3"
                  max="120"
                  step="1"
                  value={tenureMonths}
                  onChange={(e) => setTenureMonths(Math.max(1, parseInt(e.target.value) || 1))}
                  className="w-20 px-2 py-1 text-right text-xs font-bold text-white bg-slate-950 border border-slate-700 rounded-md font-tabular focus:outline-none focus:border-emerald-500"
                />
                <span className="text-xs text-slate-400">
                  {isBangla ? 'মাস' : 'Months'} ({(tenureMonths / 12).toFixed(1)} {isBangla ? 'বছর' : 'yrs'})
                </span>
              </div>
            </div>
            <div className="grid grid-cols-4 sm:grid-cols-7 gap-1.5 pt-1 font-sans">
              {[6, 12, 18, 24, 36, 48, 60].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setTenureMonths(m)}
                  className={`py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                    tenureMonths === m
                      ? 'bg-slate-800 border-emerald-500 text-white'
                      : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                  }`}
                >
                  {m} {isBangla ? 'মাস' : 'mo'}
                </button>
              ))}
            </div>
          </div>

          {/* 4. Existing Monthly Debt Payments */}
          <div className="space-y-2 pt-2 border-t border-slate-800/80">
            <div className="flex items-center justify-between text-xs font-medium">
              <label htmlFor="input-existing-debt" className="text-slate-300 font-sans flex items-center gap-1.5">
                <Wallet className="w-3.5 h-3.5 text-amber-400" />
                <span>{t.loanModule.existingDebt}</span>
              </label>
              <input
                id="input-existing-debt"
                type="number"
                min="0"
                step="2000"
                value={existingDebt}
                onChange={(e) => setExistingDebt(Math.max(0, parseInt(e.target.value) || 0))}
                className="w-32 px-2.5 py-1 text-right text-xs font-bold text-amber-400 bg-slate-950 border border-slate-700 rounded-md font-tabular focus:outline-none focus:border-amber-500"
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
              <span>{isBangla ? 'বর্তমান অন্যান্য ব্যাংক কিস্তি, এনজিও ঋণ বা ব্যক্তিগত দেনা' : 'Current active debt obligations (bank, MFI, personal)'}</span>
              <div className="flex gap-1">
                {[0, 10000, 25000, 50000].map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setExistingDebt(amt)}
                    className="px-1.5 py-0.5 rounded bg-slate-950 border border-slate-800 text-[10px] text-slate-400 hover:text-white"
                  >
                    ৳{amt === 0 ? '০' : amt.toLocaleString()}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* 5. Estimated Monthly Free Cash Flow */}
          <div className="space-y-2 pt-2 border-t border-slate-800/80">
            <div className="flex items-center justify-between text-xs font-medium">
              <div className="flex items-center gap-2">
                <label htmlFor="input-cashflow" className="text-slate-300 font-sans">
                  {t.loanModule.freeCashFlow}
                </label>
                <button
                  type="button"
                  onClick={handleSyncFreeCashFlow}
                  title="Auto-fill from Financial Health"
                  className="flex items-center gap-1 px-1.5 py-0.5 text-[10px] text-cyan-400 bg-cyan-950/40 border border-cyan-800/50 rounded hover:bg-cyan-900/50 transition-colors"
                >
                  <RefreshCw className="w-2.5 h-2.5" />
                  <span>{isBangla ? 'রেকর্ড থেকে সিঙ্ক' : 'Sync Records'}</span>
                </button>
              </div>
              <input
                id="input-cashflow"
                type="number"
                min="1000"
                step="5000"
                value={monthlyFreeCashFlow}
                onChange={(e) => setMonthlyFreeCashFlow(Math.max(1000, parseInt(e.target.value) || 1000))}
                className="w-36 px-2.5 py-1 text-right text-xs font-bold text-cyan-400 bg-slate-950 border border-slate-700 rounded-md font-tabular focus:outline-none focus:border-cyan-500"
              />
            </div>
            <p className="text-[11px] text-slate-500 font-sans">
              {isBangla
                ? `দোকান ভাড়া, মালামাল ক্রয়, স্টাফ বেতন ও ইউটিলিটি দেওয়ার পর প্রতি মাসে ব্যবসায় অবশিষ্ট উদ্বৃত্ত লাভ। (চলতি মাসের গড় নিট লাভ: ${formatTaka(metrics.netProfit, language)})`
                : `Net operating cash remaining after rent, stock inventory, payroll, and utilities. (Current Net Profit: ${formatTaka(metrics.netProfit, language)})`}
            </p>
          </div>

          {/* 6. Optional Fees & Grace Period */}
          <div className="p-3.5 rounded-xl bg-slate-950/80 border border-slate-800 space-y-3">
            <div className="text-xs font-semibold text-slate-300 flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <Info className="w-3.5 h-3.5 text-indigo-400" />
                <span>{isBangla ? 'ঐচ্ছিক ফি এবং গ্রেস পিরিয়ড (Optional Fees & Moratorium)' : 'Optional Fees & Grace Period'}</span>
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              {/* Fees */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] text-slate-400">
                  <label htmlFor="input-fee">{t.loanModule.fees}</label>
                  <button
                    type="button"
                    onClick={handleSetOnePercentFee}
                    className="text-[10px] text-emerald-400 hover:underline"
                  >
                    {isBangla ? '১% ধার্য করুন' : 'Set 1%'}
                  </button>
                </div>
                <input
                  id="input-fee"
                  type="number"
                  min="0"
                  step="1000"
                  value={processingFee}
                  onChange={(e) => setProcessingFee(Math.max(0, parseInt(e.target.value) || 0))}
                  className="w-full px-2.5 py-1 text-xs text-white bg-slate-900 border border-slate-700 rounded font-tabular focus:outline-none focus:border-indigo-500"
                />
                <span className="text-[10px] text-slate-500">
                  {isBangla ? 'ব্যাংক প্রসেসিং, সিআইবি ও ডকুমেন্টেশন চার্জ' : 'CIB fee, documentation & legal charges'}
                </span>
              </div>

              {/* Grace Period */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] text-slate-400">
                  <label htmlFor="select-grace">{t.loanModule.gracePeriod}</label>
                  <span className="text-[10px] text-indigo-300">
                    {gracePeriodMonths > 0 ? (isBangla ? `${gracePeriodMonths} মাস অবকাশ` : `${gracePeriodMonths} mo moratorium`) : (isBangla ? 'নেই' : 'None')}
                  </span>
                </div>
                <select
                  id="select-grace"
                  value={gracePeriodMonths}
                  onChange={(e) => setGracePeriodMonths(parseInt(e.target.value))}
                  className="w-full px-2.5 py-1 text-xs text-white bg-slate-900 border border-slate-700 rounded font-sans focus:outline-none focus:border-indigo-500"
                >
                  <option value={0}>{isBangla ? '০ মাস (প্রথম মাস থেকেই নিয়মিত কিস্তি)' : '0 Months (Regular EMI from M1)'}</option>
                  <option value={1}>{isBangla ? '১ মাস (শুধুমাত্র সুদ প্রদেয়)' : '1 Month (Interest-only)'}</option>
                  <option value={2}>{isBangla ? '২ মাস (শুধুমাত্র সুদ প্রদেয়)' : '2 Months (Interest-only)'}</option>
                  <option value={3}>{isBangla ? '৩ মাস (প্রজেক্ট/মেশিনারি সেটআপ)' : '3 Months (Project setup)'}</option>
                  <option value={6}>{isBangla ? '৬ মাস (দীর্ঘমেয়াদি গ্রেস পিরিয়ড)' : '6 Months (Extended grace)'}</option>
                </select>
                <span className="text-[10px] text-slate-500">
                  {isBangla ? 'গ্রেস পিরিয়ডে শুধুমাত্র মাসিক সুদ দিতে হয়' : 'During grace months, borrower pays interest only'}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Key Repayment Metrics & Loan Readiness Indicator */}
        <div className="lg:col-span-5 space-y-5">
          {/* 1. Monthly Installment & Total Debt Service Card */}
          <div className="rounded-xl bg-slate-900/60 border border-slate-800 p-5 space-y-4">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span className="font-semibold text-white uppercase tracking-wider text-[11px]">
                {t.loanModule.monthlyEmi}
              </span>
              <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 text-[10px]">
                {interestRate === 0
                  ? (isBangla ? '০% সুদমুক্ত কিস্তি' : '0% Pure Principal')
                  : (isBangla ? 'হ্রাসমান কিস্তি' : 'Reducing Balance')}
              </span>
            </div>

            <div>
              <div className="text-3xl font-extrabold text-emerald-400 tracking-tight font-tabular">
                {formatTaka(simulation.monthlyEMI, language)}
                <span className="text-xs text-slate-400 font-normal ml-1">
                  /{isBangla ? 'মাস' : 'month'}
                </span>
              </div>
              {gracePeriodMonths > 0 && (
                <p className="text-[11px] text-indigo-300 mt-1">
                  {isBangla
                    ? `* ১ম থেকে ${gracePeriodMonths} মাস পর্যন্ত কিস্তি: ${formatTaka(Math.round(loanAmount * (interestRate / 100 / 12)), language)} (গ্রেস পিরিয়ড)`
                    : `* Months 1–${gracePeriodMonths} grace installment: ${formatTaka(Math.round(loanAmount * (interestRate / 100 / 12)), language)}`}
                </p>
              )}
            </div>

            {/* Total Monthly Debt Service (New EMI + Existing Debt) */}
            <div className="p-3 rounded-lg bg-slate-950 border border-slate-800/80 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-400">{t.loanModule.totalMonthlyBurden}:</span>
                <span className="font-bold text-white font-tabular">
                  {formatTaka(simulation.totalMonthlyDebtService || simulation.monthlyEMI, language)}
                  <span className="text-[10px] text-slate-500 font-normal ml-1">/mo</span>
                </span>
              </div>
              <div className="flex items-center justify-between text-[11px] text-slate-500">
                <span>{isBangla ? 'নতুন কিস্তি:' : 'New EMI:'} {formatTaka(simulation.monthlyEMI, language)}</span>
                <span>+</span>
                <span>{isBangla ? 'বিদ্যমান কিস্তি:' : 'Existing:'} {formatTaka(existingDebt, language)}</span>
              </div>
            </div>

            {/* Repayment Burden Ratio (DBR) & Cash Cushion Bar */}
            <div className="space-y-1.5 pt-1">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-300 font-medium">{t.loanModule.repaymentBurden}:</span>
                <span
                  className={`font-bold font-tabular ${
                    dbrPercent <= 40 ? 'text-emerald-400' : dbrPercent <= 65 ? 'text-amber-400' : 'text-rose-400'
                  }`}
                >
                  {dbrPercent}%
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-slate-950 overflow-hidden">
                <div
                  className={`h-full transition-all duration-300 rounded-full ${
                    dbrPercent <= 40 ? 'bg-emerald-400' : dbrPercent <= 65 ? 'bg-amber-400' : 'bg-rose-500'
                  }`}
                  style={{ width: `${Math.min(100, Math.max(5, dbrPercent))}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[11px] text-slate-400 pt-0.5">
                <span>{t.loanModule.cushionRemaining}:</span>
                <strong className={`font-tabular ${cushion >= 0 ? 'text-emerald-300' : 'text-rose-400'}`}>
                  {formatTaka(cushion, language)}/{isBangla ? 'মাস' : 'mo'}
                </strong>
              </div>
            </div>

            {/* Total Repayment & Interest Breakdown */}
            <div className="pt-2 border-t border-slate-800 grid grid-cols-2 gap-2 text-xs">
              <div>
                <span className="text-slate-400 block text-[11px]">{t.loanModule.totalInterest}</span>
                <span className="font-bold text-amber-400 font-tabular text-sm">
                  {formatTaka(simulation.totalInterest, language)}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block text-[11px]">{t.loanModule.totalPayable}</span>
                <span className="font-bold text-white font-tabular text-sm">
                  {formatTaka(simulation.totalRepaymentWithFees || simulation.totalPayable, language)}
                </span>
                {processingFee > 0 && (
                  <span className="text-[10px] text-slate-500 block">
                    ({isBangla ? `ফি সহ: ৳${processingFee.toLocaleString()}` : `incl. fee ৳${processingFee.toLocaleString()}`})
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* 2. TRANSPARENT LOAN READINESS INDICATOR (With breakdown and score) */}
          <div className={`rounded-xl border p-5 space-y-4 ${readinessBg}`}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 shrink-0" />
                <h4 className="text-sm font-bold tracking-tight">
                  {t.loanModule.readinessTitle}
                </h4>
              </div>
              <span className="px-2.5 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-slate-950/70 border border-current">
                {simulation.readinessLevel === 'HIGH' && (isBangla ? 'উচ্চ প্রস্তুতি (HIGH)' : 'HIGH READINESS')}
                {simulation.readinessLevel === 'MODERATE' && (isBangla ? 'মধ্যম সতর্কতা (MODERATE)' : 'MODERATE READINESS')}
                {simulation.readinessLevel === 'LOW' && (isBangla ? 'ঘাটতি ঝুঁকি (STRAINED)' : 'LOW / STRAINED')}
              </span>
            </div>

            {/* Score & DSCR row */}
            <div className="grid grid-cols-2 gap-3 p-3 rounded-lg bg-slate-950/70 border border-slate-800/80">
              <div>
                <span className="text-[11px] text-slate-400 block">
                  {isBangla ? 'প্রস্তুতি স্কোর (আভ্যন্তরীণ):' : 'Indicative Score:'}
                </span>
                <span className="text-2xl font-bold font-tabular text-white">
                  {readinessScore}<span className="text-xs text-slate-400 font-normal">/100</span>
                </span>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 block">{t.loanModule.dscrLabel}:</span>
                <span className="text-2xl font-bold font-tabular text-white">
                  {simulation.dscr}x
                </span>
              </div>
            </div>

            {/* Factors Breakdown Checklist */}
            <div className="space-y-2 pt-1 font-sans">
              <p className="text-[11px] font-semibold text-slate-300">
                {isBangla ? '📊 আর্থিক রেকর্ড ও ইনপুটভিত্তিক স্বচ্ছ মূল্যায়ন ফ্যাক্টরসমূহ:' : '📊 Transparent Evaluation Factors:'}
              </p>
              <div className="space-y-1.5 text-xs">
                {simulation.readinessFactors &&
                  simulation.readinessFactors.map((f, idx) => (
                    <div
                      key={idx}
                      className="p-2 rounded bg-slate-950/50 border border-slate-800/60 flex items-start gap-2"
                    >
                      {f.status === 'SAFE' ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                      ) : f.status === 'CAUTION' ? (
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                      ) : (
                        <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0 mt-0.5" />
                      )}
                      <div>
                        <span className="font-semibold text-slate-200">
                          {isBangla ? f.factorBn : f.factor}:{' '}
                        </span>
                        <span className="text-slate-300 text-[11px] leading-relaxed">
                          {isBangla ? f.detailBn : f.detail}
                        </span>
                      </div>
                    </div>
                  ))}
              </div>
            </div>

            {/* Max Safe Borrowing Capacity Guide */}
            <div className="p-2.5 rounded bg-slate-950/70 border border-slate-800 text-[11px] text-slate-300 leading-relaxed">
              <strong className="text-white block mb-0.5">
                {isBangla ? '🛡️ নিরাপদ সর্বোচ্চ ঋণ গ্রহণের সীমা (Safe Cap):' : '🛡️ Recommended Maximum Safe Borrowing:'}
              </strong>
              {isBangla
                ? `বর্তমান আর্থিক তথ্যানুযায়ী আপনার ব্যবসার নিরাপদ সর্বোচ্চ কিস্তি ৳${simulation.maxSafeEmi.toLocaleString()}/মাস (সর্বোচ্চ নিরাপদ ঋণ: ৳${simulation.maxSafeLoan.toLocaleString()})।`
                : `Based on your cash surplus, your maximum safe EMI is ৳${simulation.maxSafeEmi.toLocaleString()}/mo (Max safe principal: ৳${simulation.maxSafeLoan.toLocaleString()}).`}
            </div>
          </div>
        </div>
      </div>

      {/* 4. ADJUSTABLE SCENARIOS MATRIX */}
      <div className="rounded-xl bg-slate-900/60 border border-slate-800 p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-800">
          <div>
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <Layers className="w-4 h-4 text-emerald-400" />
              <span>{t.loanModule.scenariosTitle}</span>
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              {isBangla
                ? 'সুদের হার বৃদ্ধি, মেয়াদ পরিবর্তন ও শূন্য-সুদের প্রভাব এক নজরে তুলনা করুন'
                : 'Compare rate hikes, tenure adjustments, and zero-interest facilities side-by-side'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-3">
          {simulation.scenarios &&
            simulation.scenarios.map((sc) => {
              const isSelected = selectedScenarioTab === sc.id;
              const isSafe = sc.readinessLevel === 'HIGH';
              const isCaution = sc.readinessLevel === 'MODERATE';

              return (
                <div
                  key={sc.id}
                  className={`p-3.5 rounded-xl border flex flex-col justify-between transition-all ${
                    isSelected
                      ? 'bg-slate-800/80 border-emerald-500 shadow-lg'
                      : 'bg-slate-950/60 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-white">
                        {isBangla ? sc.nameBn : sc.name}
                      </span>
                      <span
                        className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${
                          isSafe
                            ? 'bg-emerald-950 text-emerald-300 border border-emerald-800'
                            : isCaution
                            ? 'bg-amber-950 text-amber-300 border border-amber-800'
                            : 'bg-rose-950 text-rose-300 border border-rose-800'
                        }`}
                      >
                        {sc.readinessLevel}
                      </span>
                    </div>

                    <p className="text-[10px] text-slate-400 leading-snug">
                      {isBangla ? sc.descriptionBn : sc.description}
                    </p>

                    <div className="pt-2 border-t border-slate-800/80 space-y-1.5 text-xs font-tabular">
                      <div className="flex justify-between">
                        <span className="text-slate-400 text-[11px]">{isBangla ? 'মাসিক কিস্তি:' : 'Monthly EMI:'}</span>
                        <strong className="text-white">{formatTaka(sc.monthlyInstallment, language)}</strong>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400 text-[11px]">{isBangla ? 'ঋণভার (DBR):' : 'Debt Burden:'}</span>
                        <span className={sc.debtBurdenRatioPercent <= 45 ? 'text-emerald-400' : 'text-amber-400'}>
                          {sc.debtBurdenRatioPercent}%
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400 text-[11px]">{isBangla ? 'মোট সুদ:' : 'Total Interest:'}</span>
                        <span className="text-amber-300">{formatTaka(sc.totalInterest, language)}</span>
                      </div>
                      {sc.savingsOrCostVsBase !== 0 && (
                        <div className="flex justify-between text-[10px] pt-1 border-t border-slate-800/60">
                          <span className="text-slate-500">{isBangla ? 'সুদের পার্থক্য:' : 'Variance vs Base:'}</span>
                          <span className={sc.savingsOrCostVsBase < 0 ? 'text-emerald-400 font-bold' : 'text-rose-400'}>
                            {sc.savingsOrCostVsBase < 0 ? '-' : '+'}
                            {formatTaka(Math.abs(sc.savingsOrCostVsBase), language)}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleApplyScenario(sc)}
                    className="mt-3 w-full py-1.5 text-center text-[11px] font-semibold text-slate-200 bg-slate-800 hover:bg-emerald-500 hover:text-slate-950 rounded transition-colors"
                  >
                    {isBangla ? 'ক্যালকুলেটরে প্রয়োগ করুন' : 'Apply to Calculator'}
                  </button>
                </div>
              );
            })}
        </div>
      </div>

      {/* 5. MONTHLY REPAYMENT & AMORTIZATION SCHEDULE TABLE */}
      {simulation.schedule && simulation.schedule.length > 0 && (
        <div className="rounded-xl bg-slate-900/60 border border-slate-800 p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-slate-800">
            <div>
              <div className="flex items-center gap-2">
                <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
                <h3 className="text-sm font-bold text-white font-sans">
                  {t.loanModule.scheduleTitle}
                </h3>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                {isBangla
                  ? `${simulation.tenureMonths} মাসের প্রতি কিস্তিতে আসল, সুদ এবং অবশিষ্ট স্থিতির সুনির্দিষ্ট হিসাব`
                  : `Month-by-month reducing-balance schedule across ${simulation.tenureMonths} months`}
              </p>
            </div>

            <div className="flex items-center gap-2 self-start sm:self-center">
              <button
                type="button"
                onClick={handleExportScheduleCsv}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-300 bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors border border-slate-700"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{isBangla ? 'সিএসভি ডাউনলোড' : 'Export CSV'}</span>
              </button>
              <button
                type="button"
                onClick={() => setShowFullSchedule(!showFullSchedule)}
                className="px-3 py-1.5 text-xs font-semibold text-emerald-400 bg-emerald-950/40 hover:bg-emerald-900/40 rounded-lg transition-colors border border-emerald-800/50"
              >
                {showFullSchedule
                  ? (isBangla ? 'প্রথম ১২ মাস দেখান' : 'Show First 12 Months')
                  : (isBangla ? `পুরো ${simulation.tenureMonths} মাস দেখান` : `View All ${simulation.tenureMonths} Months`)}
              </button>
            </div>
          </div>

          {/* Schedule Table */}
          <div className="overflow-x-auto max-h-96 overflow-y-auto rounded-lg border border-slate-800">
            <table className="w-full text-left text-xs text-slate-300 font-tabular">
              <thead className="bg-slate-950 text-slate-400 border-b border-slate-800 sticky top-0 uppercase text-[11px] tracking-wider font-semibold z-10">
                <tr>
                  <th className="py-2.5 px-3">{isBangla ? 'মাস (Month)' : 'Month'}</th>
                  <th className="py-2.5 px-3 text-right">{isBangla ? 'শুরুর স্থিতি' : 'Beginning'}</th>
                  <th className="py-2.5 px-3 text-right">{isBangla ? 'কিস্তি (Installment)' : 'Installment'}</th>
                  <th className="py-2.5 px-3 text-right text-emerald-400">{isBangla ? 'আসল পরিশোধ' : 'Principal'}</th>
                  <th className="py-2.5 px-3 text-right text-amber-400">{isBangla ? 'সুদ' : 'Interest'}</th>
                  <th className="py-2.5 px-3 text-right">{isBangla ? 'সমাপ্তি স্থিতি' : 'Ending Balance'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 bg-slate-900/40">
                {(showFullSchedule ? simulation.schedule : simulation.schedule.slice(0, 12)).map((row) => (
                  <tr key={row.month} className="hover:bg-slate-800/30 transition-colors">
                    <td className="py-2 px-3 font-medium text-white flex items-center gap-1.5">
                      <span>{isBangla ? `মাস ${row.month}` : `Month ${row.month}`}</span>
                      {row.isGracePeriod && (
                        <span className="px-1.5 py-0.2 text-[9px] font-semibold bg-indigo-950 text-indigo-300 border border-indigo-800 rounded">
                          {isBangla ? 'গ্রেস' : 'Grace'}
                        </span>
                      )}
                    </td>
                    <td className="py-2 px-3 text-right text-slate-400">{formatTaka(row.beginningBalance, language)}</td>
                    <td className="py-2 px-3 text-right font-bold text-white">{formatTaka(row.emi, language)}</td>
                    <td className="py-2 px-3 text-right text-emerald-400 font-medium">
                      {formatTaka(row.principalPayment, language)}
                    </td>
                    <td className="py-2 px-3 text-right text-amber-400 font-medium">
                      {formatTaka(row.interestPayment, language)}
                    </td>
                    <td className="py-2 px-3 text-right text-slate-300 font-medium">
                      {formatTaka(row.endingBalance, language)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {!showFullSchedule && simulation.schedule.length > 12 && (
            <div className="text-center pt-1">
              <button
                type="button"
                onClick={() => setShowFullSchedule(true)}
                className="text-xs text-slate-400 hover:text-emerald-400 font-sans transition-colors underline"
              >
                {isBangla
                  ? `আরও ${simulation.schedule.length - 12}টি কিস্তির সারি দেখতে ক্লিক করুন`
                  : `Click to view remaining ${simulation.schedule.length - 12} months of repayment schedule`}
              </button>
            </div>
          )}
        </div>
      )}

      {/* 6. AI Virtual CFO Advisory Output */}
      {aiReport && (
        <div className="rounded-xl bg-slate-900/80 border border-slate-800 p-6 space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-800">
            <Sparkles className="w-5 h-5 text-emerald-400" />
            <h3 className="text-base font-bold text-white font-sans">
              {isBangla ? 'এআই ভার্চুয়াল সিএফও: ঋণ বিশ্লেষণ ও পরামর্শ' : 'Virtual CFO Loan Assessment'}
            </h3>
          </div>
          <div className="prose prose-invert prose-sm max-w-none bg-slate-950 p-5 rounded-xl border border-slate-800/80 leading-relaxed font-sans text-slate-200">
            <ReactMarkdown remarkPlugins={[remarkGfm]}>
              {aiReport}
            </ReactMarkdown>
          </div>
        </div>
      )}
    </div>
  );
}
