'use client';

import React, { useState, useMemo } from 'react';
import {
  Transaction,
  BusinessProfile,
  FinancialHealthMetrics,
  ExpenseCategory,
  BudgetAlertItem,
  ExpenseAnomaly,
  CostSavingRecommendation,
} from '@/lib/types';
import { Language, DICTIONARY, formatTaka, formatDateBD } from '@/lib/i18n';
import {
  calculateBudgetUtilization,
  identifyUnusuallyHighExpenses,
  generateCostSavingRecommendations,
} from '@/lib/finance-engine';
import { DEFAULT_BUDGET_LIMITS } from '@/services/storage-service';
import {
  Target,
  Plus,
  AlertTriangle,
  CheckCircle2,
  TrendingDown,
  Sparkles,
  PieChart,
  Edit2,
  X,
  ArrowUpRight,
  ArrowDownRight,
  ShieldAlert,
  SlidersHorizontal,
  Flame,
  Check,
  RotateCcw,
  BellRing,
  HelpCircle,
  Filter,
  DollarSign,
  Calendar,
} from 'lucide-react';

interface BudgetsViewProps {
  transactions: Transaction[];
  profile: BusinessProfile;
  metrics: FinancialHealthMetrics;
  language: Language;
  budgetLimits?: Record<string, number>;
  onUpdateBudgetLimits?: (limits: Record<string, number>) => void;
  recommendationStatuses?: Record<string, 'active' | 'completed' | 'dismissed'>;
  onUpdateRecommendationStatus?: (
    id: string,
    status: 'active' | 'completed' | 'dismissed'
  ) => void;
  onOpenCopilotWithPrompt: (prompt: string, analysisType?: string) => void;
}

export function BudgetsView({
  transactions,
  profile,
  metrics,
  language,
  budgetLimits: externalBudgetLimits,
  onUpdateBudgetLimits,
  recommendationStatuses: externalRecStatuses,
  onUpdateRecommendationStatus,
  onOpenCopilotWithPrompt,
}: BudgetsViewProps) {
  const t = DICTIONARY[language];
  const isBangla = language === 'bn';

  // Sub-tabs
  const [activeTab, setActiveTab] = useState<'comparison' | 'alerts' | 'anomalies' | 'savings'>('comparison');

  // Month selector
  // Detect available transaction months, defaulting to current transaction month (e.g. '2026-10')
  const availableMonths = useMemo(() => {
    const set = new Set<string>();
    transactions.forEach((tx) => {
      if (tx.date && tx.date.length >= 7) {
        set.add(tx.date.slice(0, 7));
      }
    });
    const arr = Array.from(set).sort().reverse();
    if (arr.length === 0) {
      arr.push(new Date().toISOString().slice(0, 7));
    }
    return arr;
  }, [transactions]);

  const [selectedMonth, setSelectedMonth] = useState<string>(() => {
    return availableMonths[0] || '2026-10';
  });

  // Calculate previous month relative to selectedMonth
  const previousMonth = useMemo(() => {
    if (!selectedMonth) return undefined;
    const [yrStr, moStr] = selectedMonth.split('-');
    let yr = parseInt(yrStr, 10);
    let mo = parseInt(moStr, 10);
    if (isNaN(yr) || isNaN(mo)) return undefined;
    mo -= 1;
    if (mo === 0) {
      mo = 12;
      yr -= 1;
    }
    return `${yr}-${String(mo).padStart(2, '0')}`;
  }, [selectedMonth]);

  // Local state fallbacks if parent does not provide props
  const [internalLimits, setInternalLimits] = useState<Record<string, number>>(DEFAULT_BUDGET_LIMITS);
  const activeLimits = externalBudgetLimits || internalLimits;

  const [internalRecStatuses, setInternalRecStatuses] = useState<
    Record<string, 'active' | 'completed' | 'dismissed'>
  >({});
  const activeRecStatuses = externalRecStatuses || internalRecStatuses;

  // Edit limit modal state
  const [editingCategory, setEditingCategory] = useState<string | null>(null);
  const [editLimitInput, setEditLimitInput] = useState<string>('');

  // Add custom category budget modal
  const [isAddBudgetOpen, setIsAddBudgetOpen] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState<string>('');
  const [newCategoryLimit, setNewCategoryLimit] = useState<string>('');

  // Calculate budget utilization for selected month with MoM changes
  const budgetSummary = useMemo(() => {
    return calculateBudgetUtilization(activeLimits, transactions, {
      currentMonth: selectedMonth,
      previousMonth: previousMonth,
    });
  }, [activeLimits, transactions, selectedMonth, previousMonth]);

  const totalMonthlyBudget = budgetSummary.totalBudget;
  const totalActualSpent = budgetSummary.totalSpent;
  const overallSpentPercent = budgetSummary.overallUtilizationPercent;
  const remainingTotal = budgetSummary.remainingBudget;

  // In-app alerts triggered at 70%, 90%, 100%
  const inAppAlerts = budgetSummary.alerts || [];

  // Identify unusually high expenses only when supported by transaction data
  const dataAnomalies = useMemo(() => {
    return identifyUnusuallyHighExpenses(transactions, activeLimits, selectedMonth);
  }, [transactions, activeLimits, selectedMonth]);

  // Generate practical cost-saving suggestions
  const rawRecommendations = useMemo(() => {
    return generateCostSavingRecommendations(budgetSummary, transactions);
  }, [budgetSummary, transactions]);

  // Merge with user dismissal / completion status
  const recommendations = useMemo(() => {
    return rawRecommendations.map((rec) => {
      const userStatus = activeRecStatuses[rec.id];
      return {
        ...rec,
        status: userStatus || rec.status,
      };
    });
  }, [rawRecommendations, activeRecStatuses]);

  // Active savings potential
  const activeSavingsTotal = useMemo(() => {
    return recommendations
      .filter((r) => r.status === 'active')
      .reduce((sum, r) => sum + r.potentialMonthlySavings, 0);
  }, [recommendations]);

  // Handlers
  const handleOpenEdit = (cat: string) => {
    setEditingCategory(cat);
    setEditLimitInput(activeLimits[cat]?.toString() || '10000');
  };

  const handleSaveLimit = () => {
    if (!editingCategory) return;
    const val = parseFloat(editLimitInput);
    if (!isNaN(val) && val >= 0) {
      const updated = {
        ...activeLimits,
        [editingCategory]: val,
      };
      if (onUpdateBudgetLimits) {
        onUpdateBudgetLimits(updated);
      } else {
        setInternalLimits(updated);
      }
    }
    setEditingCategory(null);
  };

  const handleAddCategoryBudget = () => {
    const trimmed = newCategoryName.trim();
    const val = parseFloat(newCategoryLimit);
    if (!trimmed || isNaN(val) || val < 0) return;

    const updated = {
      ...activeLimits,
      [trimmed]: val,
    };
    if (onUpdateBudgetLimits) {
      onUpdateBudgetLimits(updated);
    } else {
      setInternalLimits(updated);
    }
    setNewCategoryName('');
    setNewCategoryLimit('');
    setIsAddBudgetOpen(false);
  };

  const handleResetDefaults = () => {
    if (onUpdateBudgetLimits) {
      onUpdateBudgetLimits({ ...DEFAULT_BUDGET_LIMITS });
    } else {
      setInternalLimits({ ...DEFAULT_BUDGET_LIMITS });
    }
  };

  const handleSetRecStatus = (
    recId: string,
    status: 'active' | 'completed' | 'dismissed'
  ) => {
    if (onUpdateRecommendationStatus) {
      onUpdateRecommendationStatus(recId, status);
    } else {
      setInternalRecStatuses((prev) => ({ ...prev, [recId]: status }));
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. Header Banner & Month Selector */}
      <div className="p-5 rounded-2xl bg-[#0C1527] border border-[#1E3A5F]/45 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Target className="w-5 h-5 text-teal-400" />
            <h2 className="text-lg font-bold text-white tracking-tight">
              {isBangla ? 'বাজেট ও খরচ নিয়ন্ত্রণ (Budgets & Spending Limits)' : 'Budgets & Expense Controls'}
            </h2>
          </div>
          <p className="text-xs text-slate-400 mt-1 max-w-xl">
            {isBangla
              ? 'মাসিক পরিকল্পিত ব্যয়ের সাথে প্রকৃত খরচের তুলনা, ৭০%/৯০%/১০০% থ্রেশহোল্ড অ্যালার্ট ও তথ্যভিত্তিক সাশ্রয়ী পরামর্শ।'
              : 'Compare planned budget vs actual spending, trigger 70%/90%/100% threshold alerts, and act on data-backed cost savings.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {/* Month Selector */}
          <div className="flex items-center gap-1.5 bg-[#08101E] border border-[#1E3A5F] px-2.5 py-1.5 rounded-lg text-xs">
            <Calendar className="w-3.5 h-3.5 text-teal-400" />
            <span className="text-slate-400 font-sans">{isBangla ? 'মাস:' : 'Month:'}</span>
            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="bg-transparent text-white font-medium focus:outline-none cursor-pointer"
            >
              {availableMonths.map((m) => (
                <option key={m} value={m} className="bg-[#091122] text-white">
                  {m} {previousMonth && m === selectedMonth ? `(${isBangla ? 'চলতি' : 'Selected'})` : ''}
                </option>
              ))}
            </select>
          </div>

          <button
            onClick={() => setIsAddBudgetOpen(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-200 bg-[#111D35] hover:bg-[#152542] border border-[#1E3A5F] rounded-lg transition-colors"
          >
            <Plus className="w-3.5 h-3.5 text-teal-400" />
            <span>{isBangla ? '+ নতুন খাত' : '+ Add Category'}</span>
          </button>

          <button
            onClick={() =>
              onOpenCopilotWithPrompt(
                isBangla
                  ? `আমাদের ${selectedMonth} মাসের বাজেট ও খরচ অডিট করে কোন কোন খাতে সাশ্রয় করা সম্ভব তার বিস্তারিত সুপারিশ দিন।`
                  : `Audit our ${selectedMonth} budget allocations and recommend practical cost reduction strategies.`,
                'budget_audit'
              )
            }
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-950 bg-teal-400 hover:bg-teal-300 rounded-lg transition-colors shadow-sm"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{isBangla ? 'এআই বাজেট অডিট' : 'AI Budget Audit'}</span>
          </button>
        </div>
      </div>

      {/* 2. Top Summary KPI Cards (Planned vs Actual, Remaining, Consumed %) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 font-tabular">
        {/* Planned Budget */}
        <div className="p-4 rounded-xl bg-[#0C1527] border border-[#1E3A5F]/40 space-y-1">
          <div className="flex items-center justify-between text-xs text-slate-400 font-sans">
            <span>{isBangla ? 'মোট পরিকল্পিত বাজেট' : 'Planned Monthly Budget'}</span>
            <Target className="w-3.5 h-3.5 text-teal-400" />
          </div>
          <div className="text-2xl font-bold text-white">
            {formatTaka(totalMonthlyBudget, language)}
          </div>
          <div className="text-[11px] text-slate-400 font-sans">
            {Object.keys(activeLimits).length} {isBangla ? 'টি খাতে নির্ধারিত সীমা' : 'categories allocated'}
          </div>
        </div>

        {/* Actual Spending */}
        <div className="p-4 rounded-xl bg-[#0C1527] border border-[#1E3A5F]/40 space-y-1">
          <div className="flex items-center justify-between text-xs text-slate-400 font-sans">
            <span>{isBangla ? 'প্রকৃত খরচ (Actual Spent)' : 'Actual Spending'}</span>
            <TrendingDown className="w-3.5 h-3.5 text-amber-400" />
          </div>
          <div className="text-2xl font-bold text-amber-300">
            {formatTaka(totalActualSpent, language)}
          </div>
          <div className="text-[11px] text-slate-400 font-sans">
            {isBangla ? `${selectedMonth} মাসে মোট আউটফ্লো` : `Ledger outflows in ${selectedMonth}`}
          </div>
        </div>

        {/* Remaining Budget Cushion */}
        <div className="p-4 rounded-xl bg-[#0C1527] border border-[#1E3A5F]/40 space-y-1">
          <div className="flex items-center justify-between text-xs text-slate-400 font-sans">
            <span>{isBangla ? 'অবশিষ্ট বাজেট কুশন' : 'Remaining Budget'}</span>
            <CheckCircle2 className="w-3.5 h-3.5 text-teal-400" />
          </div>
          <div
            className={`text-2xl font-bold ${
              remainingTotal >= 0 ? 'text-teal-400' : 'text-rose-400'
            }`}
          >
            {formatTaka(Math.abs(remainingTotal), language)}
          </div>
          <div className="text-[11px] font-sans">
            {remainingTotal >= 0 ? (
              <span className="text-teal-400 font-semibold">
                🟢 {isBangla ? 'বাজেট সীমার মধ্যে রয়েছে' : 'Cushion available'}
              </span>
            ) : (
              <span className="text-rose-400 font-semibold">
                🔴 {isBangla ? 'বাজেট সীমা ছাড়িয়ে গেছে!' : 'Deficit / Over budget!'}
              </span>
            )}
          </div>
        </div>

        {/* Percentage Consumed & Trigger Status */}
        <div className="p-4 rounded-xl bg-[#0C1527] border border-[#1E3A5F]/40 space-y-1">
          <div className="flex items-center justify-between text-xs text-slate-400 font-sans">
            <span>{isBangla ? 'বাজেট ব্যবহৃত (%)' : 'Percentage Consumed'}</span>
            <PieChart className="w-3.5 h-3.5 text-sky-400" />
          </div>
          <div
            className={`text-2xl font-bold ${
              overallSpentPercent >= 100
                ? 'text-rose-400'
                : overallSpentPercent >= 90
                ? 'text-amber-400'
                : overallSpentPercent >= 70
                ? 'text-yellow-300'
                : 'text-teal-300'
            }`}
          >
            {overallSpentPercent}%
          </div>
          <div className="text-[11px] text-slate-400 font-sans">
            {inAppAlerts.length > 0 ? (
              <span className="text-rose-400 font-semibold">
                ⚠️ {inAppAlerts.length} {isBangla ? 'টি সতর্কতা সক্রিয়' : 'alerts triggered'}
              </span>
            ) : (
              <span className="text-teal-400 font-semibold">
                ✓ {isBangla ? 'সকল খাত স্বাভাবিক' : 'All categories normal'}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* 3. Sub-Navigation Tabs */}
      <div className="flex items-center gap-2 border-b border-[#1E3A5F]/40 pb-2 overflow-x-auto">
        <button
          onClick={() => setActiveTab('comparison')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
            activeTab === 'comparison'
              ? 'bg-teal-500/20 text-teal-300 border border-teal-500/40'
              : 'text-slate-400 hover:text-white hover:bg-[#111D35]'
          }`}
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
          <span>{isBangla ? 'খাতভিত্তিক তুলনা ও MoM' : 'Planned vs Actual & MoM'}</span>
          <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-slate-800 text-slate-300">
            {Object.keys(activeLimits).length}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('alerts')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
            activeTab === 'alerts'
              ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
              : 'text-slate-400 hover:text-white hover:bg-[#111D35]'
          }`}
        >
          <BellRing className="w-3.5 h-3.5" />
          <span>{isBangla ? 'ইন-অ্যাপ অ্যালার্ট (৭০%/৯০%/১০০%)' : 'In-App Alerts (70/90/100%)'}</span>
          {inAppAlerts.length > 0 && (
            <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-rose-500/30 text-rose-300 font-bold font-tabular">
              {inAppAlerts.length}
            </span>
          )}
        </button>

        <button
          onClick={() => setActiveTab('anomalies')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
            activeTab === 'anomalies'
              ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
              : 'text-slate-400 hover:text-white hover:bg-[#111D35]'
          }`}
        >
          <ShieldAlert className="w-3.5 h-3.5" />
          <span>{isBangla ? 'অস্বাভাবিক লেনদেন সনাক্ত' : 'Unusually High Expenses'}</span>
          {dataAnomalies.length > 0 && (
            <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-amber-500/30 text-amber-300 font-bold font-tabular">
              {dataAnomalies.length}
            </span>
          )}
        </button>

        <button
          onClick={() => setActiveTab('savings')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
            activeTab === 'savings'
              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
              : 'text-slate-400 hover:text-white hover:bg-[#111D35]'
          }`}
        >
          <Flame className="w-3.5 h-3.5" />
          <span>{isBangla ? 'সাশ্রয়ী পরামর্শ (Cost Savings)' : 'Actionable Cost Savings'}</span>
          {activeSavingsTotal > 0 && (
            <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-emerald-500/30 text-emerald-300 font-bold font-tabular">
              ৳{activeSavingsTotal.toLocaleString()}
            </span>
          )}
        </button>
      </div>

      {/* 4. TAB CONTENT 1: Planned vs Actual & MoM Table/Cards */}
      {activeTab === 'comparison' && (
        <div className="space-y-4">
          <div className="p-5 rounded-2xl bg-[#0C1527] border border-[#1E3A5F]/45 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#15233E]">
              <div>
                <h3 className="text-sm font-bold text-white">
                  {isBangla ? 'পরিকল্পিত বাজেট বনাম প্রকৃত খরচ ও মাস-ভিত্তিক পরিবর্তন' : 'Budget vs Actual & Month-over-Month Trends'}
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  {isBangla
                    ? 'প্রতিটি খাতের বাজেট সীমা, খরচ, অবশিষ্ট টাকা, শতকরা ব্যবহার এবং গত মাসের সাথে তুলনা (MoM)।'
                    : 'Track budget amount, actual spending, remaining buffer, percentage consumed, and MoM delta.'}
                </p>
              </div>

              <button
                onClick={handleResetDefaults}
                className="flex items-center gap-1 text-xs text-slate-400 hover:text-slate-200 transition-colors shrink-0"
                title="Reset to Bangladesh SME benchmarks"
              >
                <RotateCcw className="w-3 h-3" />
                <span>{isBangla ? 'ডিফল্ট মান ফিরিয়ে নিন' : 'Reset Defaults'}</span>
              </button>
            </div>

            {/* Desktop Table View */}
            <div className="hidden lg:block overflow-x-auto">
              <table className="w-full text-xs font-tabular">
                <thead>
                  <tr className="border-b border-[#15233E] text-slate-400 font-sans text-left">
                    <th className="py-2.5 px-3">{isBangla ? 'ব্যয়ের খাত' : 'Expense Category'}</th>
                    <th className="py-2.5 px-3 text-right">{isBangla ? 'বাজেট সীমা' : 'Budget Amount'}</th>
                    <th className="py-2.5 px-3 text-right">{isBangla ? 'প্রকৃত খরচ' : 'Actual Spent'}</th>
                    <th className="py-2.5 px-3 text-right">{isBangla ? 'অবশিষ্ট কুশন' : 'Remaining Cushion'}</th>
                    <th className="py-2.5 px-3 w-40 text-center">{isBangla ? 'শতকরা ব্যবহার' : '% Consumed'}</th>
                    <th className="py-2.5 px-3 text-right">{isBangla ? 'MoM পরিবর্তন' : 'MoM Change'}</th>
                    <th className="py-2.5 px-3 text-center">{isBangla ? 'স্ট্যাটাস' : 'Status'}</th>
                    <th className="py-2.5 px-3 text-right">{isBangla ? 'অ্যাকশন' : 'Action'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#132240]">
                  {Object.entries(activeLimits).map(([category, limit]) => {
                    const catData = budgetSummary.categoryBreakdown[category];
                    const spent = catData?.spent || 0;
                    const remaining = catData?.remaining ?? (limit - spent);
                    const percent = catData?.utilizationPercent || 0;
                    const momAmount = catData?.momChangeAmount || 0;
                    const momPercent = catData?.momChangePercent || 0;
                    const prevSpent = catData?.prevMonthSpent || 0;
                    const alertLvl = catData?.alertLevel || 'none';

                    const isBreached = percent > 100;
                    const isWarning = percent >= 90;
                    const isCaution = percent >= 70;

                    return (
                      <tr key={category} className="hover:bg-[#0A1325]/70 transition-colors">
                        <td className="py-3 px-3 font-sans font-medium text-white">
                          <div className="flex items-center gap-2">
                            <span>{category}</span>
                          </div>
                        </td>
                        <td className="py-3 px-3 text-right text-slate-200 font-semibold">
                          {formatTaka(limit, language)}
                        </td>
                        <td className="py-3 px-3 text-right text-amber-300 font-bold">
                          {formatTaka(spent, language)}
                        </td>
                        <td className="py-3 px-3 text-right">
                          <span
                            className={`font-semibold ${
                              remaining >= 0 ? 'text-teal-400' : 'text-rose-400'
                            }`}
                          >
                            {remaining < 0 ? '-' : ''}
                            {formatTaka(Math.abs(remaining), language)}
                          </span>
                        </td>
                        <td className="py-3 px-3">
                          <div className="space-y-1">
                            <div className="flex items-center justify-between text-[10px] text-slate-400 font-sans">
                              <span>{percent}%</span>
                              <span>{limit > 0 ? formatTaka(limit, language) : '৳0'}</span>
                            </div>
                            <div className="h-1.5 w-full bg-[#060B18] rounded-full overflow-hidden">
                              <div
                                style={{ width: `${Math.min(100, percent)}%` }}
                                className={`h-full rounded-full transition-all ${
                                  isBreached
                                    ? 'bg-rose-500'
                                    : isWarning
                                    ? 'bg-amber-400'
                                    : isCaution
                                    ? 'bg-yellow-400'
                                    : 'bg-teal-400'
                                }`}
                              />
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-3 text-right font-sans">
                          {prevSpent > 0 ? (
                            <div className="inline-flex items-center gap-0.5">
                              {momAmount > 0 ? (
                                <span className="inline-flex items-center text-rose-400 font-tabular font-semibold">
                                  <ArrowUpRight className="w-3 h-3" />
                                  +{momPercent}%
                                </span>
                              ) : momAmount < 0 ? (
                                <span className="inline-flex items-center text-teal-400 font-tabular font-semibold">
                                  <ArrowDownRight className="w-3 h-3" />
                                  {momPercent}%
                                </span>
                              ) : (
                                <span className="text-slate-400 font-tabular">0%</span>
                              )}
                              <span className="text-[10px] text-slate-500 block">
                                (গত: {formatTaka(prevSpent, language)})
                              </span>
                            </div>
                          ) : (
                            <span className="text-slate-500 text-[11px]">—</span>
                          )}
                        </td>
                        <td className="py-3 px-3 text-center">
                          {isBreached ? (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300 border border-rose-500/30">
                              🔴 {isBangla ? '১০০% অতিক্রান্ত' : '100% Breached'}
                            </span>
                          ) : isWarning ? (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30">
                              🟠 {isBangla ? '৯০% সতর্কবার্তা' : '90% Warning'}
                            </span>
                          ) : isCaution ? (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-yellow-500/20 text-yellow-300 border border-yellow-500/30">
                              🟡 {isBangla ? '৭০% সতর্কতা' : '70% Caution'}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-teal-500/20 text-teal-300 border border-teal-500/30">
                              🟢 {isBangla ? 'সীমার মধ্যে' : 'On Track'}
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-3 text-right">
                          <button
                            onClick={() => handleOpenEdit(category)}
                            className="p-1 rounded text-slate-400 hover:text-white hover:bg-[#132240] transition-colors"
                            title={isBangla ? 'বাজেট সীমা পরিবর্তন' : 'Edit Limit'}
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile / Tablet Cards View */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:hidden gap-3 font-tabular">
              {Object.entries(activeLimits).map(([category, limit]) => {
                const catData = budgetSummary.categoryBreakdown[category];
                const spent = catData?.spent || 0;
                const remaining = catData?.remaining ?? (limit - spent);
                const percent = catData?.utilizationPercent || 0;
                const momAmount = catData?.momChangeAmount || 0;
                const momPercent = catData?.momChangePercent || 0;
                const prevSpent = catData?.prevMonthSpent || 0;

                const isBreached = percent > 100;
                const isWarning = percent >= 90;
                const isCaution = percent >= 70;

                return (
                  <div
                    key={category}
                    className="p-4 rounded-xl bg-[#091122] border border-[#15233E] hover:border-teal-500/40 transition-colors space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="font-sans">
                        <span className="font-bold text-white text-xs block">{category}</span>
                        <span className="text-[11px] text-slate-400">
                          {isBangla ? 'বাজেট সীমা:' : 'Limit:'} {formatTaka(limit, language)}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {isBreached ? (
                          <span className="inline-flex items-center text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300 border border-rose-500/30">
                            🔴 100%
                          </span>
                        ) : isWarning ? (
                          <span className="inline-flex items-center text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30">
                            🟠 90%
                          </span>
                        ) : isCaution ? (
                          <span className="inline-flex items-center text-[10px] font-bold px-2 py-0.5 rounded-full bg-yellow-500/20 text-yellow-300 border border-yellow-500/30">
                            🟡 70%
                          </span>
                        ) : (
                          <span className="inline-flex items-center text-[10px] font-bold px-2 py-0.5 rounded-full bg-teal-500/20 text-teal-300 border border-teal-500/30">
                            🟢 OK
                          </span>
                        )}

                        <button
                          onClick={() => handleOpenEdit(category)}
                          className="p-1 rounded text-slate-400 hover:text-white hover:bg-[#132240]"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Progress Bar */}
                    <div className="space-y-1">
                      <div className="h-2 w-full bg-[#060B18] rounded-full overflow-hidden p-0.5">
                        <div
                          style={{ width: `${Math.min(100, percent)}%` }}
                          className={`h-full rounded-full transition-all ${
                            isBreached
                              ? 'bg-rose-500'
                              : isWarning
                              ? 'bg-amber-400'
                              : isCaution
                              ? 'bg-yellow-400'
                              : 'bg-teal-400'
                          }`}
                        />
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-slate-400 font-sans">
                        <span>
                          {isBangla ? 'ব্যয়:' : 'Spent:'}{' '}
                          <strong className="text-white font-tabular">{formatTaka(spent, language)}</strong>
                        </span>
                        <span>
                          {isBangla ? 'বাকি:' : 'Rem:'}{' '}
                          <strong
                            className={`font-tabular ${
                              remaining >= 0 ? 'text-teal-400' : 'text-rose-400'
                            }`}
                          >
                            {formatTaka(Math.abs(remaining), language)}
                          </strong>
                        </span>
                        <span className="font-tabular font-semibold text-slate-300">{percent}%</span>
                      </div>
                    </div>

                    {/* MoM Note if available */}
                    {prevSpent > 0 && (
                      <div className="text-[10px] text-slate-400 flex items-center justify-between pt-1 border-t border-[#132240] font-sans">
                        <span>{isBangla ? 'গত মাসের খরচ:' : 'Prev Month:'} {formatTaka(prevSpent, language)}</span>
                        <span
                          className={`font-tabular font-bold ${
                            momAmount > 0 ? 'text-rose-400' : 'text-teal-400'
                          }`}
                        >
                          {momAmount > 0 ? `+${momPercent}% MoM` : `${momPercent}% MoM`}
                        </span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* 5. TAB CONTENT 2: In-App Alerts (70%, 90%, 100% thresholds) */}
      {activeTab === 'alerts' && (
        <div className="p-5 rounded-2xl bg-[#0C1527] border border-[#1E3A5F]/45 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-[#15233E]">
            <div>
              <div className="flex items-center gap-2">
                <BellRing className="w-4 h-4 text-rose-400" />
                <h3 className="text-sm font-bold text-white">
                  {isBangla ? 'বাজেট থ্রেশহোল্ড ইন-অ্যাপ সতর্কতা (৭০%, ৯০%, ১০০%)' : 'Budget Threshold In-App Alerts'}
                </h3>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                {isBangla
                  ? 'কোনো খাতের খরচ নির্ধারিত সীমার ৭০%, ৯০% বা ১০০% এ পৌঁছালে স্বয়ংক্রিয়ভাবে ঝুঁকি সতর্কবার্তা প্রদান করে।'
                  : 'Automated in-app warning triggers when spending hits 70% caution, 90% critical warning, or 100% breach.'}
              </p>
            </div>
          </div>

          {inAppAlerts.length === 0 ? (
            <div className="p-8 text-center rounded-xl bg-[#091122] border border-[#15233E] space-y-2">
              <CheckCircle2 className="w-8 h-8 text-teal-400 mx-auto" />
              <div className="text-sm font-bold text-white">
                {isBangla ? 'সকল খাতের খরচ সম্পূর্ণ সীমার মধ্যে রয়েছে' : 'All Budgets Fully Within Healthy Limits'}
              </div>
              <p className="text-xs text-slate-400 max-w-md mx-auto">
                {isBangla
                  ? `${selectedMonth} মাসে কোনো খাতই ৭০% বা তার বেশি সীমার সীমারেখায় পৌঁছায়নি। ক্যাশফ্লো সুরক্ষিত আছে।`
                  : `No budget categories have crossed 70%, 90%, or 100% thresholds in ${selectedMonth}.`}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {inAppAlerts.map((alert, idx) => {
                const is100 = alert.threshold === 100;
                const is90 = alert.threshold === 90;
                const is70 = alert.threshold === 70;

                return (
                  <div
                    key={`${alert.category}-${idx}`}
                    className={`p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                      is100
                        ? 'bg-rose-500/10 border-rose-500/35 text-rose-200'
                        : is90
                        ? 'bg-amber-500/10 border-amber-500/35 text-amber-200'
                        : 'bg-yellow-500/10 border-yellow-500/35 text-yellow-200'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div className="p-2 rounded-lg bg-black/30 shrink-0 mt-0.5">
                        <AlertTriangle
                          className={`w-4 h-4 ${
                            is100 ? 'text-rose-400' : is90 ? 'text-amber-400' : 'text-yellow-400'
                          }`}
                        />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-white text-xs">{alert.category}</span>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase ${
                              is100
                                ? 'bg-rose-500/30 text-rose-300'
                                : is90
                                ? 'bg-amber-500/30 text-amber-300'
                                : 'bg-yellow-500/30 text-yellow-300'
                            }`}
                          >
                            {alert.threshold}% {isBangla ? 'থ্রেশহোল্ড' : 'Threshold'}
                          </span>
                        </div>
                        <div className="text-xs mt-1 text-slate-300">
                          {isBangla ? alert.messageBn : alert.message}
                        </div>
                        <div className="text-[11px] text-slate-400 mt-1 font-tabular">
                          {isBangla ? 'ব্যয়:' : 'Spent:'} {formatTaka(alert.spent, language)} /{' '}
                          {isBangla ? 'বাজেট:' : 'Budget:'} {formatTaka(alert.limit, language)}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                      <button
                        onClick={() => handleOpenEdit(alert.category)}
                        className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#111D35] text-slate-200 hover:text-white border border-[#1E3A5F]"
                      >
                        {isBangla ? 'বাজেট বাড়ান' : 'Adjust Limit'}
                      </button>
                      <button
                        onClick={() =>
                          onOpenCopilotWithPrompt(
                            isBangla
                              ? `আমাদের "${alert.category}" খাতে খরচ বাজেটের ${alert.utilizationPercent}% এ পৌঁছেছে। এটি নিয়ন্ত্রণের উপায় বলুন।`
                              : `Our spending in "${alert.category}" has reached ${alert.utilizationPercent}% of budget. Suggest immediate controls.`,
                            'budget_audit'
                          )
                        }
                        className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-teal-400 text-slate-950 hover:bg-teal-300 shadow-sm"
                      >
                        {isBangla ? 'সিএফও পরামর্শ' : 'Get CFO Advice'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* 6. TAB CONTENT 3: Unusually High Expenses (Data-backed Only) */}
      {activeTab === 'anomalies' && (
        <div className="p-5 rounded-2xl bg-[#0C1527] border border-[#1E3A5F]/45 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-[#15233E]">
            <div>
              <div className="flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-amber-400" />
                <h3 className="text-sm font-bold text-white">
                  {isBangla ? 'তথ্যভিত্তিক অস্বাভাবিক লেনদেন সনাক্তকরণ (Expense Anomalies)' : 'Data-Backed Expense Outliers & Anomalies'}
                </h3>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                {isBangla
                  ? 'কেবলমাত্র বাস্তব লেজার লেনদেনের ভিত্তিতে খাতের গড়ের চেয়ে ১.৮ গুণ বেশি বা বাজেটের ৩৫%+ একবারে গ্রাস করা খরচসমূহ।'
                  : 'Identifies statistically anomalous expenses strictly based on transaction data (>=1.8x category baseline or >35% single-ticket budget consumption).'}
              </p>
            </div>
          </div>

          {dataAnomalies.length === 0 ? (
            <div className="p-8 text-center rounded-xl bg-[#091122] border border-[#15233E] space-y-2">
              <CheckCircle2 className="w-8 h-8 text-teal-400 mx-auto" />
              <div className="text-sm font-bold text-white">
                {isBangla ? 'কোনো অস্বাভাবিক বড় খরচের প্রমাণ পাওয়া যায়নি' : 'No Anomalous Transactions Detected'}
              </div>
              <p className="text-xs text-slate-400 max-w-md mx-auto">
                {isBangla
                  ? `${selectedMonth} মাসের সকল বহির্গামী লেনদেন স্বাভাবিক বণ্টন ও নির্ধারিত সীমার ভেতরে রয়েছে।`
                  : `All outflow transactions in ${selectedMonth} conform to expected category distribution.`}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {dataAnomalies.map((ano) => (
                <div
                  key={ano.id}
                  className="p-4 rounded-xl bg-[#091122] border border-[#1E3A5F] hover:border-amber-500/50 transition-colors space-y-3"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-white text-xs">{ano.description}</span>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                          {ano.ratio}x {isBangla ? 'গড়ের তুলনায় বেশি' : 'Category Avg'}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400 font-sans">
                        {isBangla ? 'খাত:' : 'Category:'} <span className="text-slate-200">{ano.category}</span> ·{' '}
                        {isBangla ? 'তারিখ:' : 'Date:'} {formatDateBD(ano.date)}
                      </div>
                      <div className="text-xs text-amber-200/90 font-sans mt-1">
                        {isBangla ? ano.reasonBn : ano.reason}
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="text-lg font-bold text-rose-400 font-tabular">
                        {formatTaka(ano.amount, language)}
                      </div>
                      <div className="text-[10px] text-slate-400 font-sans">
                        {isBangla ? 'খাতের গড়:' : 'Category Avg:'} {formatTaka(ano.averageAmount, language)}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-[#132240] text-xs">
                    <span className="text-[11px] text-slate-400 font-sans">
                      {isBangla ? 'আইডি:' : 'Tx ID:'} {ano.transactionId}
                    </span>
                    <button
                      onClick={() =>
                        onOpenCopilotWithPrompt(
                          isBangla
                            ? `আমাদের "${ano.description}" বাবদ ৳${ano.amount.toLocaleString()} খরচের লেনদেনটি খাতের গড়ের চেয়ে ${ano.ratio} গুণ বেশি। এই খরচ কীভাবে রোধ বা সমন্বয় করব?`
                            : `We had an expense outlier: "${ano.description}" of ৳${ano.amount.toLocaleString()} (${ano.ratio}x category average). How should we mitigate this?`,
                          'expense_anomaly'
                        )
                      }
                      className="flex items-center gap-1 text-teal-400 hover:text-teal-300 font-semibold"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>{isBangla ? 'অস্বাভাবিক খরচের কারণ অনুসন্ধান' : 'Investigate with Copilot'}</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 7. TAB CONTENT 4: Practical Cost-Saving Suggestions (Dismissable & Completable) */}
      {activeTab === 'savings' && (
        <div className="p-5 rounded-2xl bg-[#0C1527] border border-[#1E3A5F]/45 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#15233E]">
            <div>
              <div className="flex items-center gap-2">
                <Flame className="w-4 h-4 text-emerald-400" />
                <h3 className="text-sm font-bold text-white">
                  {isBangla ? 'বাস্তবসম্মত খরচ সাশ্রয় পরামর্শ (Practical Cost-Saving Engine)' : 'Practical Cost-Saving Recommendations'}
                </h3>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                {isBangla
                  ? 'আপনার ব্যবসার বাস্তব ব্যয়ের ডেটার ভিত্তিতে প্রস্তুতকৃত সুপারিশ। সম্পন্ন বা বাতিল হিসেবে চিহ্নিত করতে পারবেন।'
                  : 'Practical, data-backed optimization tactics. You can dismiss or mark recommendations as completed.'}
              </p>
            </div>

            {activeSavingsTotal > 0 && (
              <div className="px-3.5 py-1.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs font-semibold flex items-center gap-1.5 shrink-0 font-tabular">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span>
                  {isBangla ? 'মাসিক সম্ভাব্য সাশ্রয়:' : 'Potential Monthly Savings:'}{' '}
                  <strong>{formatTaka(activeSavingsTotal, language)}</strong>
                </span>
              </div>
            )}
          </div>

          <div className="space-y-3.5">
            {recommendations.map((rec) => {
              const isCompleted = rec.status === 'completed';
              const isDismissed = rec.status === 'dismissed';

              return (
                <div
                  key={rec.id}
                  className={`p-4 rounded-xl border transition-all ${
                    isCompleted
                      ? 'bg-emerald-950/20 border-emerald-500/30 opacity-75'
                      : isDismissed
                      ? 'bg-slate-900/30 border-slate-800 opacity-50'
                      : 'bg-[#091122] border-[#1E3A5F] hover:border-emerald-500/40'
                  }`}
                >
                  <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`font-bold text-xs ${
                            isCompleted ? 'text-emerald-300 line-through' : 'text-white'
                          }`}
                        >
                          {isBangla ? rec.titleBn : rec.title}
                        </span>

                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase ${
                            rec.impactLevel === 'HIGH'
                              ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                              : rec.impactLevel === 'MEDIUM'
                              ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                              : 'bg-teal-500/20 text-teal-300 border border-teal-500/30'
                          }`}
                        >
                          {rec.impactLevel} {isBangla ? 'ইমপ্যাক্ট' : 'Impact'}
                        </span>

                        {isCompleted && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                            ✓ {isBangla ? 'বাস্তবায়িত' : 'Completed'}
                          </span>
                        )}
                        {isDismissed && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-800 text-slate-400">
                            ✕ {isBangla ? 'বাতিল' : 'Dismissed'}
                          </span>
                        )}
                      </div>

                      <p className="text-xs text-slate-300 leading-relaxed font-sans">
                        {isBangla ? rec.descriptionBn : rec.description}
                      </p>

                      <div className="p-2.5 rounded-lg bg-[#060B18] border border-[#132240] text-xs space-y-1">
                        <div className="text-[11px] font-bold text-teal-400 flex items-center gap-1 font-sans">
                          <Check className="w-3 h-3" />
                          <span>{isBangla ? 'করণীয় সুনির্দিষ্ট পদক্ষেপ:' : 'Actionable Next Step:'}</span>
                        </div>
                        <div className="text-slate-300 text-xs font-sans">
                          {isBangla ? rec.actionableStepBn : rec.actionableStep}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-row md:flex-col items-center md:items-end justify-between gap-3 shrink-0">
                      <div className="text-right">
                        <div className="text-xs text-slate-400 font-sans">
                          {isBangla ? 'সম্ভাব্য সাশ্রয়:' : 'Potential Savings:'}
                        </div>
                        <div className="text-base font-bold text-emerald-400 font-tabular">
                          +{formatTaka(rec.potentialMonthlySavings, language)}
                          <span className="text-[10px] text-slate-400 font-normal">/{isBangla ? 'মাস' : 'mo'}</span>
                        </div>
                      </div>

                      {/* Action buttons to complete or dismiss */}
                      <div className="flex items-center gap-1.5">
                        {!isCompleted && (
                          <button
                            onClick={() => handleSetRecStatus(rec.id, 'completed')}
                            className="flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-lg bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30 border border-emerald-500/30 transition-colors"
                            title={isBangla ? 'বাস্তবায়িত হিসেবে চিহ্নিত করুন' : 'Mark as completed'}
                          >
                            <Check className="w-3 h-3" />
                            <span>{isBangla ? 'সম্পন্ন' : 'Done'}</span>
                          </button>
                        )}

                        {!isDismissed ? (
                          <button
                            onClick={() => handleSetRecStatus(rec.id, 'dismissed')}
                            className="p-1 text-slate-400 hover:text-slate-200 hover:bg-[#132240] rounded-lg transition-colors"
                            title={isBangla ? 'বাতিল করুন' : 'Dismiss suggestion'}
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        ) : (
                          <button
                            onClick={() => handleSetRecStatus(rec.id, 'active')}
                            className="flex items-center gap-1 px-2 py-1 text-[11px] text-slate-400 hover:text-white rounded-lg bg-[#111D35]"
                            title={isBangla ? 'পুনরায় সক্রিয় করুন' : 'Restore'}
                          >
                            <RotateCcw className="w-3 h-3" />
                            <span>{isBangla ? 'ফেরত আনুন' : 'Restore'}</span>
                          </button>
                        )}

                        {isCompleted && (
                          <button
                            onClick={() => handleSetRecStatus(rec.id, 'active')}
                            className="p-1 text-slate-400 hover:text-white rounded-lg hover:bg-[#132240]"
                            title={isBangla ? 'পুনরায় সক্রিয় করুন' : 'Reactivate'}
                          >
                            <RotateCcw className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 8. Edit Limit Modal */}
      {editingCategory && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl bg-[#091122] border border-[#1E3A5F] shadow-2xl p-5 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#15233E]">
              <div className="flex items-center gap-2">
                <Target className="w-4 h-4 text-teal-400" />
                <h3 className="text-sm font-bold text-white">
                  {isBangla ? 'বাজেট সীমা পরিবর্তন' : 'Update Budget Limit'}
                </h3>
              </div>
              <button
                onClick={() => setEditingCategory(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-[#132240]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="text-xs space-y-1">
              <div className="text-slate-400">{isBangla ? 'খাত:' : 'Category:'}</div>
              <div className="font-bold text-white text-sm">{editingCategory}</div>
            </div>

            <div>
              <label className="block text-slate-300 text-xs font-medium mb-1">
                {isBangla ? 'নতুন মাসিক সীমা (৳)' : 'Monthly Budget Limit (BDT)'}
              </label>
              <input
                type="number"
                min="0"
                value={editLimitInput}
                onChange={(e) => setEditLimitInput(e.target.value)}
                className="w-full p-2.5 rounded-lg bg-[#060B18] border border-[#1E3A5F] text-white font-tabular focus:outline-none focus:border-teal-400 text-sm"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#15233E]">
              <button
                type="button"
                onClick={() => setEditingCategory(null)}
                className="px-3 py-1.5 text-xs font-semibold text-slate-300 hover:text-white bg-[#111D35] rounded-lg"
              >
                {isBangla ? 'বাতিল' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={handleSaveLimit}
                className="px-4 py-1.5 text-xs font-semibold text-slate-950 bg-teal-400 hover:bg-teal-300 rounded-lg shadow-sm"
              >
                {isBangla ? 'আপডেট করুন' : 'Save'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 9. Add New Category Budget Modal */}
      {isAddBudgetOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl bg-[#091122] border border-[#1E3A5F] shadow-2xl p-5 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#15233E]">
              <div className="flex items-center gap-2">
                <Plus className="w-4 h-4 text-teal-400" />
                <h3 className="text-sm font-bold text-white">
                  {isBangla ? 'নতুন খরচের খাতের বাজেট যোগ' : 'Add New Category Budget'}
                </h3>
              </div>
              <button
                onClick={() => setIsAddBudgetOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-[#132240]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="block text-slate-300 text-xs font-medium mb-1">
                {isBangla ? 'খাতের নাম' : 'Category Name'}
              </label>
              <input
                type="text"
                placeholder={isBangla ? 'যেমন: যাতায়াত খরচ (Transport)' : 'e.g. Transport & Travel'}
                value={newCategoryName}
                onChange={(e) => setNewCategoryName(e.target.value)}
                className="w-full p-2.5 rounded-lg bg-[#060B18] border border-[#1E3A5F] text-white focus:outline-none focus:border-teal-400 text-sm"
              />
            </div>

            <div>
              <label className="block text-slate-300 text-xs font-medium mb-1">
                {isBangla ? 'মাসিক বাজেট সীমা (৳)' : 'Monthly Budget Limit (BDT)'}
              </label>
              <input
                type="number"
                min="0"
                placeholder="15000"
                value={newCategoryLimit}
                onChange={(e) => setNewCategoryLimit(e.target.value)}
                className="w-full p-2.5 rounded-lg bg-[#060B18] border border-[#1E3A5F] text-white font-tabular focus:outline-none focus:border-teal-400 text-sm"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#15233E]">
              <button
                type="button"
                onClick={() => setIsAddBudgetOpen(false)}
                className="px-3 py-1.5 text-xs font-semibold text-slate-300 hover:text-white bg-[#111D35] rounded-lg"
              >
                {isBangla ? 'বাতিল' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={handleAddCategoryBudget}
                disabled={!newCategoryName.trim() || !newCategoryLimit}
                className="px-4 py-1.5 text-xs font-semibold text-slate-950 bg-teal-400 hover:bg-teal-300 disabled:opacity-50 rounded-lg shadow-sm"
              >
                {isBangla ? 'যোগ করুন' : 'Add Category'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
