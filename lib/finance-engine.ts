import {
  BusinessProfile,
  Transaction,
  CustomerDue,
  SupplierPayable,
  FinancialHealthMetrics,
  LoanSimulation,
  LoanAmortizationRow,
  BudgetUtilizationSummary,
  BudgetAlertLevel,
  BudgetAlertItem,
  CategoryBudgetStatus,
  ExpenseAnomaly,
  CostSavingRecommendation,
  RiskLevel,
  ExpenseCategory,
  ForecastHorizon,
  ForecastScenario,
  ForecastAssumptions,
  ForecastDayItem,
  DataCoverageAnalysis,
  CashflowForecastResult,
  LoanReadinessFactor,
  LoanScenarioComparison,
} from './types';

// ============================================================================
// 1. DECIMAL-SAFE / INTEGER MINOR-UNIT MONETARY ARITHMETIC
// ============================================================================

/**
 * Converts a floating-point currency amount to integer minor units (poisha / cents).
 * Protects against IEEE-754 precision leakage (e.g. 0.1 + 0.2 !== 0.3).
 */
export function toMinorUnits(amount: number): number {
  if (typeof amount !== 'number' || isNaN(amount) || !isFinite(amount)) {
    return 0;
  }
  return Math.round(amount * 100);
}

/**
 * Converts integer minor units back to currency units with two decimal places.
 */
export function fromMinorUnits(minorUnits: number): number {
  if (typeof minorUnits !== 'number' || isNaN(minorUnits) || !isFinite(minorUnits)) {
    return 0;
  }
  return Math.round(minorUnits) / 100;
}

/**
 * Decimal-safe rounding to 2 fractional places using minor-unit arithmetic.
 */
export function roundMoney(amount: number): number {
  return fromMinorUnits(toMinorUnits(amount));
}

/**
 * Sanitizes any numeric or string input into a valid non-negative or signed number.
 */
export function sanitizeAmount(val: unknown, fallback: number = 0): number {
  if (val === null || val === undefined) return fallback;
  if (typeof val === 'number') {
    return isNaN(val) || !isFinite(val) ? fallback : val;
  }
  if (typeof val === 'string') {
    const cleaned = val.replace(/,/g, '').trim();
    const parsed = parseFloat(cleaned);
    return isNaN(parsed) || !isFinite(parsed) ? fallback : parsed;
  }
  return fallback;
}

/**
 * Decimal-safe addition across multiple amounts.
 */
export function safeAdd(...amounts: number[]): number {
  const sumMinor = amounts.reduce((acc, curr) => acc + toMinorUnits(sanitizeAmount(curr)), 0);
  return fromMinorUnits(sumMinor);
}

/**
 * Decimal-safe subtraction (a - b).
 */
export function safeSub(a: number, b: number): number {
  const aMinor = toMinorUnits(sanitizeAmount(a));
  const bMinor = toMinorUnits(sanitizeAmount(b));
  return fromMinorUnits(aMinor - bMinor);
}

/**
 * Decimal-safe multiplication of a money amount by a scalar factor.
 */
export function safeMul(amount: number, factor: number): number {
  const sanitizedAmount = sanitizeAmount(amount);
  const sanitizedFactor = sanitizeAmount(factor);
  const minor = Math.round(toMinorUnits(sanitizedAmount) * sanitizedFactor);
  return fromMinorUnits(minor);
}

/**
 * Decimal-safe division of a money amount by a divisor.
 */
export function safeDiv(amount: number, divisor: number): number {
  const sanitizedAmount = sanitizeAmount(amount);
  const sanitizedDivisor = sanitizeAmount(divisor);
  if (sanitizedDivisor === 0) return 0;
  const minor = Math.round(toMinorUnits(sanitizedAmount) / sanitizedDivisor);
  return fromMinorUnits(minor);
}

/**
 * Decimal-safe percentage calculation: (part / total) * 100 rounded to `decimals` places.
 */
export function safePercentage(part: number, total: number, decimals: number = 1): number {
  const sanitizedPart = sanitizeAmount(part);
  const sanitizedTotal = sanitizeAmount(total);
  if (sanitizedTotal <= 0) return 0;
  const multiplier = Math.pow(10, decimals);
  return Math.round(((sanitizedPart / sanitizedTotal) * 100) * multiplier) / multiplier;
}

// ============================================================================
// 2. ACCOUNTING PROFIT VS CASH FLOW SEPARATION
// ============================================================================

/**
 * Non-operating or financing transaction categories that MUST NOT be counted
 * as operating revenue or operating expenses.
 */
export const NON_OPERATING_CATEGORIES: ExpenseCategory[] = [
  'মালিকের মূলধন বিনিয়োগ (Owner Contribution)',
  'মালিকের নগদ উত্তোলন (Owner Withdrawal)',
  'ঋণ গ্রহণ (Loan Disbursement)',
  'ঋণ পরিশোধ (Loan Repayment)',
  'অ্যাকাউন্ট ট্রান্সফার (Account Transfer)',
  'মহাজন/সাপ্লায়ারের দেনা (Supplier Repayment)',
  'সমন্বয় (Adjustment)',
  'গ্রাহকের বাকি আদায় (Receivable Collection)',
];

export const OPERATING_EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'কর্মচারীর বেতন (Staff Salary)',
  'দোকান ভাড়া ও বিদ্যুৎ (Shop Rent & Electricity)',
  'কুরিয়ার ও ডেলিভারি (Courier & Delivery)',
  'বিকাশ/নগদ ক্যাশআউট চার্জ (MFS Fees)',
  'প্যাকেজিং খরচ (Packaging)',
  'ফেসবুক বুস্টিং ও বিজ্ঞাপন (Marketing & Ads)',
  'অন্যান্য খরচ (Miscellaneous)',
];

/**
 * Calculate Total Recognized Revenue:
 * - Includes cash & bank sales transactions ('বিক্রি (Sales / Revenue)')
 * - Can optionally include uncollected credit sales invoiced in customer dues
 * - STRICTLY EXCLUDES: Owner contributions, loan disbursements, and account transfers!
 */
export function calculateTotalRevenue(
  transactions: Transaction[],
  customerDues: CustomerDue[] = [],
  options: { includeCreditSales?: boolean } = {}
): number {
  let salesTotalMinor = 0;

  for (const tx of transactions) {
    if (tx.type === 'inflow' && tx.category === 'বিক্রি (Sales / Revenue)') {
      salesTotalMinor += toMinorUnits(tx.amount);
    }
  }

  // Credit sales: Credit given to customers that represents recognized sales
  if (options.includeCreditSales && customerDues.length > 0) {
    for (const due of customerDues) {
      // Uncollected balance from credit sales
      const uncollected = Math.max(0, due.amountDue - (due.paidAmount || 0));
      salesTotalMinor += toMinorUnits(uncollected);
    }
  }

  return fromMinorUnits(salesTotalMinor);
}

/**
 * Calculate Cost of Goods Sold (COGS) / মালের ক্রয়মূল্য:
 * Direct costs of inventory / stock purchased.
 */
export function calculateCOGS(
  transactions: Transaction[],
  fallbackRevenue: number = 0
): number {
  let cogsMinor = 0;
  let hasExplicitCOGS = false;

  for (const tx of transactions) {
    if (tx.type === 'outflow' && tx.category === 'মালের ক্রয়মূল্য (COGS / Stock Purchase)') {
      cogsMinor += toMinorUnits(tx.amount);
      hasExplicitCOGS = true;
    }
  }

  if (hasExplicitCOGS) {
    return fromMinorUnits(cogsMinor);
  }

  // Standard retail benchmark in Bangladesh (approx. 72% of topline sales) when no direct inventory outflow is logged
  if (fallbackRevenue > 0) {
    return roundMoney(fallbackRevenue * 0.72);
  }

  return 0;
}

/**
 * Calculate Gross Profit and Gross Margin Percentage:
 * Gross Profit = Total Revenue - COGS
 * Gross Margin % = (Gross Profit / Total Revenue) * 100
 */
export function calculateGrossProfit(
  revenue: number,
  cogs: number
): { grossProfit: number; grossMarginPercent: number } {
  const safeRev = Math.max(0, sanitizeAmount(revenue));
  const safeCogsAmount = Math.max(0, sanitizeAmount(cogs));
  const profit = Math.max(0, safeSub(safeRev, safeCogsAmount));
  const marginPercent = safePercentage(profit, safeRev);

  return {
    grossProfit: roundMoney(profit),
    grossMarginPercent: marginPercent,
  };
}

/**
 * Calculate Operating Expenses (OpEx):
 * Excludes COGS, supplier debt repayments (balance sheet settlements),
 * loan principal, owner withdrawals, and internal transfers.
 */
export function calculateOperatingExpenses(transactions: Transaction[]): {
  totalOpEx: number;
  breakdown: Record<string, number>;
} {
  const breakdown: Record<string, number> = {};
  let totalMinor = 0;

  for (const tx of transactions) {
    if (tx.type === 'outflow' && OPERATING_EXPENSE_CATEGORIES.includes(tx.category)) {
      const minor = toMinorUnits(tx.amount);
      totalMinor += minor;
      breakdown[tx.category] = fromMinorUnits(
        (toMinorUnits(breakdown[tx.category] || 0)) + minor
      );
    }
  }

  return {
    totalOpEx: fromMinorUnits(totalMinor),
    breakdown,
  };
}

/**
 * Calculate Operating Profit (EBIT):
 * Operating Profit = Gross Profit - Operating Expenses
 */
export function calculateOperatingProfit(
  grossProfit: number,
  operatingExpenses: number
): { operatingProfit: number; operatingMarginPercent: number } {
  const opProfit = safeSub(grossProfit, operatingExpenses);
  return {
    operatingProfit: roundMoney(opProfit),
    operatingMarginPercent: 0,
  };
}

/**
 * Calculate Net Profit and Net Margin Percentage:
 * Net Profit = Operating Profit - Financing Expenses (Loan Interest) - Other Non-Operating Expenses + Non-Operating Income
 */
export function calculateNetProfit(
  operatingProfit: number,
  nonOperatingExpenses: number = 0,
  nonOperatingIncome: number = 0,
  totalRevenue: number = 0
): { netProfit: number; netMarginPercent: number } {
  const net = safeAdd(operatingProfit, nonOperatingIncome) - sanitizeAmount(nonOperatingExpenses);
  const safeNet = roundMoney(net);
  const netMargin = totalRevenue > 0 ? safePercentage(safeNet, totalRevenue) : 0;

  return {
    netProfit: safeNet,
    netMarginPercent: netMargin,
  };
}

// ============================================================================
// 3. CASH & BANK BALANCES (CASH FLOW STATEMENT)
// ============================================================================

export interface AccountBalances {
  cashInHand: number;
  bkashBalance: number;
  nagadBalance: number;
  bankBalance: number;
  totalCash: number;
  totalInflow: number;
  totalOutflow: number;
  netCashflow: number;
}

/**
 * Calculate account balances with strict cashflow vs accounting rules:
 * - Credit sales do not increase cash until collected.
 * - Internal account transfers between bank and cash or MFS change individual account balances
 *   but DO NOT change total business cash!
 * - Loan disbursement increases liquid cash (inflow).
 * - Loan repayment decreases liquid cash (outflow).
 * - Owner contributions increase liquid cash (inflow).
 * - Owner withdrawals decrease liquid cash (outflow).
 */
export function calculateCashAndBankBalances(
  profile: BusinessProfile,
  transactions: Transaction[] = []
): AccountBalances {
  let cashMinor = toMinorUnits(profile.cashInHand || 0);
  let bkashMinor = toMinorUnits(profile.bkashBalance || 0);
  let nagadMinor = toMinorUnits(profile.nagadBalance || 0);
  let bankMinor = toMinorUnits(profile.bankBalance || 0);

  let totalInflowMinor = 0;
  let totalOutflowMinor = 0;

  for (const tx of transactions) {
    const txAmountMinor = toMinorUnits(tx.amount);

    if (tx.category === 'অ্যাকাউন্ট ট্রান্সফার (Account Transfer)') {
      // Internal transfer: shifts money between accounts, zero effect on total business cash!
      // If paymentMethod indicates source account, it reduces that account
      if (tx.type === 'outflow') {
        if (tx.paymentMethod === 'cash') cashMinor -= txAmountMinor;
        else if (tx.paymentMethod.startsWith('bkash')) bkashMinor -= txAmountMinor;
        else if (tx.paymentMethod === 'nagad') nagadMinor -= txAmountMinor;
        else bankMinor -= txAmountMinor;
      } else {
        if (tx.paymentMethod === 'cash') cashMinor += txAmountMinor;
        else if (tx.paymentMethod.startsWith('bkash')) bkashMinor += txAmountMinor;
        else if (tx.paymentMethod === 'nagad') nagadMinor += txAmountMinor;
        else bankMinor += txAmountMinor;
      }
      continue;
    }

    if (tx.type === 'inflow') {
      totalInflowMinor += txAmountMinor;
      if (tx.paymentMethod === 'cash') cashMinor += txAmountMinor;
      else if (tx.paymentMethod.startsWith('bkash')) bkashMinor += txAmountMinor;
      else if (tx.paymentMethod === 'nagad') nagadMinor += txAmountMinor;
      else bankMinor += txAmountMinor;
    } else {
      totalOutflowMinor += txAmountMinor;
      if (tx.paymentMethod === 'cash') cashMinor -= txAmountMinor;
      else if (tx.paymentMethod.startsWith('bkash')) bkashMinor -= txAmountMinor;
      else if (tx.paymentMethod === 'nagad') nagadMinor -= txAmountMinor;
      else bankMinor -= txAmountMinor;
    }
  }

  // Ensure accounts don't drop into negative unless allowed by overdraft
  const cashInHand = Math.max(0, fromMinorUnits(cashMinor));
  const bkashBalance = Math.max(0, fromMinorUnits(bkashMinor));
  const nagadBalance = Math.max(0, fromMinorUnits(nagadMinor));
  const bankBalance = Math.max(0, fromMinorUnits(bankMinor));
  const netTotalMinor = cashMinor + bkashMinor + nagadMinor + bankMinor;
  const totalCash = roundMoney(Math.max(0, fromMinorUnits(netTotalMinor)));

  return {
    cashInHand,
    bkashBalance,
    nagadBalance,
    bankBalance,
    totalCash,
    totalInflow: fromMinorUnits(totalInflowMinor),
    totalOutflow: fromMinorUnits(totalOutflowMinor),
    netCashflow: fromMinorUnits(totalInflowMinor - totalOutflowMinor),
  };
}

// ============================================================================
// 4. ACCOUNTS RECEIVABLE (AR) & ACCOUNTS PAYABLE (AP)
// ============================================================================

export interface AccountsReceivableSummary {
  totalAR: number;
  overdueAR: number;
  totalCount: number;
  overdueCount: number;
  collectionRatePercent: number;
  aging: {
    current: number;
    days1to30: number;
    days31to60: number;
    days60Plus: number;
  };
}

export function calculateAccountsReceivable(customerDues: CustomerDue[]): AccountsReceivableSummary {
  let totalARMinor = 0;
  let overdueARMinor = 0;
  let totalBilledMinor = 0;
  let totalCollectedMinor = 0;
  let totalCount = 0;
  let overdueCount = 0;

  const agingMinor = {
    current: 0,
    days1to30: 0,
    days31to60: 0,
    days60Plus: 0,
  };

  for (const due of customerDues) {
    if (!due || due.status === 'paid') {
      if (due) {
        totalBilledMinor += toMinorUnits(due.amountDue);
        totalCollectedMinor += toMinorUnits(due.paidAmount || due.amountDue);
      }
      continue;
    }

    const dueAmountMinor = toMinorUnits(due.amountDue);
    const paidMinor = toMinorUnits(due.paidAmount || 0);
    const remainingMinor = Math.max(0, dueAmountMinor - paidMinor);

    totalBilledMinor += dueAmountMinor;
    totalCollectedMinor += paidMinor;

    if (remainingMinor > 0) {
      totalCount++;
      totalARMinor += remainingMinor;

      const days = sanitizeAmount(due.daysOverdue, 0);
      if (days > 0) {
        overdueCount++;
        overdueARMinor += remainingMinor;
      }

      if (days <= 0) {
        agingMinor.current += remainingMinor;
      } else if (days <= 30) {
        agingMinor.days1to30 += remainingMinor;
      } else if (days <= 60) {
        agingMinor.days31to60 += remainingMinor;
      } else {
        agingMinor.days60Plus += remainingMinor;
      }
    }
  }

  const collectionRatePercent =
    totalBilledMinor > 0 ? safePercentage(totalCollectedMinor, totalBilledMinor) : 100;

  return {
    totalAR: fromMinorUnits(totalARMinor),
    overdueAR: fromMinorUnits(overdueARMinor),
    totalCount,
    overdueCount,
    collectionRatePercent,
    aging: {
      current: fromMinorUnits(agingMinor.current),
      days1to30: fromMinorUnits(agingMinor.days1to30),
      days31to60: fromMinorUnits(agingMinor.days31to60),
      days60Plus: fromMinorUnits(agingMinor.days60Plus),
    },
  };
}

export interface AccountsPayableSummary {
  totalAP: number;
  overdueAP: number;
  totalCount: number;
  overdueCount: number;
  aging: {
    current: number;
    days1to30: number;
    days31to60: number;
    days60Plus: number;
  };
}

export function calculateAccountsPayable(
  supplierPayables: SupplierPayable[],
  todayIsoDate: string = new Date().toISOString().split('T')[0]
): AccountsPayableSummary {
  let totalAPMinor = 0;
  let overdueAPMinor = 0;
  let totalCount = 0;
  let overdueCount = 0;

  const agingMinor = {
    current: 0,
    days1to30: 0,
    days31to60: 0,
    days60Plus: 0,
  };

  const todayTime = new Date(todayIsoDate).getTime();

  for (const sp of supplierPayables) {
    if (!sp || sp.status === 'paid') continue;

    const fullAmountMinor = toMinorUnits(sp.amount);
    const paidMinor = toMinorUnits(sp.paidAmount || 0);
    const remainingMinor = Math.max(0, fullAmountMinor - paidMinor);

    if (remainingMinor <= 0) continue;

    totalAPMinor += remainingMinor;
    totalCount++;

    let daysOverdue = 0;
    if (sp.dueDate) {
      const dueTime = new Date(sp.dueDate).getTime();
      if (!isNaN(dueTime)) {
        daysOverdue = Math.floor((todayTime - dueTime) / (1000 * 60 * 60 * 24));
      }
    }

    if (daysOverdue > 0) {
      overdueAPMinor += remainingMinor;
      overdueCount++;
    }

    if (daysOverdue <= 0) {
      agingMinor.current += remainingMinor;
    } else if (daysOverdue <= 30) {
      agingMinor.days1to30 += remainingMinor;
    } else if (daysOverdue <= 60) {
      agingMinor.days31to60 += remainingMinor;
    } else {
      agingMinor.days60Plus += remainingMinor;
    }
  }

  return {
    totalAP: fromMinorUnits(totalAPMinor),
    overdueAP: fromMinorUnits(overdueAPMinor),
    totalCount,
    overdueCount,
    aging: {
      current: fromMinorUnits(agingMinor.current),
      days1to30: fromMinorUnits(agingMinor.days1to30),
      days31to60: fromMinorUnits(agingMinor.days31to60),
      days60Plus: fromMinorUnits(agingMinor.days60Plus),
    },
  };
}

/**
 * Days Sales Outstanding (DSO):
 * DSO = (Total Accounts Receivable / Total Revenue) * Period Days
 */
export function calculateDSO(
  totalAR: number,
  totalRevenue: number,
  periodDays: number = 30
): number {
  const safeRev = sanitizeAmount(totalRevenue);
  if (safeRev <= 0) return 0;
  const safeDays = Math.max(1, periodDays);
  const dailySales = safeDiv(safeRev, safeDays);
  if (dailySales <= 0) return 0;
  return Math.round(sanitizeAmount(totalAR) / dailySales);
}

/**
 * Working Capital & Current Ratio:
 * Net Working Capital = Current Assets (Liquid Cash + AR) - Current Liabilities (AP)
 * Current Ratio = Current Assets / Current Liabilities
 */
export function calculateWorkingCapital(
  liquidCash: number,
  totalAR: number,
  totalAP: number
): {
  currentAssets: number;
  currentLiabilities: number;
  netWorkingCapital: number;
  workingCapitalRatio: number;
} {
  const currentAssets = safeAdd(liquidCash, totalAR);
  const currentLiabilities = Math.max(1, sanitizeAmount(totalAP));
  const netWorkingCapital = safeSub(currentAssets, currentLiabilities);
  const workingCapitalRatio = roundMoney(currentAssets / currentLiabilities);

  return {
    currentAssets,
    currentLiabilities,
    netWorkingCapital,
    workingCapitalRatio,
  };
}

// ============================================================================
// 5. BUDGET UTILIZATION & EXPENSE CONTROLS
// ============================================================================

export function calculateBudgetUtilization(
  limits: Record<string, number>,
  transactions: Transaction[],
  options?: {
    currentMonth?: string;
    previousMonth?: string;
  }
): BudgetUtilizationSummary {
  let totalBudgetMinor = 0;
  let totalSpentMinor = 0;
  const spentByCategoryMinor: Record<string, number> = {};
  const prevSpentByCategoryMinor: Record<string, number> = {};

  // Initialize all defined categories
  for (const [cat, limit] of Object.entries(limits)) {
    const limitMinor = toMinorUnits(sanitizeAmount(limit));
    totalBudgetMinor += limitMinor;
    spentByCategoryMinor[cat] = 0;
    prevSpentByCategoryMinor[cat] = 0;
  }

  // Aggregate actual spending from transactions
  for (const tx of transactions) {
    if (tx.type === 'outflow' && tx.category) {
      const minor = toMinorUnits(tx.amount);
      const txMonth = tx.date ? tx.date.slice(0, 7) : '';

      if (options?.currentMonth) {
        if (txMonth === options.currentMonth) {
          spentByCategoryMinor[tx.category] = (spentByCategoryMinor[tx.category] || 0) + minor;
          totalSpentMinor += minor;
        } else if (options.previousMonth && txMonth === options.previousMonth) {
          prevSpentByCategoryMinor[tx.category] = (prevSpentByCategoryMinor[tx.category] || 0) + minor;
        }
      } else {
        spentByCategoryMinor[tx.category] = (spentByCategoryMinor[tx.category] || 0) + minor;
        totalSpentMinor += minor;
      }
    }
  }

  const categoryBreakdown: BudgetUtilizationSummary['categoryBreakdown'] = {};
  const alerts: BudgetAlertItem[] = [];

  for (const [cat, limit] of Object.entries(limits)) {
    const limitAmount = sanitizeAmount(limit);
    const spentAmount = fromMinorUnits(spentByCategoryMinor[cat] || 0);
    const prevSpentAmount = fromMinorUnits(prevSpentByCategoryMinor[cat] || 0);
    const remaining = safeSub(limitAmount, spentAmount);
    const utilPercent = limitAmount > 0 ? safePercentage(spentAmount, limitAmount) : 0;

    let status: 'under_budget' | 'warning' | 'over_budget' = 'under_budget';
    let alertLevel: BudgetAlertLevel = 'none';

    // In-app alerts triggered at 70%, 90%, and 100% thresholds
    if (utilPercent > 100) {
      status = 'over_budget';
      alertLevel = 'breached_100';
      const overAmount = safeSub(spentAmount, limitAmount);
      alerts.push({
        category: cat,
        threshold: 100,
        level: 'breached',
        message: `Limit breached by ৳${overAmount.toLocaleString()} (${utilPercent}% consumed)`,
        messageBn: `বাজেট সীমা ৳${overAmount.toLocaleString()} টাকা অতিক্রম করেছে (${utilPercent}% ব্যয়)`,
        spent: spentAmount,
        limit: limitAmount,
        utilizationPercent: utilPercent,
      });
    } else if (utilPercent >= 90) {
      status = 'warning';
      alertLevel = 'warning_90';
      const remainingCushion = safeSub(limitAmount, spentAmount);
      alerts.push({
        category: cat,
        threshold: 90,
        level: 'warning',
        message: `Critical threshold: ${utilPercent}% consumed, only ৳${remainingCushion.toLocaleString()} remaining`,
        messageBn: `জরুরি সতর্কতা: বাজেটের ${utilPercent}% খরচ হয়েছে, বাকি মাত্র ৳${remainingCushion.toLocaleString()}`,
        spent: spentAmount,
        limit: limitAmount,
        utilizationPercent: utilPercent,
      });
    } else if (utilPercent >= 70) {
      status = utilPercent >= 80 ? 'warning' : 'under_budget';
      alertLevel = 'caution_70';
      const remainingCushion = safeSub(limitAmount, spentAmount);
      alerts.push({
        category: cat,
        threshold: 70,
        level: 'caution',
        message: `Caution: ${utilPercent}% consumed (৳${remainingCushion.toLocaleString()} cushion remaining)`,
        messageBn: `সতর্কতা: বাজেটের ${utilPercent}% খরচ হয়েছে (অবশিষ্ট ৳${remainingCushion.toLocaleString()})`,
        spent: spentAmount,
        limit: limitAmount,
        utilizationPercent: utilPercent,
      });
    }

    const momChangeAmount = prevSpentAmount > 0 ? safeSub(spentAmount, prevSpentAmount) : 0;
    const momChangePercent =
      prevSpentAmount > 0 ? safePercentage(spentAmount - prevSpentAmount, prevSpentAmount) : 0;

    categoryBreakdown[cat] = {
      limit: roundMoney(limitAmount),
      spent: roundMoney(spentAmount),
      remaining: roundMoney(remaining),
      utilizationPercent: utilPercent,
      status,
      alertLevel,
      momChangeAmount: roundMoney(momChangeAmount),
      momChangePercent,
      prevMonthSpent: roundMoney(prevSpentAmount),
    };
  }

  const totalBudget = fromMinorUnits(totalBudgetMinor);
  const totalSpent = fromMinorUnits(totalSpentMinor);
  const remainingBudget = safeSub(totalBudget, totalSpent);
  const overallUtilizationPercent =
    totalBudget > 0 ? safePercentage(totalSpent, totalBudget) : 0;

  return {
    totalBudget,
    totalSpent,
    remainingBudget,
    overallUtilizationPercent,
    categoryBreakdown,
    alerts,
  };
}

/**
 * Identify unusually high expenses strictly supported by transaction data.
 * Flags transactions that are statistically high multiples of category baseline
 * or consume a disproportionate share (>35%) of a category's budget.
 */
export function identifyUnusuallyHighExpenses(
  transactions: Transaction[],
  budgetLimits: Record<string, number> = {},
  monthPrefix?: string
): ExpenseAnomaly[] {
  const relevantTxs = transactions.filter((tx) => {
    if (tx.type !== 'outflow') return false;
    if (monthPrefix && tx.date && !tx.date.startsWith(monthPrefix)) return false;
    return true;
  });

  const catMap = new Map<string, Transaction[]>();
  for (const tx of relevantTxs) {
    const list = catMap.get(tx.category) || [];
    list.push(tx);
    catMap.set(tx.category, list);
  }

  const anomalies: ExpenseAnomaly[] = [];

  for (const [cat, txs] of catMap.entries()) {
    if (txs.length === 0) continue;

    const totalAmount = txs.reduce((sum, t) => sum + t.amount, 0);
    const avgAmount = roundMoney(totalAmount / txs.length);
    const categoryLimit = budgetLimits[cat] || 0;

    for (const tx of txs) {
      const isSignificantAmount = tx.amount >= 1500;
      const isHighMultipleOfAvg = txs.length >= 2 && tx.amount >= avgAmount * 1.8;
      const isLargeShareOfLimit = categoryLimit > 0 && tx.amount >= categoryLimit * 0.35 && tx.amount >= 2000;

      if (isSignificantAmount && (isHighMultipleOfAvg || isLargeShareOfLimit)) {
        const ratio = roundMoney(avgAmount > 0 ? tx.amount / avgAmount : 1);
        let reason = '';
        let reasonBn = '';

        if (isHighMultipleOfAvg) {
          reason = `Transaction of ৳${tx.amount.toLocaleString()} is ${ratio}x higher than category average of ৳${avgAmount.toLocaleString()}.`;
          reasonBn = `৳${tx.amount.toLocaleString()} টাকার লেনদেনটি এই খাতের গড় (৳${avgAmount.toLocaleString()}) এর চেয়ে ${ratio} গুণ বেশি।`;
        } else {
          const limitShare = Math.round((tx.amount / categoryLimit) * 100);
          reason = `Single expense of ৳${tx.amount.toLocaleString()} consumed ${limitShare}% of the monthly budget limit (৳${categoryLimit.toLocaleString()}).`;
          reasonBn = `একক খরচে ৳${tx.amount.toLocaleString()} টাকা এই খাতের মাসিক বাজেটের ${limitShare}% গ্রাস করেছে।`;
        }

        anomalies.push({
          id: `anomaly-${tx.id}`,
          transactionId: tx.id,
          date: tx.date,
          description: tx.description,
          category: tx.category,
          amount: tx.amount,
          averageAmount: avgAmount,
          ratio,
          budgetLimit: categoryLimit > 0 ? categoryLimit : undefined,
          reason,
          reasonBn,
        });
      }
    }
  }

  return anomalies.sort((a, b) => b.amount - a.amount);
}

/**
 * Generate practical, data-backed cost-saving suggestions based on spending patterns.
 */
export function generateCostSavingRecommendations(
  budgetSummary: BudgetUtilizationSummary,
  transactions: Transaction[] = []
): CostSavingRecommendation[] {
  const recommendations: CostSavingRecommendation[] = [];
  const breakdown = budgetSummary.categoryBreakdown;

  // 1. MFS Fees Recommendation
  const mfsData = breakdown['বিকাশ/নগদ ক্যাশআউট চার্জ (MFS Fees)'];
  const mfsSpent = mfsData?.spent || 0;
  if (mfsSpent >= 1000 || (mfsData && mfsData.utilizationPercent >= 65)) {
    recommendations.push({
      id: 'rec-mfs-fees',
      category: 'বিকাশ/নগদ ক্যাশআউট চার্জ (MFS Fees)',
      title: 'Shift Vendor Settlements from MFS Cashout to Direct Bank Transfer',
      titleBn: 'বিকাশ/নগদ ক্যাশআউট চার্জ বাঁচিয়ে সরাসরি ব্যাংক ট্রান্সফার ব্যবহার',
      description: `Your business spent ৳${mfsSpent.toLocaleString()} on MFS agent cashout tariffs (1.85%). Transitioning supplier payouts to zero-fee or flat ৳10 BEFTN/NPSB bank transfers saves immediate operational cash.`,
      descriptionBn: `বিকাশ/নগদ ক্যাশআউটে ১.৮৫% হারে চলতি মাসে ৳${mfsSpent.toLocaleString()} খরচ হয়েছে। মহাজনদের পেমেন্ট সরাসরি ব্যাংক ট্রান্সফারে (BEFTN/NPSB) দিলে মাসে মোটা অঙ্কের চার্জ বাঁচবে।`,
      potentialMonthlySavings: Math.max(1500, Math.round(mfsSpent * 0.65)),
      impactLevel: 'HIGH',
      status: 'active',
      actionableStep: 'Open internet banking on Citytouch/Astha/Cellfin for wholesaler settlements above ৳5,000.',
      actionableStepBn: '৳৫,০০০ এর বেশি মহাজনের দেনা সরাসরি ব্যাংক অ্যাপ বা চেকের মাধ্যমে পরিশোধ করুন।',
    });
  }

  // 2. Courier & Delivery Recommendation
  const courierData = breakdown['কুরিয়ার ও ডেলিভারি (Courier & Delivery)'];
  const courierSpent = courierData?.spent || 0;
  if (courierSpent >= 4000 || (courierData && courierData.utilizationPercent >= 65)) {
    recommendations.push({
      id: 'rec-courier-slab',
      category: 'কুরিয়ার ও ডেলিভারি (Courier & Delivery)',
      title: 'Lock In Corporate Volume Pricing with Courier Partners',
      titleBn: 'কুরিয়ার পার্টনারদের সাথে কর্পোরেট ভলিউম ডিসকাউন্ট চুক্তি',
      description: `Delivery expenditure reached ৳${courierSpent.toLocaleString()}. Signing a corporate SME agreement with Steadfast, Pathao, or Paperfly for regular volume yields a ৳15–25 reduction per consignment.`,
      descriptionBn: `কুরিয়ার ও ডেলিভারিতে ৳${courierSpent.toLocaleString()} খরচ হয়েছে। স্টেডফাস্ট বা পাঠাও-এর সাথে মার্চেন্ট ভলিউম চুক্তি করলে পার্সেল প্রতি ৳১৫-২৫ টাকা কমবে।`,
      potentialMonthlySavings: Math.max(2000, Math.round(courierSpent * 0.18)),
      impactLevel: 'HIGH',
      status: 'active',
      actionableStep: 'Request an account manager review to upgrade your shipping tier based on past order count.',
      actionableStepBn: 'মাসিক পার্সেলের গড় সংখ্যার ভিত্তিতে কুরিয়ার মার্চেন্ট পোর্টালে রেট কমানোর আবেদন করুন।',
    });
  }

  // 3. Packaging Bulk Batching
  const pkgData = breakdown['প্যাকেজিং খরচ (Packaging)'];
  const pkgSpent = pkgData?.spent || 0;
  if (pkgSpent >= 3000 || (pkgData && pkgData.utilizationPercent >= 70)) {
    recommendations.push({
      id: 'rec-packaging-bulk',
      category: 'প্যাকেজিং খরচ (Packaging)',
      title: 'Procure Packaging Poly & Boxes in 500+ Wholesale Batches',
      titleBn: 'কার্টন ও প্যাকেজিং পলি ৫০০+ পিসের পাইকারি লটে সংগ্রহ',
      description: `Frequent small packaging purchases in retail quantities inflated unit costs to ৳${pkgSpent.toLocaleString()}. Sourcing cartons and branded tape from Chawkbazar/Armanitola wholesale hubs saves 25–30%.`,
      descriptionBn: `খুচরা দোকান থেকে ঘনঘন অল্প পলি ও টেপ কেনার কারণে খরচ বেড়ে ৳${pkgSpent.toLocaleString()} হয়েছে। চকবাজার থেকে ৫০০ পিসের পাইকারি বান্ডিল আনলে প্রতি ইউনিটে ৩০% সাশ্রয় হবে।`,
      potentialMonthlySavings: Math.max(1200, Math.round(pkgSpent * 0.22)),
      impactLevel: 'MEDIUM',
      status: 'active',
      actionableStep: 'Pre-order 1 month of standard shipping boxes in advance directly from printing presses.',
      actionableStepBn: 'প্রেস বা পাইকারি কারখানা থেকে একবারে পুরো মাসের কার্টন ও পলি অর্ডার করুন।',
    });
  }

  // 4. Marketing & Facebook Ads
  const adData = breakdown['ফেসবুক বুস্টিং ও বিজ্ঞাপন (Marketing & Ads)'];
  const adSpent = adData?.spent || 0;
  if (adSpent >= 5000 || (adData && adData.utilizationPercent >= 70)) {
    recommendations.push({
      id: 'rec-ad-retargeting',
      category: 'ফেসবুক বুস্টিং ও বিজ্ঞাপন (Marketing & Ads)',
      title: 'Optimize Ad Spend by Shifting from Broad Reach to Retargeting',
      titleBn: 'বিজ্ঞাপনের বাজেট সাধারণ বুস্টিং থেকে রিটার্গেটিং ও লয়াল কাস্টমারে রূপান্তর',
      description: `Current marketing burn is ৳${adSpent.toLocaleString()}. Avoid low-converting broad interest targeting; allocate 60% of budget to customer lookalikes and WhatsApp re-engagement.`,
      descriptionBn: `বিজ্ঞাপন খরচ ৳${adSpent.toLocaleString()} টাকায় পৌঁছেছে। নতুন কাস্টমার বুস্টিংয়ের পাশাপাশি পুরনো সন্তুষ্ট গ্রাহকদের হোয়াটসঅ্যাপ ক্যাটালগ পাঠিয়ে খরচ কমান।`,
      potentialMonthlySavings: Math.max(2500, Math.round(adSpent * 0.25)),
      impactLevel: 'MEDIUM',
      status: 'active',
      actionableStep: 'Pause bottom-performing ad sets with high cost-per-message (>৳25) and refocus on top products.',
      actionableStepBn: 'যেসব বিজ্ঞাপনে মেসেজ বা বিক্রির খরচ বেশি সেগুলো বন্ধ করে শুধু বিক্রিত পণ্যে বুস্ট দিন।',
    });
  }

  // 5. Wholesale Stock / COGS Discount
  const cogsData = breakdown['মালের ক্রয়মূল্য (COGS / Stock Purchase)'];
  const cogsSpent = cogsData?.spent || 0;
  if (cogsSpent >= 30000 || (cogsData && cogsData.utilizationPercent >= 75)) {
    recommendations.push({
      id: 'rec-cogs-cash-discount',
      category: 'মালের ক্রয়মূল্য (COGS / Stock Purchase)',
      title: 'Negotiate 2–3% Prompt Cash Settlement Discounts with Distributors',
      titleBn: 'পাইকারি মহাজনদের কাছ থেকে নগদ পরিশোধে ২-৩% ক্যাশ ডিসকাউন্ট গ্রহণ',
      description: `Inventory purchasing reached ৳${cogsSpent.toLocaleString()}. Wholesalers routinely grant 2–3% trade discounts for prompt cash clearance on delivery rather than 30-day rolling credit.`,
      descriptionBn: `মালের ক্রয়মূল্য ৳${cogsSpent.toLocaleString()} টাকায় পৌঁছেছে। মহাজনকে বাকির বদলে চালান সরবরাহের সময় নগদ বা ৩ দিনে পরিশোধ করলে ২-৩% কমিশন ছাড় পাওয়া সম্ভব।`,
      potentialMonthlySavings: Math.max(4000, Math.round(cogsSpent * 0.025)),
      impactLevel: 'HIGH',
      status: 'active',
      actionableStep: 'Propose cash clearing on arrival in exchange for an extra 2.5% invoice price deduction.',
      actionableStepBn: 'মৌলভীবাজারের মহাজনদের সাথে কথা বলে ক্যাশ ডিসকাউন্টের শর্ত চূড়ান্ত করুন।',
    });
  }

  // 6. Utility & Overhead Scheduling
  const rentData = breakdown['দোকান ভাড়া ও বিদ্যুৎ (Shop Rent & Electricity)'];
  const rentSpent = rentData?.spent || 0;
  if (rentSpent >= 10000 || (rentData && rentData.utilizationPercent >= 75)) {
    recommendations.push({
      id: 'rec-electricity-efficiency',
      category: 'দোকান ভাড়া ও বিদ্যুৎ (Shop Rent & Electricity)',
      title: 'Audit Heavy Commercial Compressor Loads & Sub-meter Peak Usage',
      titleBn: 'ডিপ ফ্রিজ ও পিক-আওয়ার বিদ্যুৎ ব্যবহার নিয়ন্ত্রণ',
      description: `Utilities and rent consumed ৳${rentSpent.toLocaleString()}. Adjusting display cooler thermostats by 2°C and switching non-customer interior lighting to LED cuts commercial utility tariffs.`,
      descriptionBn: `ভাড়া ও ইউটিলিটিতে ৳${rentSpent.toLocaleString()} খরচ হয়েছে। ডিপ ফ্রিজের থার্মোস্ট্যাট সঠিক মাত্রায় রাখা এবং এলইডি বাল্ব ব্যবহারে বিদ্যুৎ বিল ১২-১৫% কমবে।`,
      potentialMonthlySavings: Math.max(1000, Math.round(rentSpent * 0.12)),
      impactLevel: 'LOW',
      status: 'active',
      actionableStep: 'Service cooling coil condensers to prevent peak compressor overdraw.',
      actionableStepBn: 'ফ্রিজের কয়েল সার্ভিসিং করিয়ে অতিরিক্ত বিদ্যুৎ টানা বন্ধ করুন।',
    });
  }

  // Always ensure at least 2 general practical recommendations if business is in early stage
  if (recommendations.length < 2) {
    recommendations.push({
      id: 'rec-buffer-discipline',
      category: 'সাধারণ পরিচালনা (General Operations)',
      title: 'Maintain a 15% Monthly Contingency Buffer Under Total Budget',
      titleBn: 'মোট বাজেটের ১৫% জরুরি আপৎকালীন কুশন হিসেবে সংরক্ষণ',
      description: 'Preserving a 15% unallocated margin protects SME working capital against sudden price spikes in raw materials or fuel tariffs.',
      descriptionBn: 'বাজেট সীমার ১৫% খরচ না করে হাতে রাখলে হঠাৎ পণ্যের দর বা পরিবহন ভাড়া বাড়লেও নগদ সংকট তৈরি হয় না।',
      potentialMonthlySavings: 5000,
      impactLevel: 'MEDIUM',
      status: 'active',
      actionableStep: 'Cap total operational commitments at 85% of projected monthly gross cash inflow.',
      actionableStepBn: 'মাসিক সম্ভাব্য নগদ আয়ের সর্বোচ্চ ৮৫% পর্যন্ত ব্যয়ের সীমা নির্ধারণ করুন।',
    });
  }

  return recommendations;
}

// ============================================================================
// 6. LOAN INTEREST & REPAYMENT CALCULATIONS
// ============================================================================

export interface LoanEMIResult {
  monthlyEMI: number;
  totalPayable: number;
  totalInterest: number;
  monthlyInterestRate: number;
  gracePeriodEMI: number;
  postGraceTenure: number;
}

/**
 * Decimal-safe Equal Monthly Installment (EMI) calculation using standard reducing-balance formula:
 * EMI = P * r * (1 + r)^n / ((1 + r)^n - 1)
 * where r = annualRate / 12, n = active amortization months.
 *
 * Edge cases:
 * - 0% interest rate (Zero-Interest / Islamic Qard Hasan): EMI = P / n
 * - Grace period (moratorium): interest-only during grace months, reducing balance afterwards
 * - 0 or negative tenure: handled safely
 */
export function calculateLoanEMI(
  principal: number,
  annualInterestRatePercent: number,
  tenureMonths: number,
  gracePeriodMonths: number = 0
): LoanEMIResult {
  const P = Math.max(0, sanitizeAmount(principal));
  const n = Math.max(1, Math.round(sanitizeAmount(tenureMonths, 1)));
  const annualR = Math.max(0, sanitizeAmount(annualInterestRatePercent, 0));
  const g = Math.max(0, Math.min(Math.round(sanitizeAmount(gracePeriodMonths, 0)), n - 1));
  const activeTenure = Math.max(1, n - g);

  if (P === 0) {
    return {
      monthlyEMI: 0,
      totalPayable: 0,
      totalInterest: 0,
      monthlyInterestRate: 0,
      gracePeriodEMI: 0,
      postGraceTenure: activeTenure,
    };
  }

  const monthlyR = annualR > 0 ? (annualR / 100) / 12 : 0;
  const gracePeriodEMI = g > 0 ? roundMoney(P * monthlyR) : 0;

  // 0% interest rate edge case (zero-interest loans)
  if (annualR === 0 || monthlyR === 0) {
    const emi = roundMoney(P / activeTenure);
    const total = P;
    return {
      monthlyEMI: emi,
      totalPayable: total,
      totalInterest: 0,
      monthlyInterestRate: 0,
      gracePeriodEMI: 0,
      postGraceTenure: activeTenure,
    };
  }

  // Standard reducing-balance amortization for active tenure
  const factor = Math.pow(1 + monthlyR, activeTenure);
  const rawEMI = (P * monthlyR * factor) / (factor - 1);
  const monthlyEMI = Math.round(rawEMI);

  const graceTotalInterest = roundMoney(gracePeriodEMI * g);
  const postGraceTotalPayable = roundMoney(monthlyEMI * activeTenure);
  const postGraceInterest = Math.max(0, safeSub(postGraceTotalPayable, P));
  const totalInterest = roundMoney(graceTotalInterest + postGraceInterest);
  const totalPayable = roundMoney(P + totalInterest);

  return {
    monthlyEMI,
    totalPayable,
    totalInterest,
    monthlyInterestRate: monthlyR,
    gracePeriodEMI,
    postGraceTenure: activeTenure,
  };
}

/**
 * Generate a complete, exact Amortization Schedule:
 * Supports reducing balance amortization, zero-interest loans, and grace periods.
 * Guarantees that minor-unit rounding adjustments in the final month
 * result in an ending balance of exactly 0.00!
 */
export function calculateAmortizationSchedule(
  principal: number,
  annualInterestRatePercent: number,
  tenureMonths: number,
  gracePeriodMonths: number = 0
): LoanAmortizationRow[] {
  const P = Math.max(0, sanitizeAmount(principal));
  const n = Math.max(1, Math.round(sanitizeAmount(tenureMonths, 1)));
  if (P === 0) return [];

  const g = Math.max(0, Math.min(Math.round(sanitizeAmount(gracePeriodMonths, 0)), n - 1));
  const { monthlyEMI, monthlyInterestRate, gracePeriodEMI } = calculateLoanEMI(
    P,
    annualInterestRatePercent,
    n,
    g
  );

  const schedule: LoanAmortizationRow[] = [];
  let balance = P;

  // 1. Grace Period Months (Interest-only, principal deferred)
  for (let month = 1; month <= g; month++) {
    schedule.push({
      month,
      beginningBalance: balance,
      emi: gracePeriodEMI,
      principalPayment: 0,
      interestPayment: gracePeriodEMI,
      endingBalance: balance,
      isGracePeriod: true,
    });
  }

  // 2. Active Amortization Period (Reducing balance repayment)
  for (let month = g + 1; month <= n; month++) {
    const beginningBalance = balance;
    let interestPayment = roundMoney(balance * monthlyInterestRate);
    let principalPayment = roundMoney(monthlyEMI - interestPayment);

    // Final month cleanup: absorb any residual poisha so ending balance is strictly 0.00
    if (month === n || principalPayment > balance) {
      principalPayment = balance;
      interestPayment = Math.max(0, roundMoney(monthlyEMI - principalPayment));
      balance = 0;
    } else {
      balance = Math.max(0, roundMoney(balance - principalPayment));
    }

    schedule.push({
      month,
      beginningBalance,
      emi: monthlyEMI,
      principalPayment,
      interestPayment,
      endingBalance: balance,
      isGracePeriod: false,
    });
  }

  return schedule;
}

export interface LoanAffordabilityOptions {
  existingMonthlyDebt?: number;
  processingFee?: number;
  gracePeriodMonths?: number;
  profile?: BusinessProfile;
  metrics?: FinancialHealthMetrics;
  transactions?: Transaction[];
  customerDues?: CustomerDue[];
}

/**
 * Calculate SME Loan Affordability, Repayment Burden, DSCR, Loan Readiness Indicator,
 * and Adjustable Scenarios for Bangladeshi SMEs.
 */
export function calculateLoanAffordability(
  loanAmount: number,
  interestRate: number = 11.5,
  tenureMonths: number = 24,
  monthlyNetSurplus: number = 55000,
  options: LoanAffordabilityOptions = {}
): LoanSimulation {
  const P = Math.max(1000, sanitizeAmount(loanAmount, 1000));
  const rate = Math.max(0, sanitizeAmount(interestRate, 11.5));
  const n = Math.max(3, Math.round(sanitizeAmount(tenureMonths, 24)));
  const existingDebt = Math.max(0, sanitizeAmount(options.existingMonthlyDebt || 0));
  const fee = Math.max(0, sanitizeAmount(options.processingFee || 0));
  const grace = Math.max(0, Math.min(Math.round(sanitizeAmount(options.gracePeriodMonths || 0)), n - 1));

  // Auto-sync monthly free cash flow from metrics if available and not explicitly provided
  let safeSurplus = Math.max(1000, sanitizeAmount(monthlyNetSurplus, 55000));
  if (options.metrics && options.metrics.netProfit > 5000 && monthlyNetSurplus === 55000) {
    safeSurplus = options.metrics.netProfit;
  }

  const { monthlyEMI, totalPayable, totalInterest } = calculateLoanEMI(P, rate, n, grace);
  const schedule = calculateAmortizationSchedule(P, rate, n, grace);

  // Total monthly debt service obligations = New EMI + Existing Monthly Debt Payments
  const totalMonthlyDebtService = roundMoney(monthlyEMI + existingDebt);
  const totalRepaymentWithFees = roundMoney(totalPayable + fee);

  // Debt Service Coverage Ratio (DSCR) = Free Cash Flow / Total Monthly Debt Service
  const safeDebtService = Math.max(1, totalMonthlyDebtService);
  const dscr = Number((safeSurplus / safeDebtService).toFixed(2));

  // Debt Burden Ratio (DBR %) = Total Debt Service / Free Cash Flow * 100%
  const debtBurdenRatioPercent = Number(((totalMonthlyDebtService / safeSurplus) * 100).toFixed(1));

  // Net Free Cash Flow Remaining Cushion
  const freeCashFlowCushion = roundMoney(safeSurplus - totalMonthlyDebtService);

  // Affordability Status classification
  let affordabilityStatus: 'SAFE' | 'CAUTION' | 'RISKY' = 'SAFE';
  if (dscr >= 1.5 && debtBurdenRatioPercent <= 60) {
    affordabilityStatus = 'SAFE';
  } else if (dscr >= 1.05 && debtBurdenRatioPercent <= 90) {
    affordabilityStatus = 'CAUTION';
  } else {
    affordabilityStatus = 'RISKY';
  }

  // Safe EMI limit (conservative 60% of monthly operational surplus minus existing debt)
  const maxSafeTotalDebt = roundMoney(safeSurplus * 0.6);
  const maxSafeEmi = Math.max(0, roundMoney(maxSafeTotalDebt - existingDebt));

  // Back-calculate maximum safe borrowing capacity
  let maxSafeLoan = 0;
  if (maxSafeEmi > 0) {
    const activeN = Math.max(1, n - grace);
    if (rate === 0) {
      maxSafeLoan = roundMoney(maxSafeEmi * activeN);
    } else {
      const monthlyR = (rate / 100) / 12;
      const factor = Math.pow(1 + monthlyR, activeN);
      maxSafeLoan = Math.round((maxSafeEmi * (factor - 1)) / (monthlyR * factor));
    }
  }

  // ==========================================================================
  // TRANSPARENT LOAN READINESS ASSESSMENT ENGINE
  // ==========================================================================
  const factors: LoanReadinessFactor[] = [];
  let score = 0;

  // Factor 1: Debt Service Coverage Ratio (DSCR) [40 points max]
  if (dscr >= 1.6) {
    score += 40;
    factors.push({
      factor: 'Debt Service Coverage (DSCR)',
      factorBn: 'ঋণ পরিশোধ কভারেজ অনুপাত (DSCR)',
      status: 'SAFE',
      detail: `DSCR of ${dscr}x is strong (benchmark >= 1.5x). Free cash flow covers ${dscr} times your combined debt installments.`,
      detailBn: `DSCR অনুপাত ${dscr}x যথেষ্ট নিরাপদ (মানদণ্ড >= ১.৫x)। ব্যবসার ক্যাশ ফ্লো মোট কিস্তির চেয়ে ${dscr} গুণ বেশি।`,
    });
  } else if (dscr >= 1.15) {
    score += 24;
    factors.push({
      factor: 'Debt Service Coverage (DSCR)',
      factorBn: 'ঋণ পরিশোধ কভারেজ অনুপাত (DSCR)',
      status: 'CAUTION',
      detail: `DSCR of ${dscr}x is tight (benchmark >= 1.5x). Margins are narrow if sales fluctuate unexpectedly.`,
      detailBn: `DSCR অনুপাত ${dscr}x কিছুটা ঝুঁকিপূর্ণ। বিক্রি সামান্য কমলেই কিস্তি পরিশোধে টানাপোড়েন হতে পারে।`,
    });
  } else {
    score += 6;
    factors.push({
      factor: 'Debt Service Coverage (DSCR)',
      factorBn: 'ঋণ পরিশোধ কভারেজ অনুপাত (DSCR)',
      status: 'RISKY',
      detail: `DSCR of ${dscr}x is dangerously low (< 1.15x). High probability of operational cash deficit and missed installments.`,
      detailBn: `DSCR অনুপাত ${dscr}x অত্যন্ত ঝুঁকিপূর্ণ। কিস্তির টাকার বিপরীতে পর্যাপ্ত ক্যাশ ফ্লো নেই, খেলাপি হওয়ার প্রবল ঝুঁকি।`,
    });
  }

  // Factor 2: Debt Burden Ratio (% of free cash flow) [30 points max]
  if (debtBurdenRatioPercent <= 40) {
    score += 30;
    factors.push({
      factor: 'Debt Burden Ratio (DBR)',
      factorBn: 'মোট ঋণভার অনুপাত (DBR)',
      status: 'SAFE',
      detail: `Debt burden is ${debtBurdenRatioPercent}% (safe zone <= 40%). Leaves over 60% of free cash for business operations.`,
      detailBn: `মোট ঋণভার মাত্র ${debtBurdenRatioPercent}% (নিরাপদ সীমা <= ৪০%)। ব্যবসার স্বাভাবিক পরিচালনার জন্য ৬০% টাকা উদ্বৃত্ত থাকে।`,
    });
  } else if (debtBurdenRatioPercent <= 65) {
    score += 18;
    factors.push({
      factor: 'Debt Burden Ratio (DBR)',
      factorBn: 'মোট ঋণভার অনুপাত (DBR)',
      status: 'CAUTION',
      detail: `Debt burden is ${debtBurdenRatioPercent}% (caution zone 40–65%). Over half your free cash will be tied up in debt service.`,
      detailBn: `মোট ঋণভার ${debtBurdenRatioPercent}%। ব্যবসার মাসিক লাভের অর্ধেকের বেশি কিস্তিতে চলে যাবে।`,
    });
  } else {
    score += 4;
    factors.push({
      factor: 'Debt Burden Ratio (DBR)',
      factorBn: 'মোট ঋণভার অনুপাত (DBR)',
      status: 'RISKY',
      detail: `Debt burden is ${debtBurdenRatioPercent}% (> 65%). Unaffordable leverage that may starve your working capital.`,
      detailBn: `ঋণভার ${debtBurdenRatioPercent}% অত্যন্ত বেশি। ব্যবসার চলতি মূলধনে মারাত্মক টান পড়বে।`,
    });
  }

  // Factor 3: Cash Flow Cushion Remaining [20 points max]
  if (freeCashFlowCushion >= 25000) {
    score += 20;
    factors.push({
      factor: 'Monthly Cash Cushion',
      factorBn: 'মাসিক নগদ রিজার্ভ কুশন',
      status: 'SAFE',
      detail: `Healthy remaining monthly surplus of ৳${freeCashFlowCushion.toLocaleString()} after paying all installments.`,
      detailBn: `সকল কিস্তি দেওয়ার পরও প্রতি মাসে হাতে প্রায় ৳${freeCashFlowCushion.toLocaleString()} টাকা উদ্বৃত্ত থাকে।`,
    });
  } else if (freeCashFlowCushion > 5000) {
    score += 10;
    factors.push({
      factor: 'Monthly Cash Cushion',
      factorBn: 'মাসিক নগদ রিজার্ভ কুশন',
      status: 'CAUTION',
      detail: `Slim remaining surplus of ৳${freeCashFlowCushion.toLocaleString()}. Minor expense spikes could drain cash.`,
      detailBn: `কিস্তি পরিশোধের পর হাতে মাত্র ৳${freeCashFlowCushion.toLocaleString()} থাকে, যা জরুরি খরচের জন্য সামান্য।`,
    });
  } else {
    score += 0;
    factors.push({
      factor: 'Monthly Cash Cushion',
      factorBn: 'মাসিক নগদ রিজার্ভ কুশন',
      status: 'RISKY',
      detail: `Deficit or zero cushion (৳${freeCashFlowCushion.toLocaleString()}). Inflow is insufficient to meet debt deadlines.`,
      detailBn: `মাসিক ঘাটতি (৳${freeCashFlowCushion.toLocaleString()})। কিস্তির টাকা জোগাড় করতেই হিমশিম খেতে হবে।`,
    });
  }

  // Factor 4: Financial Records Liquidity (from actual balance records if available) [10 points max]
  if (options.metrics) {
    const liquidCash = options.metrics.currentCash || 0;
    const monthsCoverage = totalMonthlyDebtService > 0 ? liquidCash / totalMonthlyDebtService : 0;
    if (monthsCoverage >= 2.0) {
      score += 10;
      factors.push({
        factor: 'Liquid Reserve Buffer',
        factorBn: 'নগদ তহবিলের সক্ষমতা',
        status: 'SAFE',
        detail: `Liquid reserves (৳${liquidCash.toLocaleString()}) can cover ${monthsCoverage.toFixed(1)} months of debt installments as a safety net.`,
        detailBn: `হাতে ও ব্যাংকে থাকা নগদ টাকা (৳${liquidCash.toLocaleString()}) দিয়ে অনায়াসে ${monthsCoverage.toFixed(1)} মাসের কিস্তি দেওয়া সম্ভব।`,
      });
    } else if (monthsCoverage >= 1.0) {
      score += 5;
      factors.push({
        factor: 'Liquid Reserve Buffer',
        factorBn: 'নগদ তহবিলের সক্ষমতা',
        status: 'CAUTION',
        detail: `Liquid reserves cover ${monthsCoverage.toFixed(1)} months of debt installments. Modest safety cushion.`,
        detailBn: `বর্তমান নগদ ব্যালেন্স দিয়ে প্রায় ${monthsCoverage.toFixed(1)} মাসের কিস্তি ব্যাকআপ দেওয়া সম্ভব।`,
      });
    } else {
      score += 1;
      factors.push({
        factor: 'Liquid Reserve Buffer',
        factorBn: 'নগদ তহবিলের সক্ষমতা',
        status: 'RISKY',
        detail: `Low liquid reserves cover less than 1 month of installments. High vulnerability to delayed customer payments.`,
        detailBn: `জরুরি নগদ তহবিল ১ মাসের কিস্তির চেয়েও কম। গ্রাহকদের বাকি আদায়ে দেরি হলে সমস্যা হবে।`,
      });
    }
  } else {
    score += 8; // Neutral baseline when records are unlinked
  }

  const readinessScore = Math.min(100, Math.max(10, score));
  const readinessLevel: 'HIGH' | 'MODERATE' | 'LOW' =
    readinessScore >= 75 ? 'HIGH' : readinessScore >= 50 ? 'MODERATE' : 'LOW';

  const disclaimerText =
    'DISCLAIMER: This Loan Readiness Indicator is an educational cash flow simulation tool for internal management and does NOT constitute an official credit score (such as Bangladesh Bank CIB report) nor a guarantee of loan approval. Actual loan eligibility, interest rates, collateral/guarantor requirements, and sanction terms depend strictly on the lending bank or microfinance institution (MFI) credit underwriting policies.';

  const disclaimerTextBn =
    'সতর্কতা ও দায়মুক্তি: এই ঋণ প্রস্তুতি সূচকটি ব্যবসার অভ্যন্তরীণ ক্যাশ ফ্লো সক্ষমতা মূল্যায়নের জন্য তৈরি এবং এটি বাংলাদেশ ব্যাংকের সিআইবি (CIB) রিপোর্ট বা কোনো অফিসিয়াল ব্যাংক ক্রেডিট স্কোর নয়। এটি কোনোভাবেই ঋণ প্রাপ্তির নিশ্চয়তা দেয় না। ঋণের চূড়ান্ত অনুমোদন, সুদের হার, মর্টগেজ/জামিন এবং শর্তাবলি সম্পূর্ণভাবে সংশ্লিষ্ট ব্যাংক বা আর্থিক প্রতিষ্ঠানের ঋণনীতির ওপর নির্ভরশীল।';

  // ==========================================================================
  // ADJUSTABLE SCENARIOS GENERATOR
  // ==========================================================================
  const scenarios: LoanScenarioComparison[] = [
    {
      id: 'base',
      name: 'Base Case (Current Inputs)',
      nameBn: 'বর্তমান প্রস্তাবনা (Base Case)',
      description: `Principal: ৳${P.toLocaleString()} at ${rate}% for ${n} months`,
      descriptionBn: `আসল: ৳${P.toLocaleString()}, বার্ষিক সুদ: ${rate}%, মেয়াদ: ${n} মাস`,
      principalAmount: P,
      annualInterestRate: rate,
      loanTenureMonths: n,
      monthlyInstallment: monthlyEMI,
      totalInterest,
      totalRepayment: totalPayable,
      debtBurdenRatioPercent,
      dscr,
      readinessLevel,
      savingsOrCostVsBase: 0,
    },
    {
      id: 'rate_stress',
      name: 'Interest Rate Shock (+2.5% p.a.)',
      nameBn: 'সুদের হার বৃদ্ধি (+২.৫% শক)',
      description: 'Simulates floating interest rate hikes or tighter commercial bank lending margins',
      descriptionBn: 'ভবিষ্যতে ব্যাংকের সুদের হার বাড়লে বা রিফাইন্যান্স বন্ধ হলে কিস্তির প্রভাব',
      principalAmount: P,
      annualInterestRate: rate + 2.5,
      loanTenureMonths: n,
      ...(() => {
        const stressedRate = rate + 2.5;
        const res = calculateLoanEMI(P, stressedRate, n, grace);
        const stressedTotalDebt = res.monthlyEMI + existingDebt;
        const stressedDscr = Number((safeSurplus / Math.max(1, stressedTotalDebt)).toFixed(2));
        const stressedDbr = Number(((stressedTotalDebt / safeSurplus) * 100).toFixed(1));
        return {
          monthlyInstallment: res.monthlyEMI,
          totalInterest: res.totalInterest,
          totalRepayment: res.totalPayable,
          debtBurdenRatioPercent: stressedDbr,
          dscr: stressedDscr,
          readinessLevel: stressedDscr >= 1.5 ? ('HIGH' as const) : stressedDscr >= 1.1 ? ('MODERATE' as const) : ('LOW' as const),
          savingsOrCostVsBase: res.totalInterest - totalInterest,
        };
      })(),
    },
    {
      id: 'tenure_extended',
      name: 'Extended Tenure (+12 Months)',
      nameBn: 'মেয়াদ বৃদ্ধি (+১২ মাস দীর্ঘমেয়াদি)',
      description: `Lowers monthly EMI by extending tenure to ${n + 12} months, reducing cashflow strain`,
      descriptionBn: `মেয়াদ বাড়িয়ে ${n + 12} মাস করলে মাসিক কিস্তি কমবে, তবে মোট সুদের খরচ কিছুটা বাড়বে`,
      principalAmount: P,
      annualInterestRate: rate,
      loanTenureMonths: n + 12,
      ...(() => {
        const extTenure = n + 12;
        const res = calculateLoanEMI(P, rate, extTenure, grace);
        const extTotalDebt = res.monthlyEMI + existingDebt;
        const extDscr = Number((safeSurplus / Math.max(1, extTotalDebt)).toFixed(2));
        const extDbr = Number(((extTotalDebt / safeSurplus) * 100).toFixed(1));
        return {
          monthlyInstallment: res.monthlyEMI,
          totalInterest: res.totalInterest,
          totalRepayment: res.totalPayable,
          debtBurdenRatioPercent: extDbr,
          dscr: extDscr,
          readinessLevel: extDscr >= 1.5 ? ('HIGH' as const) : extDscr >= 1.1 ? ('MODERATE' as const) : ('LOW' as const),
          savingsOrCostVsBase: res.totalInterest - totalInterest,
        };
      })(),
    },
    {
      id: 'fast_payoff',
      name: 'Fast Payoff (-6 / -12 Months)',
      nameBn: 'দ্রুত পরিশোধ (স্বল্পমেয়াদি)',
      description: `Accelerates repayment to reduce overall interest expenses`,
      descriptionBn: `কম মেয়াদে ঋণ শেষ করে ব্যাংককে অতিরিক্ত সুদ দেওয়া থেকে বাঁচুন`,
      principalAmount: P,
      annualInterestRate: rate,
      loanTenureMonths: Math.max(6, n > 18 ? n - 12 : Math.max(6, n - 6)),
      ...(() => {
        const fastTenure = Math.max(6, n > 18 ? n - 12 : Math.max(6, n - 6));
        const res = calculateLoanEMI(P, rate, fastTenure, Math.min(grace, fastTenure - 1));
        const fastTotalDebt = res.monthlyEMI + existingDebt;
        const fastDscr = Number((safeSurplus / Math.max(1, fastTotalDebt)).toFixed(2));
        const fastDbr = Number(((fastTotalDebt / safeSurplus) * 100).toFixed(1));
        return {
          monthlyInstallment: res.monthlyEMI,
          totalInterest: res.totalInterest,
          totalRepayment: res.totalPayable,
          debtBurdenRatioPercent: fastDbr,
          dscr: fastDscr,
          readinessLevel: fastDscr >= 1.5 ? ('HIGH' as const) : fastDscr >= 1.1 ? ('MODERATE' as const) : ('LOW' as const),
          savingsOrCostVsBase: res.totalInterest - totalInterest,
        };
      })(),
    },
    {
      id: 'zero_interest',
      name: 'Zero-Interest Facility (0% Rate)',
      nameBn: 'সুদমুক্ত এসএমই সুবিধা (০% সুদ)',
      description: 'Islamic Qard Hasan, government micro-grant, or interest-free supplier credit line',
      descriptionBn: 'সুদমুক্ত বা ইসলামিক কর্জে হাসানা সুবিধা—কোনো সুদ ছাড়া কেবল আসল পরিশোধ',
      principalAmount: P,
      annualInterestRate: 0,
      loanTenureMonths: n,
      ...(() => {
        const res = calculateLoanEMI(P, 0, n, grace);
        const zeroTotalDebt = res.monthlyEMI + existingDebt;
        const zeroDscr = Number((safeSurplus / Math.max(1, zeroTotalDebt)).toFixed(2));
        const zeroDbr = Number(((zeroTotalDebt / safeSurplus) * 100).toFixed(1));
        return {
          monthlyInstallment: res.monthlyEMI,
          totalInterest: 0,
          totalRepayment: P,
          debtBurdenRatioPercent: zeroDbr,
          dscr: zeroDscr,
          readinessLevel: zeroDscr >= 1.5 ? ('HIGH' as const) : zeroDscr >= 1.1 ? ('MODERATE' as const) : ('LOW' as const),
          savingsOrCostVsBase: -totalInterest,
        };
      })(),
    },
  ];

  return {
    loanAmount: P,
    interestRate: rate,
    tenureMonths: n,
    monthlyEMI,
    totalPayable,
    totalInterest,
    dscr,
    affordabilityStatus,
    maxSafeEmi,
    maxSafeLoan,
    schedule,
    // Extended properties
    existingMonthlyDebt: existingDebt,
    estimatedFreeCashFlow: safeSurplus,
    processingFee: fee,
    gracePeriodMonths: grace,
    totalRepaymentWithFees,
    totalMonthlyDebtService,
    debtBurdenRatioPercent,
    freeCashFlowCushion,
    readinessScore,
    readinessLevel,
    readinessFactors: factors,
    scenarios,
    disclaimerText,
    disclaimerTextBn,
  };
}

// ============================================================================
// 7. CASH RUNWAY & LIQUIDITY RISK
// ============================================================================

export function calculateCashRunway(
  currentCash: number,
  monthlyBurn: number,
  netMonthlyCashflow: number
): { runwayMonths: number; runwayRisk: RiskLevel } {
  const safeCash = Math.max(0, sanitizeAmount(currentCash));
  const safeBurn = Math.max(1000, sanitizeAmount(monthlyBurn));

  if (netMonthlyCashflow < 0) {
    const monthlyDeficit = Math.abs(netMonthlyCashflow);
    const months = Number((safeCash / Math.max(1, monthlyDeficit)).toFixed(1));
    const risk: RiskLevel = months < 2.0 ? 'HIGH' : months < 4.0 ? 'MEDIUM' : 'LOW';
    return { runwayMonths: months, runwayRisk: risk };
  }

  // If cashflow is positive, how many months of fixed burn could cash cover if revenue halted
  const months = Number((safeCash / Math.max(1, safeBurn * 0.35)).toFixed(1));
  const risk: RiskLevel = months < 1.5 ? 'MEDIUM' : 'LOW';
  return { runwayMonths: months, runwayRisk: risk };
}

// ============================================================================
// 8. MASTER FINANCIAL HEALTH METRICS ENGINE
// ============================================================================

export function calculateFinancialHealth(
  profile: BusinessProfile,
  transactions: Transaction[] = [],
  customerDues: CustomerDue[] = [],
  supplierPayables: SupplierPayable[] = []
): FinancialHealthMetrics {
  // 1. Balances across Cash, bKash, Nagad, and Bank
  const balances = calculateCashAndBankBalances(profile, transactions);

  // 2. Accounts Receivable & Payable
  const arSummary = calculateAccountsReceivable(customerDues);
  const apSummary = calculateAccountsPayable(supplierPayables);

  // 3. Revenue & COGS Calculations
  const transactionRevenue = calculateTotalRevenue(transactions);
  const monthlyRevenue =
    transactionRevenue > 0
      ? transactionRevenue
      : sanitizeAmount(profile.monthlyRevenueAverage, 350000);

  const effectiveCOGS = calculateCOGS(transactions, monthlyRevenue);
  const { grossProfit, grossMarginPercent } = calculateGrossProfit(monthlyRevenue, effectiveCOGS);

  // 4. Operating Expenses & Net Profit
  const { totalOpEx } = calculateOperatingExpenses(transactions);
  const monthlyBurn =
    totalOpEx > 0 ? totalOpEx : sanitizeAmount(profile.monthlyBurnRate, 300000);

  const netMonthlyCashflow = safeSub(monthlyRevenue, monthlyBurn);
  const netProfit = roundMoney(netMonthlyCashflow);
  const netMarginPercent = safePercentage(netProfit, monthlyRevenue);

  // 5. Cash Runway & Working Capital
  const { runwayMonths, runwayRisk } = calculateCashRunway(
    balances.totalCash,
    monthlyBurn,
    netMonthlyCashflow
  );

  const dso = calculateDSO(arSummary.totalAR, monthlyRevenue, 30);
  const { workingCapitalRatio } = calculateWorkingCapital(
    balances.totalCash,
    arSummary.totalAR,
    apSummary.totalAP
  );

  return {
    currentCash: balances.totalCash,
    cashInHand: balances.cashInHand,
    bkashBalance: balances.bkashBalance,
    nagadBalance: balances.nagadBalance,
    bankBalance: balances.bankBalance,
    monthlyRevenue,
    monthlyBurn,
    netMonthlyCashflow,
    grossProfit,
    grossMarginPercent,
    netProfit,
    netMarginPercent,
    runwayMonths,
    runwayDays: Math.round(runwayMonths * 30),
    runwayRisk,
    totalCustomerDues: arSummary.totalAR,
    overdueCustomerDues: arSummary.overdueAR,
    totalSupplierPayables: apSummary.totalAP,
    dso,
    workingCapitalRatio,
    // Enriched properties
    totalRevenue: monthlyRevenue,
    cogs: effectiveCOGS,
    operatingExpenses: totalOpEx,
    operatingProfit: grossProfit - totalOpEx,
    accountsReceivable: arSummary.totalAR,
    accountsPayable: apSummary.totalAP,
  };
}

// ============================================================================
// 9. LOCALIZED REMINDER GENERATOR (preserved for backward compatibility)
// ============================================================================

export function generateBakirKhataReminder(
  customer: CustomerDue,
  storeName: string,
  storePhone?: string
): {
  polite: string;
  regular: string;
  urgent: string;
  politeEn: string;
  regularEn: string;
  urgentEn: string;
} {
  const remaining = Math.max(0, (customer.amountDue || 0) - (customer.paidAmount || 0));
  const amountStr = `৳${remaining.toLocaleString()}`;
  const phone = storePhone || '01XXXXXXXXX';
  const daysOverdue = Math.max(0, customer.daysOverdue || 0);

  const polite = `আসসালামু আলাইকুম ${customer.customerName} সাহেব, ${storeName} থেকে জানাচ্ছি। আপনার বিগত ক্রয়ের ${amountStr} টাকার একটি বকেয়া বিল রয়েছে। আপনার সুবিধাজনক সময়ে বিকাশ/নগদে পাঠিয়ে দিলে খুব উপকৃত হব। ধন্যবাদ। (বিকাশ/নগদ নম্বর: ${phone})`;

  const regular = `শ্রদ্ধেয় ${customer.customerName} সাহেব, ${storeName} থেকে যোগাযোগ করছি। আপনার ${amountStr} টাকা বকেয়া বিলটি পরিশোধের নির্ধারিত সময় অতিক্রম করেছে। আমাদের নতুন মালামাল ওঠানোর জন্য টাকাটি জরুরি প্রয়োজন। অনুগ্রহ করে চলতি সপ্তাহের মধ্যে পরিশোধ করে সহযোগিতা করুন।`;

  const urgent = `জরুরি তাগাদা: ${customer.customerName} সাহেব, ${storeName}-এ আপনার ${amountStr} টাকা দীর্ঘ ${daysOverdue} দিন যাবৎ বকেয়া রয়েছে। বিনীত অনুরোধ, আজ বা আগামীকালের মধ্যে বকেয়া পরিশোধ করে আপনার অ্যাকাউন্টটি ক্লিয়ার করুন। কোনো সমস্যা থাকলে যোগাযোগ করুন: ${phone}।`;

  const politeEn = `Dear ${customer.customerName}, warm greetings from ${storeName}. This is a courteous reminder that your outstanding invoice balance of ${amountStr} is currently pending. Whenever convenient, kindly arrange payment via bKash, Nagad, or bank. Thank you for your continued partnership! (Contact: ${phone})`;

  const regularEn = `Dear ${customer.customerName}, following up regarding your outstanding balance of ${amountStr} with ${storeName}. The scheduled due date has passed, and we need to settle accounts for incoming inventory. Kindly arrange clearance this week. Thank you for your cooperation.`;

  const urgentEn = `URGENT PAYMENT NOTICE: Dear ${customer.customerName}, your balance of ${amountStr} with ${storeName} is overdue by ${daysOverdue} days. Please clear this outstanding balance today or tomorrow to maintain active credit terms. For any questions, call us directly at ${phone}.`;

  return { polite, regular, urgent, politeEn, regularEn, urgentEn };
}

// ============================================================================
// 10. MULTI-HORIZON CASH-FLOW FORECASTING ENGINE (7, 30, 90 DAYS & SCENARIOS)
// ============================================================================

/**
 * Analyzes historical data coverage and detects whether transaction history
 * is sufficient for accurate multi-month forecasting or requires additional data.
 */
export function analyzeDataCoverage(
  transactions: Transaction[],
  horizonDays: number = 30
): DataCoverageAnalysis {
  const clearedTxs = transactions.filter((t) => t.status === 'cleared' && t.date);
  const dates = clearedTxs.map((t) => t.date).sort();
  const uniqueDays = new Set(dates).size;

  const oldestDate = dates[0];
  const newestDate = dates[dates.length - 1];

  let historicalDaysSpan = 0;
  if (oldestDate && newestDate) {
    const diffMs = new Date(newestDate).getTime() - new Date(oldestDate).getTime();
    historicalDaysSpan = Math.max(1, Math.round(diffMs / (1000 * 60 * 60 * 24)) + 1);
  }

  // Minimum required data:
  // For 7d: at least 5 transactions or 5 distinct days
  // For 30d: at least 10 transactions or 14 days of coverage
  // For 90d: at least 20 transactions or 30 days of coverage
  const requiredMinTxs = horizonDays <= 7 ? 5 : horizonDays <= 30 ? 10 : 20;
  const isHistoricalSufficient = clearedTxs.length >= requiredMinTxs;

  const missingDataNotes: string[] = [];
  const missingDataNotesBn: string[] = [];
  const limitations: string[] = [];
  const limitationsBn: string[] = [];

  if (!isHistoricalSufficient) {
    missingDataNotes.push(
      `Historical transaction sample (${clearedTxs.length} records across ${uniqueDays} active days) is below the minimum benchmark of ${requiredMinTxs} records for a reliable ${horizonDays}-day projection.`
    );
    missingDataNotesBn.push(
      `ঐতিহাসিক লেনদেনের সংখ্যা (${uniqueDays} দিনে মাত্র ${clearedTxs.length}টি এন্ট্রি) নির্ভরযোগ্য ${horizonDays} দিনের পূর্বাভাসের জন্য প্রয়োজনীয় ন্যূনতম ${requiredMinTxs}টির চেয়ে কম।`
    );
  }

  limitations.push(
    'Projections assume recurring operational burn and debt payments remain on schedule; unexpected capital expenditures are not modeled.'
  );
  limitationsBn.push(
    'পূর্বাভাসটি ধরে নেয় যে স্থায়ী খরচ ও ঋণের কিস্তি অপরিবর্তিত থাকবে; অপ্রত্যাশিত বড় মূলধনী ব্যয় এতে অন্তর্ভুক্ত নয়।'
  );

  limitations.push(
    'Customer receivable collection timings rely on stated invoice due dates and historical promptness coefficients.'
  );
  limitationsBn.push(
    'গ্রাহকের বাকির কালেকশন ইনভয়েসের নির্দিষ্ট তারিখ ও ঐতিহাসিক পরিশোধ অভ্যাসের সহগের ওপর নির্ভরশীল।'
  );

  return {
    transactionCount: clearedTxs.length,
    historicalDaysCount: historicalDaysSpan,
    oldestTransactionDate: oldestDate,
    newestTransactionDate: newestDate,
    isHistoricalSufficient,
    missingDataNotes,
    missingDataNotesBn,
    limitations,
    limitationsBn,
  };
}

/**
 * Calculates deterministic daily cash flow projections for 7, 30, and 90 days across
 * base-case, best-case, and downside scenarios.
 *
 * Integrates:
 * - Starting liquid cash balance from actual records
 * - Daily organic sales run-rate adjusted by scenario multiplier
 * - Specific customer receivable collections grouped by invoice due date
 * - Specific supplier payable bills grouped by bill due date
 * - Pro-rated daily recurring operational burn (rent, salaries, utility bills)
 * - Planned monthly loan installments (EMI) on designated deduction date
 */
export function calculateCashflowForecast(
  profile: BusinessProfile,
  transactions: Transaction[],
  customerDues: CustomerDue[],
  supplierPayables: SupplierPayable[],
  options: {
    horizon?: ForecastHorizon;
    scenario?: ForecastScenario;
    startDate?: string;
    customAssumptions?: Partial<ForecastAssumptions>;
  } = {}
): CashflowForecastResult {
  const horizon = options.horizon || '30d';
  const scenario = options.scenario || 'base';
  const daysCount = horizon === '7d' ? 7 : horizon === '90d' ? 90 : 30;

  // Base starting date (deterministic ISO string YYYY-MM-DD)
  const baseStart = options.startDate || new Date().toISOString().slice(0, 10);
  const startTime = new Date(baseStart).getTime();

  // 1. Initial Liquid Cash from reconciled accounts (strictly real records)
  const balances = calculateCashAndBankBalances(profile, transactions);
  const openingCash = balances.totalCash;

  // 2. Derive Baseline Assumptions from historical profile data
  const clearedSalesTxs = transactions.filter(
    (t) => t.type === 'inflow' && t.category === 'বিক্রি (Sales / Revenue)' && t.status === 'cleared'
  );
  const totalSalesRecent = clearedSalesTxs.reduce((sum, t) => sum + t.amount, 0);

  // Derive Baseline Daily Sales: prefer profile.dailySalesAverage or monthlyRevenueAverage / 30
  const baselineDailySales =
    profile.dailySalesAverage && profile.dailySalesAverage > 0
      ? profile.dailySalesAverage
      : profile.monthlyRevenueAverage && profile.monthlyRevenueAverage > 0
      ? roundMoney(profile.monthlyRevenueAverage / 30)
      : clearedSalesTxs.length >= 5
      ? roundMoney(totalSalesRecent / Math.max(1, clearedSalesTxs.length))
      : 12000;

  // Monthly fixed recurring burn (salaries, shop rent, electricity, courier, etc.)
  const baselineMonthlyBurn = profile.monthlyBurnRate || 320000;
  const baselineDailyBurn = roundMoney(baselineMonthlyBurn / 30);

  // Safety buffer target (default 1.5 months fixed burn)
  const defaultSafetyBuffer = Math.round(baselineMonthlyBurn * 1.5);

  const scenarioMultipliers: Record<string, { salesGrowth: number; collectionRate: number; supplierDiscipline: number }> = {
    base: {
      salesGrowth: 0, // baseline normal sales
      collectionRate: 75, // 75% of receivables collected around due date
      supplierDiscipline: 100, // 100% of supplier bills paid as due
    },
    best: {
      salesGrowth: 15, // +15% sales surge
      collectionRate: 95, // 95% aggressive collection
      supplierDiscipline: 100, // paid normally
    },
    downside: {
      salesGrowth: -25, // -25% demand drop
      collectionRate: 40, // only 40% receivables recovered, heavy customer defaults
      supplierDiscipline: 100, // suppliers must still be paid
    },
  };
  scenarioMultipliers.conservative = scenarioMultipliers.downside;

  const activeMultiplier = scenarioMultipliers[scenario] || scenarioMultipliers.base;

  const mergedAssumptions: ForecastAssumptions = {
    dailySalesEstimate: baselineDailySales,
    salesGrowthRatePercent: activeMultiplier.salesGrowth,
    receivableCollectionRatePercent: activeMultiplier.collectionRate,
    supplierPaymentDisciplinePercent: activeMultiplier.supplierDiscipline,
    recurringMonthlyBurn: baselineMonthlyBurn,
    loanMonthlyEMI: 8885, // standard SME term loan installment
    loanInstallmentDayOfMonth: 10, // scheduled 10th of each month
    safetyBufferMinimum: defaultSafetyBuffer,
    ...(options.customAssumptions || {}),
  };

  // Adjusted daily organic sales
  const scenarioDailySales = roundMoney(
    mergedAssumptions.dailySalesEstimate * (1 + mergedAssumptions.salesGrowthRatePercent / 100)
  );

  // Pre-index Customer Dues by target collection date
  const customerDuesMap = new Map<string, number>();
  const totalPendingAR = customerDues.reduce((sum, d) => {
    if (d.status === 'paid') return sum;
    const rem = Math.max(0, d.amountDue - (d.paidAmount || 0));
    return sum + rem;
  }, 0);

  for (const due of customerDues) {
    if (due.status === 'paid') continue;
    const remainingDue = Math.max(0, due.amountDue - (due.paidAmount || 0));
    if (remainingDue <= 0) continue;

    const recoverable = roundMoney(
      remainingDue * (mergedAssumptions.receivableCollectionRatePercent / 100)
    );

    // If due date is already past or missing, schedule recovery within the first 3-5 days
    let targetDate = due.dueDate;
    if (!targetDate || targetDate < baseStart) {
      // Past due: staggered across days 2 to 5
      const offsetDays = Math.min(5, Math.max(1, (due.daysOverdue || 1) % 5 + 1));
      const targetTime = startTime + offsetDays * 86400000;
      targetDate = new Date(targetTime).toISOString().slice(0, 10);
    }

    customerDuesMap.set(targetDate, (customerDuesMap.get(targetDate) || 0) + recoverable);
  }

  // Pre-index Supplier Payables by bill due date
  const supplierPayablesMap = new Map<string, number>();
  for (const bill of supplierPayables) {
    if (bill.status === 'paid') continue;
    const remainingBill = Math.max(0, bill.amount - (bill.paidAmount || 0));
    if (remainingBill <= 0) continue;

    const plannedPayment = roundMoney(
      remainingBill * (mergedAssumptions.supplierPaymentDisciplinePercent / 100)
    );

    let targetDate = bill.dueDate;
    if (!targetDate || targetDate < baseStart) {
      // Overdue supplier bill: must be paid immediately on day 1 or 2
      const targetTime = startTime + 1 * 86400000;
      targetDate = new Date(targetTime).toISOString().slice(0, 10);
    }

    supplierPayablesMap.set(targetDate, (supplierPayablesMap.get(targetDate) || 0) + plannedPayment);
  }

  // 3. Generate Day-by-Day Forecast Sequence
  const dailyPoints: ForecastDayItem[] = [];
  let runningCashMinor = toMinorUnits(openingCash);
  let totalProjectedInflowMinor = 0;
  let totalProjectedOutflowMinor = 0;
  let minBalanceMinor = runningCashMinor;
  let minimumBalanceDate = baseStart;
  const shortfallDates: string[] = [];

  for (let d = 0; d < daysCount; d++) {
    const curTime = startTime + d * 86400000;
    const curDate = new Date(curTime).toISOString().slice(0, 10);
    const dayOfMonth = new Date(curTime).getDate();
    const dayIndex = d + 1;

    // --- INFLOWS ---
    const organicSales = scenarioDailySales;
    const customerCollection = customerDuesMap.get(curDate) || 0;
    const otherInflow = 0;
    const dayInflow = safeAdd(organicSales, customerCollection, otherInflow);

    // --- OUTFLOWS ---
    const supplierBills = supplierPayablesMap.get(curDate) || 0;
    const recurringOpEx = baselineDailyBurn;
    // Loan installment on specified day of month
    const isLoanDay = dayOfMonth === mergedAssumptions.loanInstallmentDayOfMonth;
    const loanInstallment = isLoanDay ? mergedAssumptions.loanMonthlyEMI : 0;
    const otherOutflow = 0;

    const dayOutflow = safeAdd(supplierBills, recurringOpEx, loanInstallment, otherOutflow);
    const dayNetFlow = safeSub(dayInflow, dayOutflow);

    const dayOpeningCash = fromMinorUnits(runningCashMinor);
    runningCashMinor += toMinorUnits(dayNetFlow);
    const dayClosingCash = fromMinorUnits(runningCashMinor);

    totalProjectedInflowMinor += toMinorUnits(dayInflow);
    totalProjectedOutflowMinor += toMinorUnits(dayOutflow);

    if (runningCashMinor < minBalanceMinor) {
      minBalanceMinor = runningCashMinor;
      minimumBalanceDate = curDate;
    }

    const isShortfall = dayClosingCash < 0;
    if (isShortfall) {
      shortfallDates.push(curDate);
    }

    const isBelowSafetyBuffer = dayClosingCash < mergedAssumptions.safetyBufferMinimum;

    dailyPoints.push({
      date: curDate,
      dayIndex,
      dayLabel: `Day ${dayIndex}`,
      isHistorical: false,
      projectedInflow: dayInflow,
      projectedOutflow: dayOutflow,
      inflowBreakdown: {
        organicSales,
        customerCollection,
        otherInflow,
      },
      outflowBreakdown: {
        supplierBills,
        recurringOpEx,
        loanInstallment,
        otherOutflow,
      },
      netFlow: dayNetFlow,
      openingCash: dayOpeningCash,
      closingCash: dayClosingCash,
      isShortfall,
      shortfallAmount: isShortfall ? Math.abs(dayClosingCash) : 0,
      isBelowSafetyBuffer,
    });
  }

  const totalProjectedInflow = fromMinorUnits(totalProjectedInflowMinor);
  const totalProjectedOutflow = fromMinorUnits(totalProjectedOutflowMinor);
  const netProjectedCashflow = safeSub(totalProjectedInflow, totalProjectedOutflow);
  const closingCash = fromMinorUnits(runningCashMinor);
  const minimumProjectedBalance = fromMinorUnits(minBalanceMinor);

  const dataCoverage = analyzeDataCoverage(transactions, daysCount);

  return {
    horizon,
    scenario,
    daysCount,
    openingCash,
    totalProjectedInflow,
    totalProjectedOutflow,
    netProjectedCashflow,
    closingCash,
    minimumProjectedBalance,
    minimumBalanceDate,
    shortfallDates,
    hasCashShortfall: shortfallDates.length > 0,
    assumptions: mergedAssumptions,
    dataCoverage,
    dailyPoints,
  };
}

