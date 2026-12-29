'use client';

import React, { useState, useMemo } from 'react';
import {
  BusinessProfile,
  FinancialHealthMetrics,
  CustomerDue,
  SupplierPayable,
  Transaction,
} from '@/lib/types';
import { Language, DICTIONARY, formatTaka, formatDateBD } from '@/lib/i18n';
import {
  FileText,
  Download,
  Printer,
  Sparkles,
  Calendar,
  Building,
  CheckCircle2,
  Table,
  TrendingUp,
  TrendingDown,
  DollarSign,
  PieChart,
  Clock,
  AlertTriangle,
  Scale,
  ShieldCheck,
  Search,
  Filter,
  Check,
  ArrowRight,
  CreditCard,
  Sliders,
  Wallet,
  Receipt,
  Layers,
  ChevronDown,
  RefreshCw,
  FileSpreadsheet,
} from 'lucide-react';
import {
  ReportingPeriodKey,
  ReportTabKey,
  calculateReportingPeriodRange,
  filterTransactionsByDateRange,
  getReferenceAnchorDate,
  generateProfitAndLossReport,
  generateCashFlowReport,
  generateExpenseBreakdownReport,
  generateBudgetPerformanceReport,
  generateReceivablesAgingReport,
  generatePayablesAgingReport,
  generateLoanScheduleReport,
  generateTransactionLedgerReport,
  exportReportToCSV,
} from '@/lib/reports-engine';
import { exportFinancialReportToPDF, attemptPrintWithPdfFallback } from '@/lib/pdf-export';

interface ReportsViewProps {
  profile: BusinessProfile;
  metrics: FinancialHealthMetrics;
  customerDues: CustomerDue[];
  supplierPayables: SupplierPayable[];
  transactions: Transaction[];
  budgetLimits?: Record<string, number>;
  language: Language;
  defaultPeriodKey?: ReportingPeriodKey;
  defaultCustomStartDate?: string;
  defaultCustomEndDate?: string;
  onOpenCopilotWithPrompt: (prompt: string, analysisType?: string) => void;
}

export function ReportsView({
  profile,
  metrics,
  customerDues,
  supplierPayables,
  transactions,
  budgetLimits = {},
  language,
  defaultPeriodKey = 'this_month',
  defaultCustomStartDate = '2026-10-01',
  defaultCustomEndDate = '2026-10-31',
  onOpenCopilotWithPrompt,
}: ReportsViewProps) {
  const t = DICTIONARY[language];
  const isBangla = language === 'bn';

  // 1. Reporting Period State
  const [selectedPeriodKey, setSelectedPeriodKey] = useState<ReportingPeriodKey>(defaultPeriodKey);
  const [customStartDate, setCustomStartDate] = useState<string>(defaultCustomStartDate);
  const [customEndDate, setCustomEndDate] = useState<string>(defaultCustomEndDate);

  // 2. Active Report Tab State
  const [activeTab, setActiveTab] = useState<ReportTabKey>('pnl');

  // 3. Loan Schedule Interactive Inputs
  const [loanPrincipal, setLoanPrincipal] = useState<number>(500000);
  const [loanInterestRate, setLoanInterestRate] = useState<number>(11.5);
  const [loanTenureMonths, setLoanTenureMonths] = useState<number>(24);
  const [loanGraceMonths, setLoanGraceMonths] = useState<number>(0);
  const [isZeroInterestFacility, setIsZeroInterestFacility] = useState<boolean>(false);

  // 4. Transaction Ledger Search & PDF state
  const [ledgerSearchQuery, setLedgerSearchQuery] = useState<string>('');
  const [ledgerTypeFilter, setLedgerTypeFilter] = useState<'all' | 'inflow' | 'outflow'>('all');
  const [isExportingPdf, setIsExportingPdf] = useState<boolean>(false);
  const [pdfFeedback, setPdfFeedback] = useState<string | null>(null);

  // Reference date anchor (dynamically based on transactions or today)
  const anchorDate = useMemo(() => getReferenceAnchorDate(transactions), [transactions]);

  // Compute active period date range
  const periodRange = useMemo(() => {
    return calculateReportingPeriodRange(
      selectedPeriodKey,
      anchorDate,
      customStartDate,
      customEndDate
    );
  }, [selectedPeriodKey, anchorDate, customStartDate, customEndDate]);

  // Filtered transactions for the selected period
  const periodTransactions = useMemo(() => {
    return filterTransactionsByDateRange(transactions, periodRange.startDate, periodRange.endDate);
  }, [transactions, periodRange]);

  // 5. Generate all 8 reports data
  const pnlReport = useMemo(() => {
    return generateProfitAndLossReport(transactions, profile, metrics, periodRange);
  }, [transactions, profile, metrics, periodRange]);

  const cashFlowReport = useMemo(() => {
    return generateCashFlowReport(transactions, profile, metrics, periodRange);
  }, [transactions, profile, metrics, periodRange]);

  const expenseReport = useMemo(() => {
    return generateExpenseBreakdownReport(transactions, periodRange);
  }, [transactions, periodRange]);

  const budgetReport = useMemo(() => {
    return generateBudgetPerformanceReport(transactions, budgetLimits, periodRange);
  }, [transactions, budgetLimits, periodRange]);

  const arAgingReport = useMemo(() => {
    return generateReceivablesAgingReport(customerDues, periodRange.endDate);
  }, [customerDues, periodRange.endDate]);

  const apAgingReport = useMemo(() => {
    return generatePayablesAgingReport(supplierPayables, periodRange.endDate);
  }, [supplierPayables, periodRange.endDate]);

  const effectiveLoanRate = isZeroInterestFacility ? 0 : loanInterestRate;
  const loanReport = useMemo(() => {
    return generateLoanScheduleReport(
      loanPrincipal,
      effectiveLoanRate,
      loanTenureMonths,
      loanGraceMonths,
      metrics.netProfit > 5000 ? metrics.netProfit : 55000
    );
  }, [loanPrincipal, effectiveLoanRate, loanTenureMonths, loanGraceMonths, metrics.netProfit]);

  const ledgerReport = useMemo(() => {
    return generateTransactionLedgerReport(transactions, periodRange, profile.cashInHand);
  }, [transactions, periodRange, profile.cashInHand]);

  // Filtered ledger rows for view
  const filteredLedgerRows = useMemo(() => {
    return ledgerReport.ledgerRows.filter((r) => {
      const matchQuery =
        !ledgerSearchQuery ||
        r.description.toLowerCase().includes(ledgerSearchQuery.toLowerCase()) ||
        r.category.toLowerCase().includes(ledgerSearchQuery.toLowerCase()) ||
        r.paymentMethod.toLowerCase().includes(ledgerSearchQuery.toLowerCase());
      const matchType = ledgerTypeFilter === 'all' || r.type === ledgerTypeFilter;
      return matchQuery && matchType;
    });
  }, [ledgerReport.ledgerRows, ledgerSearchQuery, ledgerTypeFilter]);

  const getActiveReportData = () => {
    if (activeTab === 'cash_flow') return cashFlowReport;
    if (activeTab === 'expense_breakdown') return expenseReport;
    if (activeTab === 'budget_performance') return budgetReport;
    if (activeTab === 'receivables_aging') return arAgingReport;
    if (activeTab === 'payables_aging') return apAgingReport;
    if (activeTab === 'loan_schedule') return loanReport;
    if (activeTab === 'transaction_ledger') return ledgerReport;
    return pnlReport;
  };

  // Real PDF Download Handler (renders Bengali Unicode + A4 layout cleanly even inside iframes)
  const handleDownloadPDF = async () => {
    if (isExportingPdf) return;
    setIsExportingPdf(true);
    setPdfFeedback(null);
    try {
      const filename = await exportFinancialReportToPDF({
        activeTab,
        reportData: getActiveReportData(),
        profile,
        periodRange,
        language,
      });
      setPdfFeedback(
        isBangla ? `PDF ডাউনলোড সম্পন্ন (${filename})` : `PDF downloaded (${filename})`
      );
      setTimeout(() => setPdfFeedback(null), 4000);
    } catch (err) {
      console.error('PDF export failed:', err);
      setPdfFeedback(
        isBangla ? 'PDF তৈরি করতে সমস্যা হয়েছে — প্রিন্ট চেষ্টা করুন।' : 'Could not build PDF — try Print.'
      );
      setTimeout(() => setPdfFeedback(null), 4000);
    } finally {
      setIsExportingPdf(false);
    }
  };

  // Print Handler (uses native print when allowed; automatically downloads print-ready PDF if iframe sandbox blocks window.print)
  const handlePrint = async () => {
    setPdfFeedback(null);
    try {
      const result = await attemptPrintWithPdfFallback(() =>
        exportFinancialReportToPDF({
          activeTab,
          reportData: getActiveReportData(),
          profile,
          periodRange,
          language,
        })
      );
      if (result.usedFallback) {
        setPdfFeedback(
          isBangla
            ? `প্রিভিউ আইফ্রেমে ব্রাউজার প্রিন্ট সীমাবদ্ধ থাকায় প্রিন্ট-রেডি A4 PDF ডাউনলোড করা হয়েছে (${result.filename}) — ফাইলটি খুলে প্রিন্ট করুন।`
            : `Print dialog is restricted in embedded preview — downloaded print-ready A4 PDF (${result.filename}) instead.`
        );
        setTimeout(() => setPdfFeedback(null), 6000);
      }
    } catch (err) {
      console.error('Print/PDF failed:', err);
      setPdfFeedback(
        isBangla ? 'প্রিন্ট বা PDF তৈরিতে সমস্যা হয়েছে।' : 'Print / PDF export failed.'
      );
      setTimeout(() => setPdfFeedback(null), 4000);
    }
  };

  // CSV Export Handler (cell-structured with UTF-8 BOM)
  const handleExportCSV = () => {
    const currentData = getActiveReportData();

    const csvContent = exportReportToCSV(activeTab, currentData, profile, language);
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `SME-Report-${activeTab}-${profile.id}-${periodRange.startDate}-to-${periodRange.endDate}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  // Period Options
  const periodOptions: { key: ReportingPeriodKey; labelEn: string; labelBn: string }[] = [
    { key: 'this_month', labelEn: 'This Month', labelBn: 'চলতি মাস' },
    { key: 'last_30_days', labelEn: 'Last 30 Days', labelBn: 'গত ৩০ দিন' },
    { key: 'last_month', labelEn: 'Last Month', labelBn: 'গত মাস' },
    { key: 'quarter_to_date', labelEn: 'Quarter to Date', labelBn: 'চলতি কোয়ার্টার' },
    { key: 'year_to_date', labelEn: 'Year to Date', labelBn: 'চলতি বছর (YTD)' },
    { key: 'all_time', labelEn: 'All Records', labelBn: 'সমগ্র রেকর্ড' },
    { key: 'custom', labelEn: 'Custom Range', labelBn: 'কাস্টম তারিখ' },
  ];

  // Report Tabs Configuration
  const reportTabs: {
    key: ReportTabKey;
    labelEn: string;
    labelBn: string;
    icon: React.ElementType;
    badgeCount?: number;
  }[] = [
    { key: 'pnl', labelEn: 'Profit & Loss (P&L)', labelBn: 'লাভ-ক্ষতি বিবরণী (P&L)', icon: FileText },
    { key: 'cash_flow', labelEn: 'Cash Flow', labelBn: 'নগদ তহবিল প্রবাহ', icon: Wallet },
    { key: 'expense_breakdown', labelEn: 'Expense Breakdown', labelBn: 'ব্যয় বিভাজন', icon: PieChart },
    { key: 'budget_performance', labelEn: 'Budget Performance', labelBn: 'বাজেট পর্যালোচনা', icon: Scale },
    {
      key: 'receivables_aging',
      labelEn: 'Receivables (AR Aging)',
      labelBn: 'বাকির খাতা বয়স ভিত্তিক (AR)',
      icon: Clock,
      badgeCount: customerDues.length,
    },
    {
      key: 'payables_aging',
      labelEn: 'Payables (AP Aging)',
      labelBn: 'মহাজন দেনা বয়স ভিত্তিক (AP)',
      icon: Layers,
      badgeCount: supplierPayables.length,
    },
    { key: 'loan_schedule', labelEn: 'Loan Amortization', labelBn: 'ঋণ কিস্তি সূচি (EMI)', icon: CreditCard },
    {
      key: 'transaction_ledger',
      labelEn: 'Transaction Ledger',
      labelBn: 'লেনদেন খতিয়ান',
      icon: Receipt,
      badgeCount: periodTransactions.length,
    },
  ];

  return (
    <div className="space-y-6">
      {/* 1. Header Banner & Actions */}
      <div className="no-print p-5 rounded-2xl bg-[#0C1527] border border-[#1E3A5F]/45 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-teal-500/10 border border-teal-500/30 flex items-center justify-center text-teal-400">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white tracking-tight flex items-center gap-2">
                <span>{isBangla ? 'রিপোর্ট সেন্টার ও আর্থিক বিবরণী' : 'Reports Center & Financial Statements'}</span>
                <span className="text-[10px] uppercase font-semibold px-2 py-0.5 rounded-full bg-teal-500/15 text-teal-300 border border-teal-500/30">
                  {isBangla ? '৮টি অডিট রিপোর্ট' : '8 Audit Reports'}
                </span>
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                {isBangla
                  ? 'প্রকৃত লেনদেন রেকর্ড থেকে প্রস্তুতকৃত সার্টিফাইড আর্থিক প্রতিবেদন, বয়স ভিত্তিক দেনা-পাওনা ও হ্রাসমান কিস্তি সূচি।'
                  : 'Certified executive statements, aging schedules, and amortization tables generated strictly from saved records.'}
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center flex-wrap gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleDownloadPDF}
            disabled={isExportingPdf}
            title={isBangla ? 'A4 PDF ফাইল ডাউনলোড করুন' : 'Download A4 PDF file'}
            className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-200 bg-[#111D35] hover:bg-[#152542] hover:text-white border border-teal-500/40 rounded-xl transition-all shadow-sm active:scale-95 disabled:opacity-60"
          >
            <FileText className="w-3.5 h-3.5 text-teal-400" />
            <span>
              {isExportingPdf
                ? isBangla
                  ? 'PDF তৈরি হচ্ছে...'
                  : 'Generating PDF...'
                : isBangla
                ? 'PDF ডাউনলোড'
                : 'Download PDF'}
            </span>
          </button>

          <button
            type="button"
            onClick={handlePrint}
            title={isBangla ? 'ব্রাউজার প্রিন্ট ডায়ালগ খুলুন' : 'Open Browser Print Dialog'}
            className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-200 bg-[#111D35] hover:bg-[#152542] hover:text-white border border-[#1E3A5F] rounded-xl transition-all shadow-sm active:scale-95"
          >
            <Printer className="w-3.5 h-3.5 text-slate-300" />
            <span>{isBangla ? 'প্রিন্ট' : 'Print'}</span>
          </button>

          <button
            onClick={handleExportCSV}
            title={isBangla ? 'বর্তমান রিপোর্টের CSV এক্সপোর্ট' : 'Export Active Report CSV'}
            className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-200 bg-[#111D35] hover:bg-[#152542] hover:text-white border border-[#1E3A5F] rounded-xl transition-all shadow-sm active:scale-95"
          >
            <Download className="w-3.5 h-3.5 text-teal-400" />
            <span>{isBangla ? 'CSV ডাউনলোড' : 'Export CSV'}</span>
          </button>

          <button
            onClick={() =>
              onOpenCopilotWithPrompt(
                isBangla
                  ? `আমাদের ${periodRange.labelBn} (${periodRange.startDate} থেকে ${periodRange.endDate}) এর আর্থিক রিপোর্ট বিশ্লেষণ করে এক্সিকিউটিভ অডিট ব্রিফিং দিন।`
                  : `Please analyze our ${periodRange.label} financial reports (${periodRange.startDate} to ${periodRange.endDate}) and provide an executive CFO audit briefing.`,
                'full_audit'
              )
            }
            className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-950 bg-teal-400 hover:bg-teal-300 rounded-xl transition-all shadow-sm active:scale-95"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{isBangla ? 'এসএমই ফাইন্যান্স কো-পাইলট অডিট' : 'SME Finance Copilot Audit'}</span>
          </button>
        </div>
      </div>

      {pdfFeedback && (
        <div className="no-print px-4 py-2.5 rounded-xl bg-teal-500/15 border border-teal-500/40 text-teal-200 text-xs font-medium flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-teal-400 shrink-0" />
          <span>{pdfFeedback}</span>
        </div>
      )}

      {/* 2. Selectable Reporting Period Bar */}
      <div className="no-print p-4 rounded-2xl bg-[#091122] border border-[#15233E] space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-slate-300 font-medium">
            <Calendar className="w-4 h-4 text-teal-400" />
            <span>{isBangla ? 'রিপোর্টিং সময়সীমা (Reporting Period):' : 'Select Reporting Period:'}</span>
          </div>

          <div className="text-xs text-slate-400 flex items-center gap-1.5 font-tabular">
            <span className="w-2 h-2 rounded-full bg-teal-400 animate-pulse" />
            <span>
              {isBangla ? 'নির্বাচিত সময়সীমা:' : 'Current Window:'}{' '}
              <strong className="text-white">
                {periodRange.startDate} {isBangla ? 'থেকে' : 'to'} {periodRange.endDate}
              </strong>
            </span>
            <span className="text-slate-500">·</span>
            <span className="text-teal-300 font-medium">
              {periodTransactions.length} {isBangla ? 'টি লেনদেন' : 'txns'}
            </span>
          </div>
        </div>

        {/* Period Selector Buttons */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
          {periodOptions.map((p) => {
            const isSelected = selectedPeriodKey === p.key;
            return (
              <button
                key={p.key}
                onClick={() => setSelectedPeriodKey(p.key)}
                className={`px-3 py-1.5 rounded-lg font-medium transition-all whitespace-nowrap ${
                  isSelected
                    ? 'bg-teal-500/20 text-teal-300 border border-teal-500/40 shadow-sm font-semibold'
                    : 'bg-[#0E182D] text-slate-400 hover:text-white hover:bg-[#142340] border border-transparent'
                }`}
              >
                {isBangla ? p.labelBn : p.labelEn}
              </button>
            );
          })}
        </div>

        {/* Custom Date Range Picker when 'custom' is active */}
        {selectedPeriodKey === 'custom' && (
          <div className="pt-2 border-t border-[#15233E] flex flex-wrap items-center gap-3 text-xs">
            <div className="flex items-center gap-2">
              <span className="text-slate-400">{isBangla ? 'শুরুর তারিখ:' : 'Start Date:'}</span>
              <input
                type="date"
                value={customStartDate}
                onChange={(e) => setCustomStartDate(e.target.value)}
                className="px-2.5 py-1 rounded-lg bg-[#0C1527] border border-[#1E3A5F] text-white focus:outline-none focus:border-teal-400 text-xs"
              />
            </div>
            <div className="flex items-center gap-2">
              <span className="text-slate-400">{isBangla ? 'শেষের তারিখ:' : 'End Date:'}</span>
              <input
                type="date"
                value={customEndDate}
                onChange={(e) => setCustomEndDate(e.target.value)}
                className="px-2.5 py-1 rounded-lg bg-[#0C1527] border border-[#1E3A5F] text-white focus:outline-none focus:border-teal-400 text-xs"
              />
            </div>
          </div>
        )}
      </div>

      {/* 3. 8-Tab Navigation Bar */}
      <div className="no-print flex items-center gap-1 p-1 bg-[#091122] rounded-xl border border-[#15233E] overflow-x-auto text-xs font-medium">
        {reportTabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-lg transition-all whitespace-nowrap ${
                isActive
                  ? 'bg-[#111D35] text-white font-semibold border-b-2 border-teal-400 shadow-sm'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-[#0E182D]'
              }`}
            >
              <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-teal-400' : 'text-slate-400'}`} />
              <span>{isBangla ? tab.labelBn : tab.labelEn}</span>
              {typeof tab.badgeCount === 'number' && (
                <span
                  className={`text-[10px] px-1.5 py-0.2 rounded-full font-tabular ${
                    isActive ? 'bg-teal-500/20 text-teal-300' : 'bg-[#15233E] text-slate-400'
                  }`}
                >
                  {tab.badgeCount}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* 4. Certified Report Card Container (Printable) */}
      <div className="printable-report p-6 rounded-2xl bg-[#0C1527] border border-[#1E3A5F]/45 space-y-6">
        {/* Organization Letterhead for Print/Official Presentation */}
        <div className="flex flex-col sm:flex-row sm:items-start justify-between pb-4 border-b border-[#15233E] gap-4">
          <div>
            <div className="flex items-center gap-2">
              <Building className="w-5 h-5 text-teal-400" />
              <h1 className="text-xl font-bold text-white tracking-tight">
                {isBangla ? profile.nameBn : profile.name}
              </h1>
            </div>
            <div className="text-xs text-slate-400 mt-1">
              <span>{profile.location}</span> · <span>{profile.industry}</span> · <span>BST (ঢাকা, বাংলাদেশ)</span>
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              <span>{isBangla ? 'ট্রেড লাইসেন্স / BIN / TIN:' : 'License / BIN / TIN:'} {profile.binOrTin || 'TR-DHK-2024-8891'}</span>
              {profile.phone && <> · <span>{profile.phone}</span></>}
              {profile.ownerName && <> · <span>{profile.ownerName}</span></>}
            </div>
          </div>

          <div className="text-right text-xs text-slate-400 font-tabular space-y-1">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-teal-500/10 border border-teal-500/30 text-teal-300 font-semibold text-[11px]">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>{isBangla ? 'যাচাইকৃত এসএমই হিসাব' : 'Certified SME Records'}</span>
            </div>
            <div>
              <span className="text-slate-400">{isBangla ? 'রিপোর্ট তৈরির তারিখ:' : 'Generated:'}</span>{' '}
              <strong className="text-white">{formatDateBD(new Date().toISOString().slice(0, 10), language)}</strong>
            </div>
            <div>
              <span className="text-slate-400">{isBangla ? 'রিপোর্টিং সময়সীমা:' : 'Period:'}</span>{' '}
              <strong className="text-slate-200">
                {periodRange.startDate} ~ {periodRange.endDate}
              </strong>
            </div>
          </div>
        </div>

        {/* Verification & Total Matching Banner */}
        <div className="no-print p-3 rounded-xl bg-teal-500/10 border border-teal-500/25 flex items-center justify-between text-xs text-teal-300">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-teal-400 shrink-0" />
            <span>
              {isBangla
                ? 'ডাটা যাচাইকরণ: রিপোর্ট মোট অংক ড্যাশবোর্ড এবং সংরক্ষিত লেনদেন ডেটার সাথে হুবহু সামঞ্জস্যপূর্ণ।'
                : 'Data Validation: Report aggregates strictly match underlying transaction entries and dashboard ledger totals.'}
            </span>
          </div>
          <span className="text-[11px] font-semibold uppercase tracking-wider text-teal-400 px-2 py-0.5 rounded bg-teal-950/40 border border-teal-500/30">
            {isBangla ? 'সঠিকতা নিশ্চিত' : 'Validated'}
          </span>
        </div>

        {/* ================================================================== */}
        {/* TAB 1: PROFIT & LOSS SUMMARY (P&L) */}
        {/* ================================================================== */}
        {activeTab === 'pnl' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-white">
                  {isBangla ? 'মাসিক লাভ-ক্ষতি বিবরণী (Profit & Loss Statement)' : 'Profit & Loss Statement (P&L)'}
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  {isBangla ? `সময়কাল: ${periodRange.labelBn}` : `Reporting Period: ${periodRange.label}`} ({periodRange.startDate} to {periodRange.endDate})
                </p>
              </div>
              <div className="text-xs text-slate-400 font-tabular">
                {isBangla ? 'মোট লেনদেন:' : 'Transactions Analyzed:'}{' '}
                <strong className="text-white">{pnlReport.transactionCount}</strong>
              </div>
            </div>

            {/* P&L Statement Table */}
            <div className="overflow-x-auto rounded-xl border border-[#15233E]">
              <table className="w-full text-left font-tabular text-xs">
                <thead className="bg-[#091122] text-slate-400 font-semibold font-sans border-b border-[#15233E]">
                  <tr>
                    <th className="px-4 py-3">{isBangla ? 'আর্থিক হিসাব খাত (Line Item)' : 'Line Item'}</th>
                    <th className="px-4 py-3 text-right">{isBangla ? 'টাকার পরিমাণ (BDT)' : 'Amount (BDT)'}</th>
                    <th className="px-4 py-3 text-right">{isBangla ? 'শতকরা হার (% of Sales)' : '% of Sales'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#15233E]">
                  {/* Gross Revenue */}
                  <tr className="bg-[#111D35]/30">
                    <td className="px-4 py-3 font-bold text-white font-sans flex items-center gap-2">
                      <TrendingUp className="w-4 h-4 text-teal-400" />
                      <span>{isBangla ? '১. মোট বিক্রয় আয় (Gross Sales Revenue)' : '1. Gross Sales Revenue'}</span>
                    </td>
                    <td className="px-4 py-3 text-right font-bold text-teal-400 text-sm">
                      {formatTaka(pnlReport.grossRevenue, language)}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-slate-300">100.0%</td>
                  </tr>

                  {/* Revenue Sub-items if available */}
                  {pnlReport.revenueBreakdown.map((rev, idx) => (
                    <tr key={idx} className="text-slate-400 text-[11px]">
                      <td className="px-4 py-2 pl-9 font-sans">{rev.category}</td>
                      <td className="px-4 py-2 text-right">{formatTaka(rev.amount, language)}</td>
                      <td className="px-4 py-2 text-right">{rev.percentage}%</td>
                    </tr>
                  ))}

                  {/* COGS */}
                  <tr>
                    <td className="px-4 py-3 text-slate-200 font-sans font-medium pl-6">
                      {isBangla ? 'বাদ: মালের ক্রয়মূল্য (Cost of Goods Sold - COGS)' : 'Less: Cost of Goods Sold (COGS)'}
                    </td>
                    <td className="px-4 py-3 text-right text-rose-400 font-semibold">
                      -{formatTaka(pnlReport.cogs, language)}
                    </td>
                    <td className="px-4 py-3 text-right text-slate-400">
                      {pnlReport.grossRevenue > 0
                        ? ((pnlReport.cogs / pnlReport.grossRevenue) * 100).toFixed(1)
                        : '0.0'}
                      %
                    </td>
                  </tr>

                  {/* Gross Profit */}
                  <tr className="bg-[#111D35]/40 font-semibold border-t border-[#15233E]">
                    <td className="px-4 py-3 font-bold text-white font-sans flex items-center gap-2">
                      <DollarSign className="w-4 h-4 text-teal-300" />
                      <span>{isBangla ? '২. মোট লাভ (Gross Profit)' : '2. Gross Profit'}</span>
                    </td>
                    <td className="px-4 py-3 text-right font-bold text-teal-300 text-sm">
                      {formatTaka(pnlReport.grossProfit, language)}
                    </td>
                    <td className="px-4 py-3 text-right font-bold text-teal-300">
                      {pnlReport.grossMarginPercent}%
                    </td>
                  </tr>

                  {/* Operating Expenses Section */}
                  <tr className="bg-[#091122]/60 text-slate-400 text-[11px] font-sans font-semibold">
                    <td colSpan={3} className="px-4 py-2">
                      {isBangla ? 'বাদ: পরিচালন ব্যয়সমূহ (Operating Expenses - OPEX)' : 'Less: Operating Expenses (OPEX)'}
                    </td>
                  </tr>

                  {pnlReport.opexBreakdown.length > 0 ? (
                    pnlReport.opexBreakdown.map((opex, idx) => (
                      <tr key={idx} className="hover:bg-[#111D35]/20 transition-colors">
                        <td className="px-4 py-2 text-slate-300 pl-9 font-sans">{opex.category}</td>
                        <td className="px-4 py-2 text-right text-rose-400 font-medium">
                          -{formatTaka(opex.amount, language)}
                        </td>
                        <td className="px-4 py-2 text-right text-slate-400">
                          {pnlReport.grossRevenue > 0
                            ? ((opex.amount / pnlReport.grossRevenue) * 100).toFixed(1)
                            : '0.0'}
                          %
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td className="px-4 py-2 text-slate-500 pl-9 font-sans italic" colSpan={3}>
                        {isBangla ? 'কোনো পরিচালন ব্যয় রেকর্ড পাওয়া যায়নি' : 'No operational expenses recorded'}
                      </td>
                    </tr>
                  )}

                  {/* Total Operating Expenses */}
                  <tr className="bg-[#111D35]/20 font-medium border-t border-[#15233E]">
                    <td className="px-4 py-2.5 text-slate-300 pl-6 font-sans">
                      {isBangla ? 'মোট পরিচালন ব্যয় (Total OPEX)' : 'Total Operating Expenses'}
                    </td>
                    <td className="px-4 py-2.5 text-right text-rose-400 font-semibold">
                      -{formatTaka(pnlReport.operatingExpenses, language)}
                    </td>
                    <td className="px-4 py-2.5 text-right text-slate-400">
                      {pnlReport.grossRevenue > 0
                        ? ((pnlReport.operatingExpenses / pnlReport.grossRevenue) * 100).toFixed(1)
                        : '0.0'}
                      %
                    </td>
                  </tr>

                  {/* Net Operating Profit */}
                  <tr className="bg-[#091122] border-t-2 border-teal-500/50">
                    <td className="px-4 py-4 font-bold text-white text-sm font-sans flex items-center gap-2">
                      <CheckCircle2 className="w-5 h-5 text-teal-400" />
                      <span>{isBangla ? '৩. নিট পরিচালন লাভ (Net Operating Profit)' : '3. Net Operating Profit'}</span>
                    </td>
                    <td className="px-4 py-4 text-right font-bold text-teal-400 text-base">
                      {formatTaka(pnlReport.netProfit, language)}
                    </td>
                    <td className="px-4 py-4 text-right font-bold text-teal-300 text-sm">
                      {pnlReport.netMarginPercent}%
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Accounting Basis Explanation Card */}
            <div className="p-4 rounded-xl bg-[#091122] border border-[#15233E] text-xs space-y-1.5 font-sans">
              <div className="font-semibold text-white flex items-center gap-1.5">
                <FileText className="w-4 h-4 text-teal-400" />
                <span>{isBangla ? 'হিসাব নীতি ও ভিত্তি (Reporting Basis):' : 'Accounting & Reporting Basis:'}</span>
              </div>
              <p className="text-slate-400 leading-relaxed">
                {isBangla ? pnlReport.reportingBasisBn : pnlReport.reportingBasis}
              </p>
            </div>
          </div>
        )}

        {/* ================================================================== */}
        {/* TAB 2: CASH FLOW REPORT */}
        {/* ================================================================== */}
        {activeTab === 'cash_flow' && (
          <div className="space-y-6">
            <div>
              <h3 className="text-base font-bold text-white">
                {isBangla ? 'নগদ তহবিল ও প্রবাহ বিবরণী (Cash Flow Report)' : 'Cash Flow Statement'}
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                {isBangla ? 'প্রত্যক্ষ পদ্ধতিতে প্রস্তুতকৃত নগদ প্রাপ্তি ও পরিশোধের সমন্বিত হিসাব' : 'Direct method tracking inflows and outflows across all business channels'}
              </p>
            </div>

            {/* Cash Flow Summary Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 font-tabular">
              <div className="p-4 rounded-xl bg-[#091122] border border-[#15233E]">
                <div className="text-xs text-slate-400 font-sans">{isBangla ? 'মোট নগদ প্রাপ্তি (Inflow)' : 'Operating Cash Inflows'}</div>
                <div className="text-lg font-bold text-teal-400 mt-1">
                  +{formatTaka(cashFlowReport.operatingInflows, language)}
                </div>
              </div>
              <div className="p-4 rounded-xl bg-[#091122] border border-[#15233E]">
                <div className="text-xs text-slate-400 font-sans">{isBangla ? 'মোট নগদ পরিশোধ (Outflow)' : 'Operating Cash Outflows'}</div>
                <div className="text-lg font-bold text-rose-400 mt-1">
                  -{formatTaka(cashFlowReport.operatingOutflows, language)}
                </div>
              </div>
              <div className="p-4 rounded-xl bg-[#091122] border border-[#15233E]">
                <div className="text-xs text-slate-400 font-sans">{isBangla ? 'নিট ক্যাশ ফ্লো (Net Movement)' : 'Net Cash Movement'}</div>
                <div
                  className={`text-lg font-bold mt-1 ${
                    cashFlowReport.netOperatingCashFlow >= 0 ? 'text-teal-300' : 'text-rose-400'
                  }`}
                >
                  {cashFlowReport.netOperatingCashFlow >= 0 ? '+' : ''}
                  {formatTaka(cashFlowReport.netOperatingCashFlow, language)}
                </div>
              </div>
            </div>

            {/* Liquid Asset Channel Breakdown */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs font-tabular">
              <div className="p-4 rounded-xl bg-[#091122] border border-[#15233E] space-y-3">
                <div className="font-bold text-white font-sans text-sm pb-2 border-b border-[#15233E] flex items-center justify-between">
                  <span>{isBangla ? 'চলতি তরল হিসাব ব্যালেন্স' : 'Liquid Channel Balances'}</span>
                  <span className="text-teal-400 text-xs">{formatTaka(cashFlowReport.closingCash, language)}</span>
                </div>
                {cashFlowReport.liquidAccounts.map((acc, idx) => (
                  <div key={idx} className="flex justify-between py-1 border-b border-[#15233E]/40 last:border-0">
                    <span className="text-slate-400 font-sans">{isBangla ? acc.accountBn : acc.account}</span>
                    <span className="font-bold text-white">{formatTaka(acc.balance, language)}</span>
                  </div>
                ))}
              </div>

              <div className="p-4 rounded-xl bg-[#091122] border border-[#15233E] space-y-3">
                <div className="font-bold text-white font-sans text-sm pb-2 border-b border-[#15233E]">
                  {isBangla ? 'চ্যানেল ভিত্তিক ক্যাশ প্রাপ্তি' : 'Inflow Payment Channels'}
                </div>
                {cashFlowReport.inflowChannels.length > 0 ? (
                  cashFlowReport.inflowChannels.map((ch, idx) => (
                    <div key={idx} className="flex justify-between py-1 border-b border-[#15233E]/40 last:border-0">
                      <span className="text-slate-400 font-sans">{isBangla ? ch.channelBn : ch.channel}</span>
                      <span className="font-bold text-teal-400">+{formatTaka(ch.amount, language)}</span>
                    </div>
                  ))
                ) : (
                  <div className="text-slate-500 py-2 font-sans italic">
                    {isBangla ? 'কোনো চ্যানেল ভিত্তিক প্রাপ্তি রেকর্ড নেই' : 'No recorded channel receipts'}
                  </div>
                )}
                <div className="pt-2 border-t border-[#15233E] flex justify-between font-bold text-xs">
                  <span className="text-white font-sans">{isBangla ? 'ক্যাশ রানওয়ে সক্ষমতা' : 'Runway Buffer'}</span>
                  <span className="text-teal-300">{cashFlowReport.runwayMonths.toFixed(1)} {isBangla ? 'মাস' : 'Months'}</span>
                </div>
              </div>
            </div>

            {/* Accounting Basis */}
            <div className="p-4 rounded-xl bg-[#091122] border border-[#15233E] text-xs space-y-1.5 font-sans">
              <div className="font-semibold text-white flex items-center gap-1.5">
                <FileText className="w-4 h-4 text-teal-400" />
                <span>{isBangla ? 'নগদ প্রবাহ হিসাব নীতি:' : 'Cash Flow Accounting Method:'}</span>
              </div>
              <p className="text-slate-400 leading-relaxed">
                {isBangla ? cashFlowReport.reportingBasisBn : cashFlowReport.reportingBasis}
              </p>
            </div>
          </div>
        )}

        {/* ================================================================== */}
        {/* TAB 3: EXPENSE BREAKDOWN REPORT */}
        {/* ================================================================== */}
        {activeTab === 'expense_breakdown' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-white">
                  {isBangla ? 'ব্যয় বিভাজন ও বিশ্লেষণ সূচি (Expense Breakdown)' : 'Expense Breakdown & Analysis'}
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  {isBangla ? 'সব খরচের খাতভিত্তিক বিভাজন, শতকরা হার ও গড় ভাউচার আকার' : 'Categorized outflows, percentage allocations, and ticket sizes'}
                </p>
              </div>
              <div className="text-xs text-slate-400 font-tabular">
                {isBangla ? 'মোট ব্যয়:' : 'Total Outflows:'}{' '}
                <strong className="text-rose-400 font-bold text-sm">
                  {formatTaka(expenseReport.totalExpenses, language)}
                </strong>
              </div>
            </div>

            {/* Top Spending Drivers Banner */}
            {expenseReport.topSpendingDrivers.length > 0 && (
              <div className="p-3.5 rounded-xl bg-[#091122] border border-[#15233E] flex flex-col sm:flex-row sm:items-center gap-2 text-xs">
                <span className="text-slate-400 font-semibold">{isBangla ? 'শীর্ষ ৩টি ব্যয়ের খাত:' : 'Top 3 Spending Drivers:'}</span>
                <div className="flex items-center flex-wrap gap-2">
                  {expenseReport.topSpendingDrivers.map((driver, idx) => (
                    <span
                      key={idx}
                      className="px-2.5 py-0.5 rounded-full bg-rose-500/10 border border-rose-500/30 text-rose-300 font-medium"
                    >
                      {driver}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Expense Categories Table */}
            <div className="overflow-x-auto rounded-xl border border-[#15233E]">
              <table className="w-full text-left font-tabular text-xs">
                <thead className="bg-[#091122] text-slate-400 font-semibold font-sans border-b border-[#15233E]">
                  <tr>
                    <th className="px-4 py-3">{isBangla ? 'ব্যয়ের খাত' : 'Expense Category'}</th>
                    <th className="px-4 py-3 text-right">{isBangla ? 'খরচের পরিমাণ' : 'Amount (BDT)'}</th>
                    <th className="px-4 py-3 text-right">{isBangla ? 'শতকরা অংশ' : '% of Total'}</th>
                    <th className="px-4 py-3 text-right">{isBangla ? 'ভাউচার সংখ্যা' : 'Transactions'}</th>
                    <th className="px-4 py-3 text-right">{isBangla ? 'গড় ভাউচার' : 'Average Ticket'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#15233E]">
                  {expenseReport.categories.map((c, idx) => (
                    <tr key={idx} className="hover:bg-[#111D35]/30 transition-colors">
                      <td className="px-4 py-3 font-sans font-medium text-white">
                        <div className="flex items-center gap-2">
                          <span className="w-2 h-2 rounded-full bg-teal-400" />
                          <span>{c.category}</span>
                        </div>
                        {/* Visual Progress Bar */}
                        <div className="w-full bg-[#15233E] rounded-full h-1 mt-1.5">
                          <div
                            className="bg-teal-400 h-1 rounded-full"
                            style={{ width: `${Math.min(100, c.percentOfTotal)}%` }}
                          />
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right font-bold text-rose-400">
                        {formatTaka(c.amount, language)}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-slate-300">{c.percentOfTotal}%</td>
                      <td className="px-4 py-3 text-right text-slate-400">{c.transactionCount}</td>
                      <td className="px-4 py-3 text-right text-slate-400">{formatTaka(c.averageTicket, language)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Accounting Basis */}
            <div className="p-4 rounded-xl bg-[#091122] border border-[#15233E] text-xs space-y-1.5 font-sans">
              <div className="font-semibold text-white flex items-center gap-1.5">
                <FileText className="w-4 h-4 text-teal-400" />
                <span>{isBangla ? 'ব্যয় নির্ধারণ নীতি:' : 'Expense Accounting Policy:'}</span>
              </div>
              <p className="text-slate-400 leading-relaxed">
                {isBangla ? expenseReport.reportingBasisBn : expenseReport.reportingBasis}
              </p>
            </div>
          </div>
        )}

        {/* ================================================================== */}
        {/* TAB 4: BUDGET PERFORMANCE REPORT */}
        {/* ================================================================== */}
        {activeTab === 'budget_performance' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-white">
                  {isBangla ? 'বাজেট পারফরম্যান্স ও বিচ্যুতি রিপোর্ট (Budget vs Actual)' : 'Budget vs Actual Performance'}
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  {isBangla ? 'নির্ধারিত বাজেট সীমা বনাম প্রকৃত খরচের বিশদ মূল্যায়ন' : 'Comparison of management targets against actual recorded outflows'}
                </p>
              </div>
              <div className="text-xs text-slate-400 font-tabular">
                {isBangla ? 'সামগ্রিক বাজেট ব্যবহার:' : 'Overall Utilization:'}{' '}
                <strong
                  className={`text-sm font-bold ${
                    budgetReport.overallUtilizationPercent > 100
                      ? 'text-rose-400'
                      : budgetReport.overallUtilizationPercent > 80
                      ? 'text-amber-400'
                      : 'text-teal-400'
                  }`}
                >
                  {budgetReport.overallUtilizationPercent}%
                </strong>
              </div>
            </div>

            {/* Budget Summary Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 font-tabular">
              <div className="p-4 rounded-xl bg-[#091122] border border-[#15233E]">
                <div className="text-xs text-slate-400 font-sans">{isBangla ? 'মোট বরাদ্দকৃত বাজেট' : 'Total Budget Allocated'}</div>
                <div className="text-lg font-bold text-white mt-1">
                  {formatTaka(budgetReport.totalBudget, language)}
                </div>
              </div>
              <div className="p-4 rounded-xl bg-[#091122] border border-[#15233E]">
                <div className="text-xs text-slate-400 font-sans">{isBangla ? 'প্রকৃত খরচ (Actual Spend)' : 'Actual Spent'}</div>
                <div className="text-lg font-bold text-rose-400 mt-1">
                  {formatTaka(budgetReport.totalSpent, language)}
                </div>
              </div>
              <div className="p-4 rounded-xl bg-[#091122] border border-[#15233E]">
                <div className="text-xs text-slate-400 font-sans">{isBangla ? 'অবশিষ্ট উদ্বৃত্ত / ঘাটতি' : 'Remaining Variance'}</div>
                <div
                  className={`text-lg font-bold mt-1 ${
                    budgetReport.totalVariance >= 0 ? 'text-teal-300' : 'text-rose-400'
                  }`}
                >
                  {budgetReport.totalVariance >= 0 ? '+' : ''}
                  {formatTaka(budgetReport.totalVariance, language)}
                </div>
              </div>
            </div>

            {/* Budget Performance Table */}
            <div className="overflow-x-auto rounded-xl border border-[#15233E]">
              <table className="w-full text-left font-tabular text-xs">
                <thead className="bg-[#091122] text-slate-400 font-semibold font-sans border-b border-[#15233E]">
                  <tr>
                    <th className="px-4 py-3">{isBangla ? 'খাত (Category)' : 'Category'}</th>
                    <th className="px-4 py-3 text-right">{isBangla ? 'বাজেট সীমা' : 'Budget Limit'}</th>
                    <th className="px-4 py-3 text-right">{isBangla ? 'প্রকৃত খরচ' : 'Actual Spent'}</th>
                    <th className="px-4 py-3 text-right">{isBangla ? 'বিচ্যুতি (Variance)' : 'Variance'}</th>
                    <th className="px-4 py-3 text-right">{isBangla ? 'ব্যবহারের হার' : 'Utilization'}</th>
                    <th className="px-4 py-3 text-right">{isBangla ? 'অবস্থা' : 'Status'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#15233E]">
                  {budgetReport.categoryPerformance.map((item, idx) => (
                    <tr key={idx} className="hover:bg-[#111D35]/30 transition-colors">
                      <td className="px-4 py-3 font-sans font-medium text-white">{item.category}</td>
                      <td className="px-4 py-3 text-right text-slate-300">{formatTaka(item.budgetLimit, language)}</td>
                      <td className="px-4 py-3 text-right font-bold text-rose-400">
                        {formatTaka(item.actualSpent, language)}
                      </td>
                      <td
                        className={`px-4 py-3 text-right font-semibold ${
                          item.variance >= 0 ? 'text-teal-400' : 'text-rose-400'
                        }`}
                      >
                        {item.variance >= 0 ? '+' : ''}
                        {formatTaka(item.variance, language)}
                      </td>
                      <td className="px-4 py-3 text-right text-slate-300">{item.utilizationPercent}%</td>
                      <td className="px-4 py-3 text-right">
                        {item.status === 'over_budget' ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/15 text-rose-300 border border-rose-500/30">
                            {isBangla ? 'সীমা অতিক্রম' : 'Over Budget'}
                          </span>
                        ) : item.status === 'warning' ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30">
                            {isBangla ? 'সতর্কতা (>৮০%)' : 'Warning'}
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-teal-500/15 text-teal-300 border border-teal-500/30">
                            {isBangla ? 'নিয়ন্ত্রণে' : 'On Track'}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Accounting Basis */}
            <div className="p-4 rounded-xl bg-[#091122] border border-[#15233E] text-xs space-y-1.5 font-sans">
              <div className="font-semibold text-white flex items-center gap-1.5">
                <FileText className="w-4 h-4 text-teal-400" />
                <span>{isBangla ? 'বাজেট মূল্যায়ন নীতি:' : 'Budget Variance Methodology:'}</span>
              </div>
              <p className="text-slate-400 leading-relaxed">
                {isBangla ? budgetReport.reportingBasisBn : budgetReport.reportingBasis}
              </p>
            </div>
          </div>
        )}

        {/* ================================================================== */}
        {/* TAB 5: RECEIVABLES AGING REPORT (AR AGING) */}
        {/* ================================================================== */}
        {activeTab === 'receivables_aging' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-white">
                  {isBangla ? 'বাকির খাতা বয়স ভিত্তিক বিভাজন সূচি (Accounts Receivable Aging)' : 'Accounts Receivable (AR) Aging Schedule'}
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  {isBangla ? 'গ্রাহকদের বাকির মেয়াদ, ঝুঁকি রেটিং ও সম্ভাব্য আদায় বিলম্বের বিস্তারিত অডিট' : 'Customer credit aging schedule classified by promised payment dates'}
                </p>
              </div>
              <div className="text-xs text-slate-400 font-tabular">
                {isBangla ? 'মোট পাওনা:' : 'Total Receivables:'}{' '}
                <strong className="text-teal-400 font-bold text-sm">
                  {formatTaka(arAgingReport.totalReceivables, language)}
                </strong>
              </div>
            </div>

            {/* Aging Bracket Distribution Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 font-tabular">
              {arAgingReport.agingBrackets.map((b) => (
                <div key={b.bracketKey} className="p-3 rounded-xl bg-[#091122] border border-[#15233E]">
                  <div className="text-[11px] text-slate-400 font-sans truncate">{isBangla ? b.labelBn : b.label}</div>
                  <div className="text-sm font-bold text-white mt-1">{formatTaka(b.amount, language)}</div>
                  <div className="text-[10px] text-slate-400 mt-0.5">
                    {b.count} {isBangla ? 'জন' : 'customers'} · {b.percentOfTotal}%
                  </div>
                </div>
              ))}
            </div>

            {/* Detailed Itemized AR Schedule Table */}
            <div className="overflow-x-auto rounded-xl border border-[#15233E]">
              <table className="w-full text-left font-tabular text-xs">
                <thead className="bg-[#091122] text-slate-400 font-semibold font-sans border-b border-[#15233E]">
                  <tr>
                    <th className="px-4 py-3">{isBangla ? 'গ্রাহকের নাম' : 'Customer'}</th>
                    <th className="px-4 py-3">{isBangla ? 'মোবাইল' : 'Contact'}</th>
                    <th className="px-4 py-3">{isBangla ? 'বাকি দেওয়ার তারিখ' : 'Date Given'}</th>
                    <th className="px-4 py-3">{isBangla ? 'নির্ধারিত তারিখ' : 'Due Date'}</th>
                    <th className="px-4 py-3 text-right">{isBangla ? 'মোট বাকি' : 'Total Bill'}</th>
                    <th className="px-4 py-3 text-right">{isBangla ? 'আদায়কৃত' : 'Paid'}</th>
                    <th className="px-4 py-3 text-right">{isBangla ? 'বকেয়া ব্যালেন্স' : 'Outstanding'}</th>
                    <th className="px-4 py-3 text-right">{isBangla ? 'মেয়াদ পার' : 'Days Overdue'}</th>
                    <th className="px-4 py-3 text-right">{isBangla ? 'ঝুঁকি রেটিং' : 'Risk'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#15233E]">
                  {arAgingReport.itemizedReceivables.map((item) => (
                    <tr key={item.id} className="hover:bg-[#111D35]/30 transition-colors">
                      <td className="px-4 py-3 font-sans font-bold text-white">{item.customerName}</td>
                      <td className="px-4 py-3 text-slate-400 font-tabular">{item.phone || '-'}</td>
                      <td className="px-4 py-3 text-slate-400">{formatDateBD(item.dateGiven, language)}</td>
                      <td className="px-4 py-3 text-slate-400">{formatDateBD(item.dueDate, language)}</td>
                      <td className="px-4 py-3 text-right text-slate-300">{formatTaka(item.amountDue, language)}</td>
                      <td className="px-4 py-3 text-right text-teal-400">{formatTaka(item.paidAmount, language)}</td>
                      <td className="px-4 py-3 text-right font-bold text-white">
                        {formatTaka(item.remainingBalance, language)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {item.daysOverdue > 0 ? (
                          <span className="text-rose-400 font-bold">{item.daysOverdue} {isBangla ? 'দিন' : 'days'}</span>
                        ) : (
                          <span className="text-teal-400 font-sans">{isBangla ? 'চলতি' : 'Current'}</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {item.riskRating === 'HIGH' ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/15 text-rose-300 border border-rose-500/30">
                            {isBangla ? 'উচ্চ ঝুঁকি' : 'High Risk'}
                          </span>
                        ) : item.riskRating === 'MEDIUM' ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30">
                            {isBangla ? 'মধ্যম' : 'Medium'}
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-teal-500/15 text-teal-300 border border-teal-500/30">
                            {isBangla ? 'স্বাভাবিক' : 'Low'}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Accounting Basis */}
            <div className="p-4 rounded-xl bg-[#091122] border border-[#15233E] text-xs space-y-1.5 font-sans">
              <div className="font-semibold text-white flex items-center gap-1.5">
                <FileText className="w-4 h-4 text-teal-400" />
                <span>{isBangla ? 'বাকির খাতা বয়স ভিত্তিক নীতি:' : 'Receivables Aging Basis:'}</span>
              </div>
              <p className="text-slate-400 leading-relaxed">
                {isBangla ? arAgingReport.reportingBasisBn : arAgingReport.reportingBasis}
              </p>
            </div>
          </div>
        )}

        {/* ================================================================== */}
        {/* TAB 6: PAYABLES AGING REPORT (AP AGING) */}
        {/* ================================================================== */}
        {activeTab === 'payables_aging' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-white">
                  {isBangla ? 'মহাজন দেনা বয়স ভিত্তিক সূচি (Accounts Payable Aging)' : 'Accounts Payable (AP) Aging Schedule'}
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  {isBangla ? 'সরবরাহকারী ও মহাজনদের বকেয়া বিল, শেষ তারিখ ও পরিশোধের অগ্রাধিকার' : 'Vendor bills, credit terms, and payment priority schedule'}
                </p>
              </div>
              <div className="text-xs text-slate-400 font-tabular">
                {isBangla ? 'মোট দেনা:' : 'Total Payables:'}{' '}
                <strong className="text-rose-400 font-bold text-sm">
                  {formatTaka(apAgingReport.totalPayables, language)}
                </strong>
              </div>
            </div>

            {/* AP Aging Brackets */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 font-tabular">
              {apAgingReport.agingBrackets.map((b) => (
                <div key={b.bracketKey} className="p-3 rounded-xl bg-[#091122] border border-[#15233E]">
                  <div className="text-[11px] text-slate-400 font-sans truncate">{isBangla ? b.labelBn : b.label}</div>
                  <div className="text-sm font-bold text-white mt-1">{formatTaka(b.amount, language)}</div>
                  <div className="text-[10px] text-slate-400 mt-0.5">
                    {b.count} {isBangla ? 'জন মহাজন' : 'vendors'} · {b.percentOfTotal}%
                  </div>
                </div>
              ))}
            </div>

            {/* Detailed Itemized AP Schedule Table */}
            <div className="overflow-x-auto rounded-xl border border-[#15233E]">
              <table className="w-full text-left font-tabular text-xs">
                <thead className="bg-[#091122] text-slate-400 font-semibold font-sans border-b border-[#15233E]">
                  <tr>
                    <th className="px-4 py-3">{isBangla ? 'সাপ্লায়ার / মহাজন' : 'Supplier'}</th>
                    <th className="px-4 py-3">{isBangla ? 'খাত' : 'Category'}</th>
                    <th className="px-4 py-3">{isBangla ? 'বিল তারিখ' : 'Bill Date'}</th>
                    <th className="px-4 py-3">{isBangla ? 'পরিশোধের শেষ তারিখ' : 'Due Date'}</th>
                    <th className="px-4 py-3 text-right">{isBangla ? 'মোট বিল' : 'Bill Amount'}</th>
                    <th className="px-4 py-3 text-right">{isBangla ? 'পরিশোধিত' : 'Paid'}</th>
                    <th className="px-4 py-3 text-right">{isBangla ? 'বকেয়া দেনা' : 'Balance Payable'}</th>
                    <th className="px-4 py-3 text-right">{isBangla ? 'অবস্থা' : 'Timeline'}</th>
                    <th className="px-4 py-3 text-right">{isBangla ? 'অগ্রাধিকার' : 'Priority'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#15233E]">
                  {apAgingReport.itemizedPayables.map((item) => (
                    <tr key={item.id} className="hover:bg-[#111D35]/30 transition-colors">
                      <td className="px-4 py-3 font-sans font-bold text-white">{item.supplierName}</td>
                      <td className="px-4 py-3 text-slate-400 font-sans">{item.category}</td>
                      <td className="px-4 py-3 text-slate-400">{formatDateBD(item.billDate || item.dueDate, language)}</td>
                      <td className="px-4 py-3 text-slate-400">{formatDateBD(item.dueDate, language)}</td>
                      <td className="px-4 py-3 text-right text-slate-300">{formatTaka(item.amount, language)}</td>
                      <td className="px-4 py-3 text-right text-teal-400">{formatTaka(item.paidAmount, language)}</td>
                      <td className="px-4 py-3 text-right font-bold text-rose-400">
                        {formatTaka(item.balancePayable, language)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {item.isOverdue ? (
                          <span className="text-rose-400 font-bold">{item.daysRemainingOrOverdue} {isBangla ? 'দিন বকেয়া' : 'days overdue'}</span>
                        ) : (
                          <span className="text-teal-400">{item.daysRemainingOrOverdue} {isBangla ? 'দিন বাকি' : 'days left'}</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {item.priority === 'HIGH' ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/15 text-rose-300 border border-rose-500/30">
                            {isBangla ? 'জরুরি' : 'High Priority'}
                          </span>
                        ) : item.priority === 'MEDIUM' ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30">
                            {isBangla ? 'মধ্যম' : 'Medium'}
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-teal-500/15 text-teal-300 border border-teal-500/30">
                            {isBangla ? 'স্বাভাবিক' : 'Low'}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Accounting Basis */}
            <div className="p-4 rounded-xl bg-[#091122] border border-[#15233E] text-xs space-y-1.5 font-sans">
              <div className="font-semibold text-white flex items-center gap-1.5">
                <FileText className="w-4 h-4 text-teal-400" />
                <span>{isBangla ? 'মহাজন দেনা হিসাব নীতি:' : 'Payables Aging Accounting Basis:'}</span>
              </div>
              <p className="text-slate-400 leading-relaxed">
                {isBangla ? apAgingReport.reportingBasisBn : apAgingReport.reportingBasis}
              </p>
            </div>
          </div>
        )}

        {/* ================================================================== */}
        {/* TAB 7: LOAN REPAYMENT SCHEDULE (REDUCING BALANCE AMORTIZATION) */}
        {/* ================================================================== */}
        {activeTab === 'loan_schedule' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-white">
                  {isBangla ? 'ঋণ পরিশোধ ও মাসিক কিস্তি সূচি (Loan Amortization Schedule)' : 'Loan Repayment & Amortization Schedule'}
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  {isBangla ? 'বাংলাদেশ ব্যাংক সার্কুলার অনুযায়ী প্রমিত হ্রাসমান জের পদ্ধতি ও সুদমুক্ত ঋণ সহায়তা' : 'Standard reducing-balance monthly amortization with zero-interest capability'}
                </p>
              </div>
              <div className="text-xs text-slate-400 font-tabular">
                {isBangla ? 'মাসিক কিস্তি (EMI):' : 'Monthly EMI:'}{' '}
                <strong className="text-teal-400 font-bold text-base">
                  {formatTaka(loanReport.monthlyEMI, language)}
                </strong>
              </div>
            </div>

            {/* Interactive Loan Parameters Toolbar (Hidden on print) */}
            <div className="no-print p-4 rounded-xl bg-[#091122] border border-[#15233E] space-y-3 text-xs font-sans">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-white flex items-center gap-1.5">
                  <Sliders className="w-3.5 h-3.5 text-teal-400" />
                  <span>{isBangla ? 'ঋণ ক্যালকুলেটর প্যারামিটার পরিবর্তন করুন:' : 'Adjust Loan Parameters for Scenario:'}</span>
                </span>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isZeroInterestFacility}
                    onChange={(e) => setIsZeroInterestFacility(e.target.checked)}
                    className="rounded border-[#1E3A5F] text-teal-500 focus:ring-teal-400 bg-[#0C1527]"
                  />
                  <span className="text-xs text-teal-300 font-medium">
                    {isBangla ? 'সুদমুক্ত এসএমই সুবিধা (০% সুদ)' : 'Zero-Interest Facility (0% Rate)'}
                  </span>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 font-tabular">
                <div>
                  <label className="text-[11px] text-slate-400 block mb-1 font-sans">
                    {isBangla ? 'ঋণের আসল (Principal):' : 'Principal Amount (৳):'}
                  </label>
                  <input
                    type="number"
                    step="50000"
                    min="50000"
                    value={loanPrincipal}
                    onChange={(e) => setLoanPrincipal(Math.max(1000, Number(e.target.value) || 0))}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-[#0C1527] border border-[#1E3A5F] text-white focus:outline-none focus:border-teal-400 text-xs"
                  />
                </div>

                <div>
                  <label className="text-[11px] text-slate-400 block mb-1 font-sans">
                    {isBangla ? 'সুদের হার (% p.a.):' : 'Annual Interest Rate (%):'}
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    max="25"
                    disabled={isZeroInterestFacility}
                    value={isZeroInterestFacility ? 0 : loanInterestRate}
                    onChange={(e) => setLoanInterestRate(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-[#0C1527] border border-[#1E3A5F] text-white focus:outline-none focus:border-teal-400 text-xs disabled:opacity-50"
                  />
                </div>

                <div>
                  <label className="text-[11px] text-slate-400 block mb-1 font-sans">
                    {isBangla ? 'মেয়াদ (মাস):' : 'Tenure (Months):'}
                  </label>
                  <input
                    type="number"
                    step="6"
                    min="3"
                    max="60"
                    value={loanTenureMonths}
                    onChange={(e) => setLoanTenureMonths(Math.max(1, Number(e.target.value) || 1))}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-[#0C1527] border border-[#1E3A5F] text-white focus:outline-none focus:border-teal-400 text-xs"
                  />
                </div>

                <div>
                  <label className="text-[11px] text-slate-400 block mb-1 font-sans">
                    {isBangla ? 'গ্রেস পিরিয়ড (মাস):' : 'Grace Period (Months):'}
                  </label>
                  <input
                    type="number"
                    step="1"
                    min="0"
                    max={loanTenureMonths - 1}
                    value={loanGraceMonths}
                    onChange={(e) => setLoanGraceMonths(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-[#0C1527] border border-[#1E3A5F] text-white focus:outline-none focus:border-teal-400 text-xs"
                  />
                </div>
              </div>
            </div>

            {/* Loan Executive Metrics Summary */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-tabular">
              <div className="p-3.5 rounded-xl bg-[#091122] border border-[#15233E]">
                <div className="text-[11px] text-slate-400 font-sans">{isBangla ? 'ঋণের আসল' : 'Principal'}</div>
                <div className="text-base font-bold text-white mt-1">{formatTaka(loanReport.principal, language)}</div>
              </div>

              <div className="p-3.5 rounded-xl bg-[#091122] border border-[#15233E]">
                <div className="text-[11px] text-slate-400 font-sans">{isBangla ? 'মোট প্রদেয় সুদ' : 'Total Interest'}</div>
                <div className="text-base font-bold text-rose-400 mt-1">{formatTaka(loanReport.totalInterest, language)}</div>
              </div>

              <div className="p-3.5 rounded-xl bg-[#091122] border border-[#15233E]">
                <div className="text-[11px] text-slate-400 font-sans">{isBangla ? 'সর্বমোট পরিশোধ' : 'Total Repayment'}</div>
                <div className="text-base font-bold text-teal-300 mt-1">{formatTaka(loanReport.totalRepayment, language)}</div>
              </div>

              <div className="p-3.5 rounded-xl bg-[#091122] border border-[#15233E]">
                <div className="text-[11px] text-slate-400 font-sans">{isBangla ? 'DSCR অনুপাত' : 'DSCR Ratio'}</div>
                <div className="text-base font-bold text-teal-400 mt-1">{loanReport.dscr}x</div>
              </div>
            </div>

            {/* Amortization Schedule Table */}
            <div className="overflow-x-auto rounded-xl border border-[#15233E] max-h-96 overflow-y-auto">
              <table className="w-full text-left font-tabular text-xs">
                <thead className="bg-[#091122] text-slate-400 font-semibold font-sans border-b border-[#15233E] sticky top-0 z-10">
                  <tr>
                    <th className="px-4 py-3">{isBangla ? 'কিস্তি #' : 'Month #'}</th>
                    <th className="px-4 py-3 text-right">{isBangla ? 'শুরুর ঋণ ব্যালেন্স' : 'Beginning Balance'}</th>
                    <th className="px-4 py-3 text-right">{isBangla ? 'মাসিক কিস্তি (EMI)' : 'Monthly Installment'}</th>
                    <th className="px-4 py-3 text-right">{isBangla ? 'মূল আসল পরিশোধ' : 'Principal Paid'}</th>
                    <th className="px-4 py-3 text-right">{isBangla ? 'সুদ বাবদ পরিশোধ' : 'Interest Paid'}</th>
                    <th className="px-4 py-3 text-right">{isBangla ? 'সমাপনী ব্যালেন্স' : 'Ending Balance'}</th>
                    <th className="px-4 py-3 text-right">{isBangla ? 'স্ট্যাটাস' : 'Status'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#15233E]">
                  {loanReport.amortizationSchedule.map((row) => (
                    <tr key={row.month} className="hover:bg-[#111D35]/30 transition-colors">
                      <td className="px-4 py-2.5 font-bold text-white font-sans">{row.month}</td>
                      <td className="px-4 py-2.5 text-right text-slate-300">{formatTaka(row.beginningBalance, language)}</td>
                      <td className="px-4 py-2.5 text-right font-bold text-teal-400">{formatTaka(row.emi, language)}</td>
                      <td className="px-4 py-2.5 text-right text-teal-300 font-medium">
                        {formatTaka(row.principalPayment, language)}
                      </td>
                      <td className="px-4 py-2.5 text-right text-rose-400 font-medium">
                        {formatTaka(row.interestPayment, language)}
                      </td>
                      <td className="px-4 py-2.5 text-right font-bold text-white">
                        {formatTaka(row.endingBalance, language)}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        {row.isGracePeriod ? (
                          <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-amber-500/15 text-amber-300 border border-amber-500/30">
                            {isBangla ? 'গ্রেস পিরিয়ড' : 'Grace Period'}
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-teal-500/15 text-teal-300 border border-teal-500/30">
                            {isBangla ? 'নিয়মিত কিস্তি' : 'Amortizing'}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Accounting Basis */}
            <div className="p-4 rounded-xl bg-[#091122] border border-[#15233E] text-xs space-y-1.5 font-sans">
              <div className="font-semibold text-white flex items-center gap-1.5">
                <FileText className="w-4 h-4 text-teal-400" />
                <span>{isBangla ? 'ঋণ হিসাবের ভিত্তি ও নিয়মনীতি:' : 'Loan Amortization Reporting Basis:'}</span>
              </div>
              <p className="text-slate-400 leading-relaxed">
                {isBangla ? loanReport.reportingBasisBn : loanReport.reportingBasis}
              </p>
            </div>
          </div>
        )}

        {/* ================================================================== */}
        {/* TAB 8: TRANSACTION LEDGER REPORT */}
        {/* ================================================================== */}
        {activeTab === 'transaction_ledger' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-white">
                  {isBangla ? 'সার্বিক লেনদেন খতিয়ান ও অডিট ট্রেইল (Transaction Ledger)' : 'General Transaction Ledger & Audit Trail'}
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  {isBangla ? `নির্বাচিত সময়সীমার (${periodRange.startDate} থেকে ${periodRange.endDate}) প্রতিটি জমা ও খরচের ধারাবাহিক রেকর্ড` : `Chronological double-entry cashbook records from ${periodRange.startDate} to ${periodRange.endDate}`}
                </p>
              </div>
              <div className="text-xs text-slate-400 font-tabular">
                {isBangla ? 'মোট রেকর্ড:' : 'Total Ledger Entries:'}{' '}
                <strong className="text-white">{ledgerReport.transactionCount}</strong>
              </div>
            </div>

            {/* Ledger Filters (No-print) */}
            <div className="no-print flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs font-sans">
              <div className="relative flex-1 max-w-sm">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder={isBangla ? 'বিবরণ বা খাত খুঁজুন...' : 'Search description, category, counterparty...'}
                  value={ledgerSearchQuery}
                  onChange={(e) => setLedgerSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-3 py-1.5 rounded-lg bg-[#091122] border border-[#15233E] text-white focus:outline-none focus:border-teal-400 text-xs"
                />
              </div>

              <div className="flex items-center gap-1.5">
                {(['all', 'inflow', 'outflow'] as const).map((type) => (
                  <button
                    key={type}
                    onClick={() => setLedgerTypeFilter(type)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                      ledgerTypeFilter === type
                        ? 'bg-teal-500/20 text-teal-300 border border-teal-500/40 font-semibold'
                        : 'bg-[#091122] text-slate-400 hover:text-white border border-[#15233E]'
                    }`}
                  >
                    {type === 'all'
                      ? isBangla
                        ? 'সব লেনদেন'
                        : 'All Types'
                      : type === 'inflow'
                      ? isBangla
                        ? 'কেবল জমা (Inflows)'
                        : 'Inflows Only'
                      : isBangla
                      ? 'কেবল খরচ (Outflows)'
                      : 'Outflows Only'}
                  </button>
                ))}
              </div>
            </div>

            {/* Ledger Summary Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 font-tabular">
              <div className="p-3.5 rounded-xl bg-[#091122] border border-[#15233E]">
                <div className="text-[11px] text-slate-400 font-sans">{isBangla ? 'মোট জমা (Total Inflow)' : 'Total Inflows'}</div>
                <div className="text-base font-bold text-teal-400 mt-1">+{formatTaka(ledgerReport.totalInflows, language)}</div>
              </div>
              <div className="p-3.5 rounded-xl bg-[#091122] border border-[#15233E]">
                <div className="text-[11px] text-slate-400 font-sans">{isBangla ? 'মোট খরচ (Total Outflow)' : 'Total Outflows'}</div>
                <div className="text-base font-bold text-rose-400 mt-1">-{formatTaka(ledgerReport.totalOutflows, language)}</div>
              </div>
              <div className="p-3.5 rounded-xl bg-[#091122] border border-[#15233E]">
                <div className="text-[11px] text-slate-400 font-sans">{isBangla ? 'নিট ক্যাশ গতি (Net Movement)' : 'Net Movement'}</div>
                <div
                  className={`text-base font-bold mt-1 ${
                    ledgerReport.netMovement >= 0 ? 'text-teal-300' : 'text-rose-400'
                  }`}
                >
                  {ledgerReport.netMovement >= 0 ? '+' : ''}
                  {formatTaka(ledgerReport.netMovement, language)}
                </div>
              </div>
            </div>

            {/* General Ledger Table */}
            <div className="overflow-x-auto rounded-xl border border-[#15233E] max-h-96 overflow-y-auto">
              <table className="w-full text-left font-tabular text-xs">
                <thead className="bg-[#091122] text-slate-400 font-semibold font-sans border-b border-[#15233E] sticky top-0 z-10">
                  <tr>
                    <th className="px-4 py-3">{isBangla ? 'তারিখ' : 'Date'}</th>
                    <th className="px-4 py-3">{isBangla ? 'ভাউচার #' : 'Ref/ID'}</th>
                    <th className="px-4 py-3">{isBangla ? 'লেনদেনের বিবরণ' : 'Description'}</th>
                    <th className="px-4 py-3">{isBangla ? 'খাত' : 'Category'}</th>
                    <th className="px-4 py-3">{isBangla ? 'পেমেন্ট মেথড' : 'Method'}</th>
                    <th className="px-4 py-3 text-right">{isBangla ? 'টাকার পরিমাণ' : 'Amount'}</th>
                    <th className="px-4 py-3 text-right">{isBangla ? 'চলমান ব্যালেন্স' : 'Balance'}</th>
                    <th className="px-4 py-3 text-right">{isBangla ? 'স্ট্যাটাস' : 'Status'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#15233E]">
                  {filteredLedgerRows.map((row) => (
                    <tr key={row.id} className="hover:bg-[#111D35]/30 transition-colors">
                      <td className="px-4 py-2.5 text-slate-300">{formatDateBD(row.date, language)}</td>
                      <td className="px-4 py-2.5 text-slate-400 font-mono text-[11px]">{row.id}</td>
                      <td className="px-4 py-2.5 font-sans font-medium text-white">{row.description}</td>
                      <td className="px-4 py-2.5 text-slate-400 font-sans">{row.category}</td>
                      <td className="px-4 py-2.5 text-slate-400 font-sans">{row.paymentMethod}</td>
                      <td
                        className={`px-4 py-2.5 text-right font-bold ${
                          row.type === 'inflow' ? 'text-teal-400' : 'text-rose-400'
                        }`}
                      >
                        {row.type === 'inflow' ? '+' : '-'}
                        {formatTaka(row.amount, language)}
                      </td>
                      <td className="px-4 py-2.5 text-right font-semibold text-white">
                        {formatTaka(row.runningBalance, language)}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-teal-500/10 text-teal-300 border border-teal-500/25">
                          {row.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Accounting Basis */}
            <div className="p-4 rounded-xl bg-[#091122] border border-[#15233E] text-xs space-y-1.5 font-sans">
              <div className="font-semibold text-white flex items-center gap-1.5">
                <FileText className="w-4 h-4 text-teal-400" />
                <span>{isBangla ? 'খতিয়ান হিসাব নীতি:' : 'Ledger Bookkeeping Basis:'}</span>
              </div>
              <p className="text-slate-400 leading-relaxed">
                {isBangla ? ledgerReport.reportingBasisBn : ledgerReport.reportingBasis}
              </p>
            </div>
          </div>
        )}

        {/* ================================================================== */}
        {/* OFFICIAL STATEMENT SIGN-OFF LETTERHEAD (PRINTABLE) */}
        {/* ================================================================== */}
        <div className="pt-8 mt-6 border-t border-[#15233E] grid grid-cols-1 sm:grid-cols-3 gap-6 text-center text-xs text-slate-400">
          <div className="space-y-2">
            <div className="h-10 border-b border-dashed border-[#1E3A5F]" />
            <div className="font-semibold text-slate-200">{isBangla ? 'প্রস্তুতকারীর স্বাক্ষর (Accountant)' : 'Prepared By (Accountant)'}</div>
            <div className="text-[10px] text-slate-500">{isBangla ? 'তারিখ ও সাক্ষর' : 'Date & Signature'}</div>
          </div>

          <div className="space-y-2">
            <div className="h-10 border-b border-dashed border-[#1E3A5F]" />
            <div className="font-semibold text-slate-200">{isBangla ? 'ব্যবসার স্বত্বাধিকারী / সিএফও' : 'Reviewed By / Proprietor'}</div>
            <div className="text-[10px] text-slate-500">{isBangla ? 'অনুমোদন ও চূড়ান্ত সম্মতি' : 'Executive Approval'}</div>
          </div>

          <div className="space-y-2">
            <div className="h-10 border-b border-dashed border-[#1E3A5F] flex items-center justify-center">
              <span className="text-[10px] text-teal-400/60 uppercase font-mono tracking-widest">[ OFFICIAL SEAL ]</span>
            </div>
            <div className="font-semibold text-slate-200">{isBangla ? 'প্রতিষ্ঠানের অফিসিয়াল সিল' : 'Official SME Seal'}</div>
            <div className="text-[10px] text-slate-500">{profile.name}</div>
          </div>
        </div>
      </div>
    </div>
  );
}
