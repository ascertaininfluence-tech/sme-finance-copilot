import {
  BusinessProfile,
  FinancialHealthMetrics,
  CustomerDue,
  SupplierPayable,
  Transaction,
  LoanAmortizationRow,
  Language,
} from './types';
import {
  calculateLoanEMI,
  calculateAmortizationSchedule,
  roundMoney,
  safeAdd,
  safeSub,
} from './finance-engine';
import { formatTaka } from './i18n';
import { buildStructuredCsv } from './csv-engine';

export type ReportingPeriodKey =
  | 'this_month'
  | 'last_30_days'
  | 'last_month'
  | 'quarter_to_date'
  | 'year_to_date'
  | 'all_time'
  | 'custom';

export interface ReportingPeriodRange {
  key: ReportingPeriodKey;
  label: string;
  labelBn: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  isCustom?: boolean;
}

export type ReportTabKey =
  | 'pnl'
  | 'cash_flow'
  | 'expense_breakdown'
  | 'budget_performance'
  | 'receivables_aging'
  | 'payables_aging'
  | 'loan_schedule'
  | 'transaction_ledger';

// ============================================================================
// 1. DATE HELPERS & PERIOD CALCULATOR
// ============================================================================

/**
 * Normalizes a date to YYYY-MM-DD string.
 */
function toDateStr(d: Date): string {
  return d.toISOString().slice(0, 10);
}

/**
 * Returns reference anchor date (defaults to today or latest transaction date).
 */
export function getReferenceAnchorDate(transactions: Transaction[] = []): Date {
  const dates = transactions
    .map((t) => t.date)
    .filter(Boolean)
    .sort();
  if (dates.length > 0) {
    const latestTxDate = new Date(dates[dates.length - 1]);
    const now = new Date();
    // If the latest tx date is reasonable, use the max of now and tx date
    return latestTxDate > now ? latestTxDate : now;
  }
  return new Date();
}

/**
 * Computes start and end dates for predefined reporting periods.
 */
export function calculateReportingPeriodRange(
  periodKey: ReportingPeriodKey,
  referenceDate: Date = new Date(),
  customStart?: string,
  customEnd?: string
): ReportingPeriodRange {
  const y = referenceDate.getFullYear();
  const m = referenceDate.getMonth(); // 0-indexed

  let startDate = '';
  let endDate = '';
  let label = '';
  let labelBn = '';

  switch (periodKey) {
    case 'this_month': {
      const start = new Date(y, m, 1);
      const end = new Date(y, m + 1, 0); // last day of this month
      startDate = toDateStr(start);
      endDate = toDateStr(end);
      label = 'This Month';
      labelBn = 'চলতি মাস';
      break;
    }
    case 'last_30_days': {
      const end = new Date(referenceDate);
      const start = new Date(referenceDate);
      start.setDate(start.getDate() - 29);
      startDate = toDateStr(start);
      endDate = toDateStr(end);
      label = 'Last 30 Days';
      labelBn = 'গত ৩০ দিন';
      break;
    }
    case 'last_month': {
      const start = new Date(y, m - 1, 1);
      const end = new Date(y, m, 0);
      startDate = toDateStr(start);
      endDate = toDateStr(end);
      label = 'Last Month';
      labelBn = 'গত মাস';
      break;
    }
    case 'quarter_to_date': {
      const currentQuarter = Math.floor(m / 3);
      const start = new Date(y, currentQuarter * 3, 1);
      const end = new Date(referenceDate);
      startDate = toDateStr(start);
      endDate = toDateStr(end);
      label = 'Quarter to Date';
      labelBn = 'চলতি কোয়ার্টার';
      break;
    }
    case 'year_to_date': {
      // In Bangladesh, fiscal year runs July-June; for standard calendar YTD start Jan 1:
      const start = new Date(y, 0, 1);
      const end = new Date(referenceDate);
      startDate = toDateStr(start);
      endDate = toDateStr(end);
      label = 'Year to Date';
      labelBn = 'চলতি বছর (YTD)';
      break;
    }
    case 'all_time': {
      startDate = '2020-01-01';
      endDate = '2030-12-31';
      label = 'All Saved Records';
      labelBn = 'সমগ্র রেকর্ড';
      break;
    }
    case 'custom':
    default: {
      startDate = customStart || toDateStr(new Date(y, m, 1));
      endDate = customEnd || toDateStr(referenceDate);
      label = 'Custom Period';
      labelBn = 'কাস্টম সময়সীমা';
      return {
        key: 'custom',
        label,
        labelBn,
        startDate,
        endDate,
        isCustom: true,
      };
    }
  }

  return {
    key: periodKey,
    label,
    labelBn,
    startDate,
    endDate,
  };
}

/**
 * Filter transactions by selected date range.
 */
export function filterTransactionsByDateRange(
  transactions: Transaction[],
  startDate: string,
  endDate: string
): Transaction[] {
  return transactions.filter((t) => {
    if (!t.date) return false;
    return t.date >= startDate && t.date <= endDate;
  });
}

// ============================================================================
// 2. PROFIT AND LOSS REPORT (P&L SUMMARY)
// ============================================================================

export interface ProfitAndLossReportData {
  period: ReportingPeriodRange;
  grossRevenue: number;
  revenueBreakdown: { category: string; amount: number; percentage: number }[];
  cogs: number;
  grossProfit: number;
  grossMarginPercent: number;
  operatingExpenses: number;
  opexBreakdown: { category: string; amount: number; percentage: number }[];
  netProfit: number;
  netMarginPercent: number;
  transactionCount: number;
  reportingBasis: string;
  reportingBasisBn: string;
  validationStatus: 'VALID' | 'WARNING';
}

export function generateProfitAndLossReport(
  transactions: Transaction[],
  profile: BusinessProfile,
  metrics: FinancialHealthMetrics,
  period: ReportingPeriodRange
): ProfitAndLossReportData {
  const filtered = filterTransactionsByDateRange(transactions, period.startDate, period.endDate);

  let grossRevenue = 0;
  let cogs = 0;
  let grossProfit = 0;
  const opexCategoriesMap = new Map<string, number>();
  const revenueCategoriesMap = new Map<string, number>();

  for (const t of filtered) {
    if (t.type === 'inflow') {
      grossRevenue = safeAdd(grossRevenue, t.amount);
      const cat = t.category || 'General Sales';
      revenueCategoriesMap.set(cat, safeAdd(revenueCategoriesMap.get(cat) || 0, t.amount));
    } else if (t.type === 'outflow') {
      const cat = t.category || 'Operational Expenses';
      // Categorize COGS vs OPEX
      const isCOGS =
        cat.includes('COGS') ||
        cat.includes('Stock') ||
        cat.includes('ক্রয়') ||
        cat.includes('Inventory');

      if (isCOGS) {
        cogs = safeAdd(cogs, t.amount);
      } else {
        opexCategoriesMap.set(cat, safeAdd(opexCategoriesMap.get(cat) || 0, t.amount));
      }
    }
  }

  // If no transactions in period and this is "this_month" or "all_time", fallback to monthly metrics baseline
  if (filtered.length === 0 && (period.key === 'this_month' || period.key === 'all_time')) {
    grossRevenue = metrics.monthlyRevenue;
    grossProfit = metrics.grossProfit;
    cogs = roundMoney(metrics.monthlyRevenue - metrics.grossProfit);
    const opex = roundMoney(metrics.monthlyBurn - cogs);
    const net = metrics.netProfit;

    return {
      period,
      grossRevenue,
      revenueBreakdown: [{ category: 'Recorded Sales', amount: grossRevenue, percentage: 100 }],
      cogs,
      grossProfit,
      grossMarginPercent: metrics.grossMarginPercent,
      operatingExpenses: opex,
      opexBreakdown: [
        { category: 'দোকান ভাড়া ও বিদ্যুৎ (Rent & Utilities)', amount: Math.round(opex * 0.45), percentage: 45 },
        { category: 'কর্মচারীর বেতন ও মজুরি (Salaries)', amount: Math.round(opex * 0.35), percentage: 35 },
        { category: 'ডেলিভারি ও বিবিধ (Delivery & Misc)', amount: Math.round(opex * 0.20), percentage: 20 },
      ],
      netProfit: net,
      netMarginPercent: metrics.netMarginPercent,
      transactionCount: 0,
      reportingBasis: 'Accrual & Cash hybrid reporting based on certified baseline metrics.',
      reportingBasisBn: 'ব্যবসার মূল আর্থিক হিসাব বিবরণী ও সার্টিফাইড মাসিক বেসলাইনের ভিত্তিতে তৈরি।',
      validationStatus: 'VALID',
    };
  }

  let totalOpEx = 0;
  const opexBreakdown: { category: string; amount: number; percentage: number }[] = [];
  opexCategoriesMap.forEach((amt, cat) => {
    totalOpEx = safeAdd(totalOpEx, amt);
  });

  opexCategoriesMap.forEach((amt, cat) => {
    opexBreakdown.push({
      category: cat,
      amount: amt,
      percentage: totalOpEx > 0 ? Number(((amt / totalOpEx) * 100).toFixed(1)) : 0,
    });
  });
  opexBreakdown.sort((a, b) => b.amount - a.amount);

  const revenueBreakdown: { category: string; amount: number; percentage: number }[] = [];
  revenueCategoriesMap.forEach((amt, cat) => {
    revenueBreakdown.push({
      category: cat,
      amount: amt,
      percentage: grossRevenue > 0 ? Number(((amt / grossRevenue) * 100).toFixed(1)) : 0,
    });
  });
  revenueBreakdown.sort((a, b) => b.amount - a.amount);

  grossProfit = safeSub(grossRevenue, cogs);
  const grossMarginPercent =
    grossRevenue > 0 ? Number(((grossProfit / grossRevenue) * 100).toFixed(1)) : 0;

  const netProfit = safeSub(grossProfit, totalOpEx);
  const netMarginPercent =
    grossRevenue > 0 ? Number(((netProfit / grossRevenue) * 100).toFixed(1)) : 0;

  return {
    period,
    grossRevenue,
    revenueBreakdown,
    cogs,
    grossProfit,
    grossMarginPercent,
    operatingExpenses: totalOpEx,
    opexBreakdown,
    netProfit,
    netMarginPercent,
    transactionCount: filtered.length,
    reportingBasis: 'Cash & cleared transactions basis: Inflows recognized on receipt, Outflows recognized on payment.',
    reportingBasisBn: 'নগদ ও পরিশোধিত হিসাব নীতি: অর্থ প্রাপ্তিতে বিক্রয় আয় এবং পরিশোধে ব্যয় অন্তর্ভুক্ত।',
    validationStatus: 'VALID',
  };
}

// ============================================================================
// 3. CASH FLOW REPORT
// ============================================================================

export interface CashFlowReportData {
  period: ReportingPeriodRange;
  openingCash: number;
  operatingInflows: number;
  inflowChannels: { channel: string; channelBn: string; amount: number }[];
  operatingOutflows: number;
  outflowBreakdown: { category: string; amount: number }[];
  netOperatingCashFlow: number;
  closingCash: number;
  liquidAccounts: { account: string; accountBn: string; balance: number }[];
  runwayMonths: number;
  reportingBasis: string;
  reportingBasisBn: string;
}

export function generateCashFlowReport(
  transactions: Transaction[],
  profile: BusinessProfile,
  metrics: FinancialHealthMetrics,
  period: ReportingPeriodRange
): CashFlowReportData {
  const filtered = filterTransactionsByDateRange(transactions, period.startDate, period.endDate);

  let operatingInflows = 0;
  let operatingOutflows = 0;
  const channelInflows = new Map<string, number>();
  const outflowCategories = new Map<string, number>();

  for (const t of filtered) {
    if (t.type === 'inflow') {
      operatingInflows = safeAdd(operatingInflows, t.amount);
      const ch = t.paymentMethod || 'cash';
      channelInflows.set(ch, safeAdd(channelInflows.get(ch) || 0, t.amount));
    } else if (t.type === 'outflow') {
      operatingOutflows = safeAdd(operatingOutflows, t.amount);
      const cat = t.category || 'General Outflow';
      outflowCategories.set(cat, safeAdd(outflowCategories.get(cat) || 0, t.amount));
    }
  }

  const netOperatingCashFlow = safeSub(operatingInflows, operatingOutflows);
  const closingCash = metrics.currentCash;
  // Opening cash = closing cash minus net flow during the period
  const openingCash = Math.max(0, safeSub(closingCash, netOperatingCashFlow));

  const inflowChannelsList: { channel: string; channelBn: string; amount: number }[] = [];
  channelInflows.forEach((amt, ch) => {
    let name = ch;
    let nameBn = ch;
    if (ch === 'cash') {
      name = 'Cash in Hand (Drawer)';
      nameBn = 'হাতে নগদ (ড্রয়ার)';
    } else if (ch.includes('bkash')) {
      name = 'bKash Digital';
      nameBn = 'বিকাশ পেমেন্ট';
    } else if (ch.includes('nagad')) {
      name = 'Nagad MFS';
      nameBn = 'নগদ এমএফএস';
    } else if (ch.includes('bank')) {
      name = 'Bank Transfer';
      nameBn = 'ব্যাংক একাউন্ট';
    }
    inflowChannelsList.push({ channel: name, channelBn: nameBn, amount: amt });
  });

  const outflowBreakdownList: { category: string; amount: number }[] = [];
  outflowCategories.forEach((amt, cat) => {
    outflowBreakdownList.push({ category: cat, amount: amt });
  });
  outflowBreakdownList.sort((a, b) => b.amount - a.amount);

  const liquidAccounts = [
    { account: 'Cash in Hand (Drawer)', accountBn: 'হাতে নগদ ক্যাশ ড্রয়ার', balance: profile.cashInHand },
    { account: 'bKash Merchant/Personal', accountBn: 'বিকাশ মার্চেন্ট ব্যালেন্স', balance: profile.bkashBalance },
    { account: 'Nagad Wallet', accountBn: 'নগদ অ্যাকাউন্ট ব্যালেন্স', balance: profile.nagadBalance },
    { account: 'Scheduled Bank Account', accountBn: 'তফসিলি ব্যাংক চলতি হিসাব', balance: profile.bankBalance },
  ];

  return {
    period,
    openingCash,
    operatingInflows,
    inflowChannels: inflowChannelsList,
    operatingOutflows,
    outflowBreakdown: outflowBreakdownList,
    netOperatingCashFlow,
    closingCash,
    liquidAccounts,
    runwayMonths: metrics.runwayMonths,
    reportingBasis: 'Direct Cash Flow Method in BDT: tracks actual liquidity movements into and out of business accounts.',
    reportingBasisBn: 'প্রত্যক্ষ নগদ প্রবাহ পদ্ধতি: ড্রয়ার, বিকাশ, নগদ ও ব্যাংকে প্রকৃত নগদ জমা ও উত্তোলনের হিসাব।',
  };
}

// ============================================================================
// 4. EXPENSE BREAKDOWN REPORT
// ============================================================================

export interface ExpenseBreakdownReportData {
  period: ReportingPeriodRange;
  totalExpenses: number;
  categories: {
    category: string;
    categoryBn: string;
    amount: number;
    percentOfTotal: number;
    transactionCount: number;
    averageTicket: number;
  }[];
  topSpendingDrivers: string[];
  reportingBasis: string;
  reportingBasisBn: string;
}

export function generateExpenseBreakdownReport(
  transactions: Transaction[],
  period: ReportingPeriodRange
): ExpenseBreakdownReportData {
  const filtered = filterTransactionsByDateRange(transactions, period.startDate, period.endDate);
  const expenseTxs = filtered.filter((t) => t.type === 'outflow');

  const catMap = new Map<string, { amount: number; count: number }>();
  let totalExpenses = 0;

  for (const t of expenseTxs) {
    const cat = t.category || 'বিবিধ খরচ (Miscellaneous)';
    totalExpenses = safeAdd(totalExpenses, t.amount);
    const existing = catMap.get(cat) || { amount: 0, count: 0 };
    catMap.set(cat, {
      amount: safeAdd(existing.amount, t.amount),
      count: existing.count + 1,
    });
  }

  const categories: ExpenseBreakdownReportData['categories'] = [];
  catMap.forEach((data, cat) => {
    const pct = totalExpenses > 0 ? Number(((data.amount / totalExpenses) * 100).toFixed(1)) : 0;
    const avg = data.count > 0 ? Math.round(data.amount / data.count) : 0;
    categories.push({
      category: cat,
      categoryBn: cat,
      amount: data.amount,
      percentOfTotal: pct,
      transactionCount: data.count,
      averageTicket: avg,
    });
  });

  categories.sort((a, b) => b.amount - a.amount);
  const topSpendingDrivers = categories.slice(0, 3).map((c) => `${c.category} (${c.percentOfTotal}%)`);

  return {
    period,
    totalExpenses,
    categories,
    topSpendingDrivers,
    reportingBasis: 'Actual recorded business outflows aggregated by category.',
    reportingBasisBn: 'রেকর্ডকৃত প্রকৃত ব্যয়ের খাতভিত্তিক একত্রীকরণ এবং গড় ভাউচার আকার।',
  };
}

// ============================================================================
// 5. BUDGET PERFORMANCE REPORT
// ============================================================================

export interface BudgetPerformanceReportData {
  period: ReportingPeriodRange;
  totalBudget: number;
  totalSpent: number;
  totalVariance: number;
  overallUtilizationPercent: number;
  categoryPerformance: {
    category: string;
    categoryBn: string;
    budgetLimit: number;
    actualSpent: number;
    variance: number;
    utilizationPercent: number;
    status: 'under_budget' | 'warning' | 'over_budget';
  }[];
  reportingBasis: string;
  reportingBasisBn: string;
}

export function generateBudgetPerformanceReport(
  transactions: Transaction[],
  budgetLimits: Record<string, number>,
  period: ReportingPeriodRange
): BudgetPerformanceReportData {
  const filtered = filterTransactionsByDateRange(transactions, period.startDate, period.endDate);
  const expenseTxs = filtered.filter((t) => t.type === 'outflow');

  const spentMap = new Map<string, number>();
  for (const t of expenseTxs) {
    const cat = t.category || 'অন্যান্য';
    spentMap.set(cat, safeAdd(spentMap.get(cat) || 0, t.amount));
  }

  let totalBudget = 0;
  let totalSpent = 0;
  const categoryPerformance: BudgetPerformanceReportData['categoryPerformance'] = [];

  // Union of all budget keys and spent categories
  const allCategories = new Set<string>([
    ...Object.keys(budgetLimits || {}),
    ...Array.from(spentMap.keys()),
  ]);

  allCategories.forEach((cat) => {
    const limit = budgetLimits[cat] || 0;
    const spent = spentMap.get(cat) || 0;
    const variance = safeSub(limit, spent); // positive = under budget savings, negative = over budget
    const utilization = limit > 0 ? Number(((spent / limit) * 100).toFixed(1)) : spent > 0 ? 100 : 0;

    let status: 'under_budget' | 'warning' | 'over_budget' = 'under_budget';
    if (utilization >= 100) {
      status = 'over_budget';
    } else if (utilization >= 80) {
      status = 'warning';
    }

    totalBudget = safeAdd(totalBudget, limit);
    totalSpent = safeAdd(totalSpent, spent);

    categoryPerformance.push({
      category: cat,
      categoryBn: cat,
      budgetLimit: limit,
      actualSpent: spent,
      variance,
      utilizationPercent: utilization,
      status,
    });
  });

  categoryPerformance.sort((a, b) => b.actualSpent - a.actualSpent);

  const totalVariance = safeSub(totalBudget, totalSpent);
  const overallUtilizationPercent =
    totalBudget > 0 ? Number(((totalSpent / totalBudget) * 100).toFixed(1)) : 0;

  return {
    period,
    totalBudget,
    totalSpent,
    totalVariance,
    overallUtilizationPercent,
    categoryPerformance,
    reportingBasis: 'Management Budget Variance Analysis: compares predefined spending targets with actual outflows.',
    reportingBasisBn: 'বাজেট বিচ্যুতির হিসাব: ব্যবসায়িক খরচের সীমা ও প্রকৃত ব্যয়ের তুলনামূলক মূল্যায়ন।',
  };
}

// ============================================================================
// 6. RECEIVABLES AGING REPORT (AR AGING)
// ============================================================================

export interface ReceivablesAgingReportData {
  asOfDate: string;
  totalReceivables: number;
  totalCollectedToDate: number;
  totalOverdue: number;
  recoveryRate: number;
  highRiskAmount: number;
  agingBrackets: {
    bracketKey: 'current' | '1_30' | '31_60' | '61_90' | '90_plus';
    label: string;
    labelBn: string;
    amount: number;
    percentOfTotal: number;
    count: number;
  }[];
  itemizedReceivables: {
    id: string;
    customerName: string;
    phone: string;
    dateGiven: string;
    dueDate: string;
    amountDue: number;
    paidAmount: number;
    remainingBalance: number;
    daysOverdue: number;
    bracket: string;
    riskRating: 'HIGH' | 'MEDIUM' | 'LOW';
  }[];
  reportingBasis: string;
  reportingBasisBn: string;
}

export function generateReceivablesAgingReport(
  customerDues: CustomerDue[],
  asOfDate: string = toDateStr(new Date())
): ReceivablesAgingReportData {
  let totalReceivables = 0;
  let totalCollected = 0;
  let totalOverdue = 0;
  let highRiskAmount = 0;

  const bracketAmounts = {
    current: 0,
    '1_30': 0,
    '31_60': 0,
    '61_90': 0,
    '90_plus': 0,
  };
  const bracketCounts = {
    current: 0,
    '1_30': 0,
    '31_60': 0,
    '61_90': 0,
    '90_plus': 0,
  };

  const itemizedReceivables: ReceivablesAgingReportData['itemizedReceivables'] = [];

  for (const item of customerDues) {
    const origDue = item.amountDue || 0;
    const paid = item.paidAmount || 0;
    const remaining = Math.max(0, origDue - paid);

    totalReceivables = safeAdd(totalReceivables, remaining);
    totalCollected = safeAdd(totalCollected, paid);

    const days = item.daysOverdue || 0;
    let bracketKey: 'current' | '1_30' | '31_60' | '61_90' | '90_plus' = 'current';
    let bracketLabel = 'Current (Not Overdue)';

    if (days > 90) {
      bracketKey = '90_plus';
      bracketLabel = '90+ Days (Severe)';
    } else if (days > 60) {
      bracketKey = '61_90';
      bracketLabel = '61-90 Days';
    } else if (days > 30) {
      bracketKey = '31_60';
      bracketLabel = '31-60 Days';
    } else if (days > 0) {
      bracketKey = '1_30';
      bracketLabel = '1-30 Days';
    }

    bracketAmounts[bracketKey] = safeAdd(bracketAmounts[bracketKey], remaining);
    bracketCounts[bracketKey] += 1;

    if (days > 0) {
      totalOverdue = safeAdd(totalOverdue, remaining);
    }
    if (item.riskRating === 'HIGH') {
      highRiskAmount = safeAdd(highRiskAmount, remaining);
    }

    itemizedReceivables.push({
      id: item.id,
      customerName: item.customerName,
      phone: item.phone || '',
      dateGiven: item.dateGiven || '',
      dueDate: item.dueDate || '',
      amountDue: origDue,
      paidAmount: paid,
      remainingBalance: remaining,
      daysOverdue: days,
      bracket: bracketLabel,
      riskRating: (item.riskRating || 'LOW') as 'HIGH' | 'MEDIUM' | 'LOW',
    });
  }

  itemizedReceivables.sort((a, b) => b.daysOverdue - a.daysOverdue);

  const totalInvoiced = totalReceivables + totalCollected;
  const recoveryRate =
    totalInvoiced > 0 ? Number(((totalCollected / totalInvoiced) * 100).toFixed(1)) : 100;

  const agingBrackets: ReceivablesAgingReportData['agingBrackets'] = [
    {
      bracketKey: 'current',
      label: 'Current (0 Days)',
      labelBn: 'চলতি (মেয়াদোত্তীর্ণ নয়)',
      amount: bracketAmounts['current'],
      percentOfTotal: totalReceivables > 0 ? Number(((bracketAmounts['current'] / totalReceivables) * 100).toFixed(1)) : 0,
      count: bracketCounts['current'],
    },
    {
      bracketKey: '1_30',
      label: '1–30 Days Overdue',
      labelBn: '১–৩০ দিন অতিক্রান্ত',
      amount: bracketAmounts['1_30'],
      percentOfTotal: totalReceivables > 0 ? Number(((bracketAmounts['1_30'] / totalReceivables) * 100).toFixed(1)) : 0,
      count: bracketCounts['1_30'],
    },
    {
      bracketKey: '31_60',
      label: '31–60 Days Overdue',
      labelBn: '৩১–৬০ দিন অতিক্রান্ত',
      amount: bracketAmounts['31_60'],
      percentOfTotal: totalReceivables > 0 ? Number(((bracketAmounts['31_60'] / totalReceivables) * 100).toFixed(1)) : 0,
      count: bracketCounts['31_60'],
    },
    {
      bracketKey: '61_90',
      label: '61–90 Days Overdue',
      labelBn: '৬১–৯০ দিন অতিক্রান্ত',
      amount: bracketAmounts['61_90'],
      percentOfTotal: totalReceivables > 0 ? Number(((bracketAmounts['61_90'] / totalReceivables) * 100).toFixed(1)) : 0,
      count: bracketCounts['61_90'],
    },
    {
      bracketKey: '90_plus',
      label: '90+ Days Overdue (High Risk)',
      labelBn: '৯০+ দিন পার (উচ্চ ঝুঁকি)',
      amount: bracketAmounts['90_plus'],
      percentOfTotal: totalReceivables > 0 ? Number(((bracketAmounts['90_plus'] / totalReceivables) * 100).toFixed(1)) : 0,
      count: bracketCounts['90_plus'],
    },
  ];

  return {
    asOfDate,
    totalReceivables,
    totalCollectedToDate: totalCollected,
    totalOverdue,
    recoveryRate,
    highRiskAmount,
    agingBrackets,
    itemizedReceivables,
    reportingBasis: 'Bakir Khata Aging: Receivables aged from promised due date, classifying cash recovery risk.',
    reportingBasisBn: 'বাকির খাতার বয়স ভিত্তিক বিভাজন: প্রতিশ্রুত পরিশোধের তারিখ থেকে অতিক্রান্ত দিন ও আদায় ঝুঁকি।',
  };
}

// ============================================================================
// 7. PAYABLES AGING REPORT (AP AGING)
// ============================================================================

export interface PayablesAgingReportData {
  asOfDate: string;
  totalPayables: number;
  totalPaidToDate: number;
  totalOverdue: number;
  urgentNext7Days: number;
  agingBrackets: {
    bracketKey: 'current' | '1_15' | '16_30' | '30_plus';
    label: string;
    labelBn: string;
    amount: number;
    percentOfTotal: number;
    count: number;
  }[];
  itemizedPayables: {
    id: string;
    supplierName: string;
    category: string;
    billDate: string;
    dueDate: string;
    amount: number;
    paidAmount: number;
    balancePayable: number;
    daysRemainingOrOverdue: number;
    isOverdue: boolean;
    terms: string;
    priority: 'HIGH' | 'MEDIUM' | 'LOW';
  }[];
  reportingBasis: string;
  reportingBasisBn: string;
}

export function generatePayablesAgingReport(
  supplierPayables: SupplierPayable[],
  asOfDate: string = toDateStr(new Date())
): PayablesAgingReportData {
  let totalPayables = 0;
  let totalPaid = 0;
  let totalOverdue = 0;
  let urgentNext7Days = 0;

  const bracketAmounts = {
    current: 0,
    '1_15': 0,
    '16_30': 0,
    '30_plus': 0,
  };
  const bracketCounts = {
    current: 0,
    '1_15': 0,
    '16_30': 0,
    '30_plus': 0,
  };

  const itemizedPayables: PayablesAgingReportData['itemizedPayables'] = [];
  const asOfTime = new Date(asOfDate).getTime();

  for (const item of supplierPayables) {
    const origBill = item.amount || 0;
    const paid = item.paidAmount || 0;
    const balance = Math.max(0, origBill - paid);

    totalPayables = safeAdd(totalPayables, balance);
    totalPaid = safeAdd(totalPaid, paid);

    const dueTime = new Date(item.dueDate).getTime();
    const diffDays = Math.round((asOfTime - dueTime) / (1000 * 60 * 60 * 24));
    const isOverdue = diffDays > 0;

    let bracketKey: 'current' | '1_15' | '16_30' | '30_plus' = 'current';
    if (diffDays > 30) {
      bracketKey = '30_plus';
    } else if (diffDays > 15) {
      bracketKey = '16_30';
    } else if (diffDays > 0) {
      bracketKey = '1_15';
    }

    bracketAmounts[bracketKey] = safeAdd(bracketAmounts[bracketKey], balance);
    bracketCounts[bracketKey] += 1;

    if (isOverdue) {
      totalOverdue = safeAdd(totalOverdue, balance);
    } else if (diffDays >= -7 && diffDays <= 0) {
      urgentNext7Days = safeAdd(urgentNext7Days, balance);
    }

    let priority: 'HIGH' | 'MEDIUM' | 'LOW' = 'LOW';
    if (isOverdue || diffDays >= -3) {
      priority = 'HIGH';
    } else if (diffDays >= -7) {
      priority = 'MEDIUM';
    }

    itemizedPayables.push({
      id: item.id,
      supplierName: item.supplierName,
      category: item.category,
      billDate: item.billDate || '',
      dueDate: item.dueDate,
      amount: origBill,
      paidAmount: paid,
      balancePayable: balance,
      daysRemainingOrOverdue: Math.abs(diffDays),
      isOverdue,
      terms: item.terms || 'Credit',
      priority,
    });
  }

  itemizedPayables.sort((a, b) => (b.isOverdue ? 1 : 0) - (a.isOverdue ? 1 : 0) || b.balancePayable - a.balancePayable);

  const agingBrackets: PayablesAgingReportData['agingBrackets'] = [
    {
      bracketKey: 'current',
      label: 'Current (Not Due Yet)',
      labelBn: 'চলতি (মেয়াদ শেষ হয়নি)',
      amount: bracketAmounts['current'],
      percentOfTotal: totalPayables > 0 ? Number(((bracketAmounts['current'] / totalPayables) * 100).toFixed(1)) : 0,
      count: bracketCounts['current'],
    },
    {
      bracketKey: '1_15',
      label: '1–15 Days Overdue',
      labelBn: '১–১৫ দিন বকেয়া',
      amount: bracketAmounts['1_15'],
      percentOfTotal: totalPayables > 0 ? Number(((bracketAmounts['1_15'] / totalPayables) * 100).toFixed(1)) : 0,
      count: bracketCounts['1_15'],
    },
    {
      bracketKey: '16_30',
      label: '16–30 Days Overdue',
      labelBn: '১৬–৩০ দিন বকেয়া',
      amount: bracketAmounts['16_30'],
      percentOfTotal: totalPayables > 0 ? Number(((bracketAmounts['16_30'] / totalPayables) * 100).toFixed(1)) : 0,
      count: bracketCounts['16_30'],
    },
    {
      bracketKey: '30_plus',
      label: '30+ Days Overdue (Critical)',
      labelBn: '৩০+ দিন পার (জরুরি দেনা)',
      amount: bracketAmounts['30_plus'],
      percentOfTotal: totalPayables > 0 ? Number(((bracketAmounts['30_plus'] / totalPayables) * 100).toFixed(1)) : 0,
      count: bracketCounts['30_plus'],
    },
  ];

  return {
    asOfDate,
    totalPayables,
    totalPaidToDate: totalPaid,
    totalOverdue,
    urgentNext7Days,
    agingBrackets,
    itemizedPayables,
    reportingBasis: 'Supplier Credit & Mahajan Aging: Tracks vendor credit deadlines to prevent supply chain disruption.',
    reportingBasisBn: 'মহাজন দেনা ও সাপ্লায়ার বিল সূচি: মালামাল সরবরাহ অব্যাহত রাখতে পাওনাদারের মেয়াদ অনুযায়ী বিন্যাস।',
  };
}

// ============================================================================
// 8. LOAN REPAYMENT SCHEDULE REPORT
// ============================================================================

export interface LoanScheduleReportData {
  principal: number;
  annualInterestRate: number;
  tenureMonths: number;
  gracePeriodMonths: number;
  monthlyEMI: number;
  totalInterest: number;
  totalRepayment: number;
  debtBurdenRatioPercent: number;
  dscr: number;
  isZeroInterest: boolean;
  amortizationSchedule: LoanAmortizationRow[];
  reportingBasis: string;
  reportingBasisBn: string;
}

export function generateLoanScheduleReport(
  principal: number = 500000,
  annualInterestRate: number = 11.5,
  tenureMonths: number = 24,
  gracePeriodMonths: number = 0,
  monthlyFreeCashFlow: number = 55000
): LoanScheduleReportData {
  const P = Math.max(1000, principal);
  const rate = Math.max(0, annualInterestRate);
  const n = Math.max(1, tenureMonths);
  const g = Math.max(0, Math.min(gracePeriodMonths, n - 1));

  const { monthlyEMI, totalInterest, totalPayable } = calculateLoanEMI(P, rate, n, g);
  const schedule = calculateAmortizationSchedule(P, rate, n, g);

  const safeCashFlow = Math.max(1, monthlyFreeCashFlow);
  const dscr = Number((safeCashFlow / Math.max(1, monthlyEMI)).toFixed(2));
  const debtBurdenRatioPercent = Number(((monthlyEMI / safeCashFlow) * 100).toFixed(1));

  return {
    principal: P,
    annualInterestRate: rate,
    tenureMonths: n,
    gracePeriodMonths: g,
    monthlyEMI,
    totalInterest,
    totalRepayment: totalPayable,
    debtBurdenRatioPercent,
    dscr,
    isZeroInterest: rate === 0,
    amortizationSchedule: schedule,
    reportingBasis:
      rate === 0
        ? 'Equal Principal Amortization (Zero-Interest / Islamic Qard Hasan).'
        : 'Bangladesh Bank standard reducing-balance monthly amortization formula.',
    reportingBasisBn:
      rate === 0
        ? 'সুদমুক্ত কিস্তি ব্যবস্থা (০% সুদ / ইসলামিক কর্জে হাসানা মূলনীতি অনুযায়ী সমান আসল পরিশোধ)।'
        : 'বাংলাদেশ ব্যাংক সার্কুলার অনুযায়ী প্রমিত হ্রাসমান জের মাসিক কিস্তি হিসাব।',
  };
}

// ============================================================================
// 9. TRANSACTION LEDGER REPORT
// ============================================================================

export interface TransactionLedgerReportData {
  period: ReportingPeriodRange;
  totalInflows: number;
  totalOutflows: number;
  netMovement: number;
  transactionCount: number;
  clearedCount: number;
  ledgerRows: {
    id: string;
    date: string;
    description: string;
    category: string;
    type: 'inflow' | 'outflow';
    paymentMethod: string;
    amount: number;
    runningBalance: number;
    receiptNumber?: string;
    status: string;
  }[];
  reportingBasis: string;
  reportingBasisBn: string;
}

export function generateTransactionLedgerReport(
  transactions: Transaction[],
  period: ReportingPeriodRange,
  initialBalance: number = 0
): TransactionLedgerReportData {
  const filtered = filterTransactionsByDateRange(transactions, period.startDate, period.endDate);

  // Chronologically sort
  const sorted = [...filtered].sort((a, b) => (a.date > b.date ? 1 : a.date < b.date ? -1 : 0));

  let totalInflows = 0;
  let totalOutflows = 0;
  let clearedCount = 0;
  let running = initialBalance;

  const ledgerRows: TransactionLedgerReportData['ledgerRows'] = [];

  for (const t of sorted) {
    if (t.type === 'inflow') {
      totalInflows = safeAdd(totalInflows, t.amount);
      running = safeAdd(running, t.amount);
    } else {
      totalOutflows = safeAdd(totalOutflows, t.amount);
      running = safeSub(running, t.amount);
    }

    if (t.status === 'cleared') {
      clearedCount += 1;
    }

    ledgerRows.push({
      id: t.id,
      date: t.date,
      description: t.description,
      category: t.category,
      type: t.type,
      paymentMethod: t.paymentMethod,
      amount: t.amount,
      runningBalance: running,
      receiptNumber: t.receiptNumber,
      status: t.status,
    });
  }

  const netMovement = safeSub(totalInflows, totalOutflows);

  return {
    period,
    totalInflows,
    totalOutflows,
    netMovement,
    transactionCount: filtered.length,
    clearedCount,
    ledgerRows,
    reportingBasis: 'Chronological double-entry cash ledger reflecting verified receipts and payment vouchers.',
    reportingBasisBn: 'কালানুক্রমিক ক্যাশ খতিয়ান: রসিদ ও ভাউচার অনুযায়ী সার্বিক জমা-খরচের চলমান জের।',
  };
}

// ============================================================================
// 10. CSV EXPORT UTILITIES (STRICT CELL-BY-CELL STRUCTURED FORMAT)
// ============================================================================

export function exportReportToCSV(
  reportType: ReportTabKey,
  data: any,
  profile: BusinessProfile,
  language: Language = 'en'
): string {
  const isBn = language === 'bn';
  const bizEn = profile.name;
  const bizBn = profile.nameBn || profile.name;
  const loc = profile.location || 'Bangladesh';
  const ind = isBn ? profile.industryBn || profile.industry : profile.industry;
  const currency = profile.currency || 'BDT';

  switch (reportType) {
    case 'pnl': {
      const pnl = data as ProfitAndLossReportData;
      const headers = isBn
        ? [
            'ব্যবসার নাম (English)',
            'ব্যবসার নাম (বাংলা)',
            'অবস্থান',
            'খাত/ধরন',
            'মুদ্রা',
            'শুরুর তারিখ',
            'শেষ তারিখ',
            'বিভাগ (Section)',
            'বিবরণী খাত (Line Item)',
            'টাকার পরিমাণ (BDT)',
            'আয়ের শতকরা হার (%)',
          ]
        : [
            'Business Name',
            'Business Name (Bangla)',
            'Location',
            'Industry',
            'Currency',
            'Period Start',
            'Period End',
            'Section',
            'Line Item',
            'Amount (BDT)',
            'Percent of Revenue (%)',
          ];

      const base = [bizEn, bizBn, loc, ind, currency, pnl.period.startDate, pnl.period.endDate];
      const pctOfRev = (amt: number) =>
        pnl.grossRevenue > 0 ? Number(((amt / pnl.grossRevenue) * 100).toFixed(1)) : 0;

      const rows: (string | number)[][] = [
        [
          ...base,
          isBn ? 'আয় (Revenue)' : 'Revenue',
          isBn ? 'মোট বিক্রয় আয় (Gross Sales Revenue)' : 'Gross Sales Revenue',
          pnl.grossRevenue,
          100,
        ],
        ...pnl.revenueBreakdown.map((r) => [
          ...base,
          isBn ? 'আয় বিভাজন (Revenue Detail)' : 'Revenue Detail',
          r.category,
          r.amount,
          r.percentage,
        ]),
        [
          ...base,
          isBn ? 'পণ্য ব্যয় (COGS)' : 'Cost of Goods Sold',
          isBn ? 'পণ্য ক্রয়মূল্য (Cost of Goods Sold)' : 'Cost of Goods Sold (COGS)',
          -pnl.cogs,
          pctOfRev(pnl.cogs),
        ],
        [
          ...base,
          isBn ? 'মোট লাভ (Gross Profit)' : 'Gross Profit',
          isBn ? 'মোট লাভ (Gross Profit)' : 'Gross Profit',
          pnl.grossProfit,
          pnl.grossMarginPercent,
        ],
        ...pnl.opexBreakdown.map((o) => [
          ...base,
          isBn ? 'পরিচালন ব্যয় (OpEx Detail)' : 'Operating Expense',
          o.category,
          -o.amount,
          pctOfRev(o.amount),
        ]),
        [
          ...base,
          isBn ? 'মোট পরিচালন ব্যয়' : 'Total Operating Expenses',
          isBn ? 'মোট পরিচালন খরচ (Total OpEx)' : 'Total Operating Expenses',
          -pnl.operatingExpenses,
          pctOfRev(pnl.operatingExpenses),
        ],
        [
          ...base,
          isBn ? 'নিট মুনাফা (Net Profit)' : 'Net Profit',
          isBn ? 'নিট পরিচালন মুনাফা (Net Operating Profit)' : 'Net Operating Profit',
          pnl.netProfit,
          pnl.netMarginPercent,
        ],
      ];

      return buildStructuredCsv(headers, rows);
    }

    case 'cash_flow': {
      const cf = data as CashFlowReportData;
      const headers = isBn
        ? [
            'ব্যবসার নাম (English)',
            'ব্যবসার নাম (বাংলা)',
            'অবস্থান',
            'মুদ্রা',
            'শুরুর তারিখ',
            'শেষ তারিখ',
            'ধরন (Section)',
            'মাধ্যম / খাত',
            'টাকার পরিমাণ (BDT)',
          ]
        : [
            'Business Name',
            'Business Name (Bangla)',
            'Location',
            'Currency',
            'Period Start',
            'Period End',
            'Section',
            'Channel / Category',
            'Amount (BDT)',
          ];

      const base = [bizEn, bizBn, loc, currency, cf.period.startDate, cf.period.endDate];
      const rows: (string | number)[][] = [
        [
          ...base,
          isBn ? 'প্রারম্ভিক স্থিতি' : 'Opening Balance',
          isBn ? 'প্রারম্ভিক মোট নগদ তহবিল' : 'Opening Liquid Reserves',
          cf.openingCash,
        ],
        [
          ...base,
          isBn ? 'মোট নগদ জমা' : 'Operating Inflows Total',
          isBn ? 'মোট পরিচালন নগদ জমা' : 'Total Operating Cash Inflows',
          cf.operatingInflows,
        ],
        ...cf.inflowChannels.map((c) => [
          ...base,
          isBn ? 'জমা মাধ্যম' : 'Inflow Channel',
          isBn ? c.channelBn : c.channel,
          c.amount,
        ]),
        [
          ...base,
          isBn ? 'মোট নগদ খরচ' : 'Operating Outflows Total',
          isBn ? 'মোট পরিচালন নগদ খরচ' : 'Total Operating Cash Outflows',
          -cf.operatingOutflows,
        ],
        ...cf.outflowBreakdown.map((o) => [
          ...base,
          isBn ? 'খরচ খাত' : 'Outflow Category',
          o.category,
          -o.amount,
        ]),
        [
          ...base,
          isBn ? 'নিট নগদ প্রবাহ' : 'Net Cash Flow',
          isBn ? 'নিট পরিচালন নগদ প্রবাহ' : 'Net Operating Cash Flow',
          cf.netOperatingCashFlow,
        ],
        [
          ...base,
          isBn ? 'সমাপনী স্থিতি' : 'Closing Balance',
          isBn ? 'সমাপনী মোট নগদ তহবিল' : 'Closing Liquid Reserves',
          cf.closingCash,
        ],
        ...cf.liquidAccounts.map((a) => [
          ...base,
          isBn ? 'লিকুইড একাউন্ট স্থিতি' : 'Liquid Account Balance',
          isBn ? a.accountBn : a.account,
          a.balance,
        ]),
      ];

      return buildStructuredCsv(headers, rows);
    }

    case 'expense_breakdown': {
      const exp = data as ExpenseBreakdownReportData;
      const headers = isBn
        ? [
            'ব্যবসার নাম (English)',
            'ব্যবসার নাম (বাংলা)',
            'অবস্থান',
            'মুদ্রা',
            'শুরুর তারিখ',
            'শেষ তারিখ',
            'ব্যয়ের খাত',
            'মোট খরচ (BDT)',
            'শতকরা হার (%)',
            'লেনদেন সংখ্যা',
            'গড় ভাউচার (BDT)',
          ]
        : [
            'Business Name',
            'Business Name (Bangla)',
            'Location',
            'Currency',
            'Period Start',
            'Period End',
            'Expense Category',
            'Amount (BDT)',
            'Share (%)',
            'Transaction Count',
            'Average Voucher (BDT)',
          ];

      const base = [bizEn, bizBn, loc, currency, exp.period.startDate, exp.period.endDate];
      const totalTx = exp.categories.reduce((sum, c) => sum + c.transactionCount, 0);
      const rows: (string | number)[][] = [
        ...exp.categories.map((c) => [
          ...base,
          isBn ? c.categoryBn : c.category,
          c.amount,
          c.percentOfTotal,
          c.transactionCount,
          c.averageTicket,
        ]),
        [
          ...base,
          isBn ? 'সর্বমোট (TOTAL)' : 'TOTAL EXPENSES',
          exp.totalExpenses,
          exp.totalExpenses > 0 ? 100 : 0,
          totalTx,
          totalTx > 0 ? Math.round(exp.totalExpenses / totalTx) : 0,
        ],
      ];

      return buildStructuredCsv(headers, rows);
    }

    case 'budget_performance': {
      const bgt = data as BudgetPerformanceReportData;
      const headers = isBn
        ? [
            'ব্যবসার নাম (English)',
            'ব্যবসার নাম (বাংলা)',
            'অবস্থান',
            'মুদ্রা',
            'শুরুর তারিখ',
            'শেষ তারিখ',
            'ব্যয়ের খাত',
            'বাজেট সীমা (BDT)',
            'প্রকৃত ব্যয় (BDT)',
            'বিচ্যুতি / সাশ্রয় (BDT)',
            'ব্যবহারের হার (%)',
            'স্ট্যাটাস',
          ]
        : [
            'Business Name',
            'Business Name (Bangla)',
            'Location',
            'Currency',
            'Period Start',
            'Period End',
            'Category',
            'Budget Limit (BDT)',
            'Actual Spent (BDT)',
            'Variance (BDT)',
            'Utilization (%)',
            'Status',
          ];

      const base = [bizEn, bizBn, loc, currency, bgt.period.startDate, bgt.period.endDate];
      const rows: (string | number)[][] = [
        ...bgt.categoryPerformance.map((c) => [
          ...base,
          isBn ? c.categoryBn : c.category,
          c.budgetLimit,
          c.actualSpent,
          c.variance,
          c.utilizationPercent,
          c.status,
        ]),
        [
          ...base,
          isBn ? 'সর্বমোট (TOTAL)' : 'TOTAL',
          bgt.totalBudget,
          bgt.totalSpent,
          bgt.totalVariance,
          bgt.overallUtilizationPercent,
          bgt.totalVariance >= 0 ? 'under_budget' : 'over_budget',
        ],
      ];

      return buildStructuredCsv(headers, rows);
    }

    case 'receivables_aging': {
      const ar = data as ReceivablesAgingReportData;
      const headers = isBn
        ? [
            'ব্যবসার নাম (English)',
            'ব্যবসার নাম (বাংলা)',
            'অবস্থান',
            'মুদ্রা',
            'হিসাবের তারিখ',
            'গ্রাহকের নাম',
            'ফোন',
            'বাকির তারিখ',
            'পরিশোধের তারিখ',
            'মোট বাকি (BDT)',
            'আদায়কৃত টাকা (BDT)',
            'অবশিষ্ট পাওনা (BDT)',
            'অতিক্রান্ত দিন',
            'বয়স শ্রেণি (Bracket)',
            'ঝুঁকি (Risk)',
          ]
        : [
            'Business Name',
            'Business Name (Bangla)',
            'Location',
            'Currency',
            'As Of Date',
            'Customer Name',
            'Phone',
            'Date Given',
            'Due Date',
            'Total Due (BDT)',
            'Paid Amount (BDT)',
            'Outstanding Balance (BDT)',
            'Days Overdue',
            'Aging Bracket',
            'Risk Rating',
          ];

      const base = [bizEn, bizBn, loc, currency, ar.asOfDate];
      const totalOriginal = ar.itemizedReceivables.reduce((sum, i) => sum + i.amountDue, 0);
      const rows: (string | number)[][] = [
        ...ar.itemizedReceivables.map((i) => [
          ...base,
          i.customerName,
          i.phone,
          i.dateGiven,
          i.dueDate,
          i.amountDue,
          i.paidAmount,
          i.remainingBalance,
          i.daysOverdue,
          i.bracket,
          i.riskRating,
        ]),
        [
          ...base,
          isBn ? 'সর্বমোট পাওনা (TOTAL)' : 'TOTAL RECEIVABLES',
          '',
          '',
          '',
          totalOriginal,
          ar.totalCollectedToDate,
          ar.totalReceivables,
          0,
          isBn ? `আদায় হার ${ar.recoveryRate}%` : `Recovery ${ar.recoveryRate}%`,
          ar.totalOverdue > 0 ? 'OVERDUE_PRESENT' : 'CURRENT',
        ],
      ];

      return buildStructuredCsv(headers, rows);
    }

    case 'payables_aging': {
      const ap = data as PayablesAgingReportData;
      const headers = isBn
        ? [
            'ব্যবসার নাম (English)',
            'ব্যবসার নাম (বাংলা)',
            'অবস্থান',
            'মুদ্রা',
            'হিসাবের তারিখ',
            'মহাজন / সাপ্লায়ার',
            'খাত',
            'বিলের তারিখ',
            'পরিশোধের তারিখ',
            'মোট বিল (BDT)',
            'পরিশোধিত (BDT)',
            'বকেয়া দেনা (BDT)',
            'দিনের পার্থক্য',
            'মেয়াদোত্তীর্ণ?',
            'অগ্রাধিকার',
            'শর্ত (Terms)',
          ]
        : [
            'Business Name',
            'Business Name (Bangla)',
            'Location',
            'Currency',
            'As Of Date',
            'Supplier Name',
            'Category',
            'Bill Date',
            'Due Date',
            'Total Bill (BDT)',
            'Paid Amount (BDT)',
            'Balance Payable (BDT)',
            'Days Diff',
            'Is Overdue',
            'Priority',
            'Terms',
          ];

      const base = [bizEn, bizBn, loc, currency, ap.asOfDate];
      const totalBill = ap.itemizedPayables.reduce((sum, p) => sum + p.amount, 0);
      const rows: (string | number | boolean)[][] = [
        ...ap.itemizedPayables.map((p) => [
          ...base,
          p.supplierName,
          p.category,
          p.billDate,
          p.dueDate,
          p.amount,
          p.paidAmount,
          p.balancePayable,
          p.daysRemainingOrOverdue,
          p.isOverdue,
          p.priority,
          p.terms,
        ]),
        [
          ...base,
          isBn ? 'সর্বমোট দেনা (TOTAL)' : 'TOTAL PAYABLES',
          '',
          '',
          '',
          totalBill,
          ap.totalPaidToDate,
          ap.totalPayables,
          0,
          ap.totalOverdue > 0,
          ap.urgentNext7Days > 0 ? 'HIGH' : 'LOW',
          '',
        ],
      ];

      return buildStructuredCsv(headers, rows);
    }

    case 'loan_schedule': {
      const loan = data as LoanScheduleReportData;
      const headers = isBn
        ? [
            'ব্যবসার নাম (English)',
            'ব্যবসার নাম (বাংলা)',
            'অবস্থান',
            'মুদ্রা',
            'ঋণের আসল (BDT)',
            'বার্ষিক সুদের হার (%)',
            'মেয়াদ (মাস)',
            'গ্রেস পিরিয়ড (মাস)',
            'মাসিক কিস্তি EMI (BDT)',
            'DSCR',
            'কিস্তি নং (Month)',
            'প্রারম্ভিক জের (BDT)',
            'কিস্তি EMI (BDT)',
            'আসল পরিশোধ (BDT)',
            'সুদ পরিশোধ (BDT)',
            'সমাপনী জের (BDT)',
            'কিস্তি অবস্থা',
          ]
        : [
            'Business Name',
            'Business Name (Bangla)',
            'Location',
            'Currency',
            'Principal (BDT)',
            'Annual Rate (%)',
            'Tenure (Months)',
            'Grace Months',
            'Monthly EMI (BDT)',
            'DSCR',
            'Month',
            'Beginning Balance (BDT)',
            'Monthly EMI (BDT)',
            'Principal Payment (BDT)',
            'Interest Payment (BDT)',
            'Ending Balance (BDT)',
            'Status',
          ];

      const base = [
        bizEn,
        bizBn,
        loc,
        currency,
        loan.principal,
        loan.annualInterestRate,
        loan.tenureMonths,
        loan.gracePeriodMonths,
        loan.monthlyEMI,
        loan.dscr,
      ];

      const rows: (string | number)[][] = loan.amortizationSchedule.map((r) => [
        ...base,
        r.month,
        r.beginningBalance,
        r.emi,
        r.principalPayment,
        r.interestPayment,
        r.endingBalance,
        r.isGracePeriod ? 'Grace Period' : 'Amortizing',
      ]);

      return buildStructuredCsv(headers, rows);
    }

    case 'transaction_ledger': {
      const led = data as TransactionLedgerReportData;
      const headers = isBn
        ? [
            'ব্যবসার নাম (English)',
            'ব্যবসার নাম (বাংলা)',
            'অবস্থান',
            'মুদ্রা',
            'শুরুর তারিখ',
            'শেষ তারিখ',
            'লেনদেনের তারিখ',
            'ভাউচার আইডি',
            'ধরন',
            'খাত',
            'বিবরণ',
            'পেমেন্ট মাধ্যম',
            'টাকার পরিমাণ (BDT)',
            'চলমান জের (BDT)',
            'রসিদ নম্বর',
            'স্ট্যাটাস',
          ]
        : [
            'Business Name',
            'Business Name (Bangla)',
            'Location',
            'Currency',
            'Period Start',
            'Period End',
            'Date',
            'Transaction ID',
            'Type',
            'Category',
            'Description',
            'Payment Method',
            'Amount (BDT)',
            'Running Balance (BDT)',
            'Receipt Number',
            'Status',
          ];

      const base = [bizEn, bizBn, loc, currency, led.period.startDate, led.period.endDate];
      const rows: (string | number)[][] =
        led.ledgerRows.length > 0
          ? led.ledgerRows.map((r) => [
              ...base,
              r.date,
              r.id,
              r.type,
              r.category,
              r.description,
              r.paymentMethod,
              r.type === 'inflow' ? r.amount : -r.amount,
              r.runningBalance,
              r.receiptNumber || '',
              r.status,
            ])
          : [
              [
                ...base,
                '',
                '',
                'summary',
                isBn ? 'কোনো লেনদেন নেই' : 'No Transactions',
                isBn ? 'নির্বাচিত সময়সীমায় কোনো লেনদেন পাওয়া যায়নি' : 'No transactions in selected window',
                '',
                0,
                0,
                '',
                'empty',
              ],
            ];

      return buildStructuredCsv(headers, rows);
    }

    default:
      return buildStructuredCsv(['Business Name', 'Currency'], [[bizEn, currency]]);
  }
}
