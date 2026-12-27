import { describe, it, expect } from 'vitest';
import {
  calculateReportingPeriodRange,
  filterTransactionsByDateRange,
  generateProfitAndLossReport,
  generateCashFlowReport,
  generateExpenseBreakdownReport,
  generateBudgetPerformanceReport,
  generateReceivablesAgingReport,
  generatePayablesAgingReport,
  generateLoanScheduleReport,
  generateTransactionLedgerReport,
  exportReportToCSV,
} from './reports-engine';
import { parseCSVString } from './csv-engine';
import { PRESETS } from './presets';
import { BusinessProfile, FinancialHealthMetrics, Transaction, CustomerDue, SupplierPayable } from './types';
import { calculateFinancialHealth } from './finance-engine';

describe('Reports Engine - SME Financial Reports & Period Selectors', () => {
  const preset = PRESETS.bhai_bhai_store;
  const profile: BusinessProfile = preset.profile;
  const transactions: Transaction[] = preset.transactions;
  const customerDues: CustomerDue[] = preset.customerDues;
  const supplierPayables: SupplierPayable[] = preset.supplierPayables;
  const metrics: FinancialHealthMetrics = calculateFinancialHealth(
    profile,
    transactions,
    customerDues,
    supplierPayables
  );

  const budgetLimits: Record<string, number> = {
    'মালামাল ক্রয় (Inventory/Stock)': 200000,
    'দোকান ভাড়া ও বিদ্যুৎ (Shop Rent & Electricity)': 30000,
    'কর্মচারীর বেতন ও মজুরি (Staff Salary & Wages)': 25000,
    'ডেলিভারি ও পরিবহন খরচ (Delivery & Transport)': 10000,
    'প্যাকেজিং ও আনুষঙ্গিক খরচ (Packaging & Supplies)': 6000,
    'চা-নাস্তা ও সাধারণ খরচ (Tea, Snacks & Entertainment)': 4000,
  };

  it('calculates date ranges for all selectable periods correctly', () => {
    const anchor = new Date('2026-10-15T12:00:00Z');

    const thisMonth = calculateReportingPeriodRange('this_month', anchor);
    expect(thisMonth.startDate).toBe('2026-10-01');
    expect(thisMonth.endDate).toBe('2026-10-31');

    const last30 = calculateReportingPeriodRange('last_30_days', anchor);
    expect(last30.endDate).toBe('2026-10-15');
    expect(new Date(last30.startDate).getTime()).toBeLessThan(new Date(last30.endDate).getTime());

    const lastMonth = calculateReportingPeriodRange('last_month', anchor);
    expect(lastMonth.startDate).toBe('2026-09-01');
    expect(lastMonth.endDate).toBe('2026-09-30');

    const qtd = calculateReportingPeriodRange('quarter_to_date', anchor);
    expect(qtd.startDate).toBe('2026-10-01');

    const ytd = calculateReportingPeriodRange('year_to_date', anchor);
    expect(ytd.startDate).toBe('2026-01-01');

    const custom = calculateReportingPeriodRange('custom', anchor, '2026-10-05', '2026-10-12');
    expect(custom.startDate).toBe('2026-10-05');
    expect(custom.endDate).toBe('2026-10-12');
    expect(custom.isCustom).toBe(true);
  });

  it('filters transactions strictly within selected date range', () => {
    const filtered = filterTransactionsByDateRange(transactions, '2026-10-08', '2026-10-10');
    expect(filtered.length).toBeGreaterThan(0);
    for (const t of filtered) {
      expect(t.date >= '2026-10-08' && t.date <= '2026-10-10').toBe(true);
    }
  });

  it('generates P&L summary and validates totals match underlying transaction records', () => {
    const period = calculateReportingPeriodRange('all_time', new Date('2026-10-15'));
    const pnl = generateProfitAndLossReport(transactions, profile, metrics, period);

    const periodTxs = filterTransactionsByDateRange(transactions, period.startDate, period.endDate);
    const expectedInflows = periodTxs
      .filter((t) => t.type === 'inflow')
      .reduce((sum, t) => sum + t.amount, 0);

    const expectedOutflows = periodTxs
      .filter((t) => t.type === 'outflow')
      .reduce((sum, t) => sum + t.amount, 0);

    expect(pnl.grossRevenue).toBe(expectedInflows);
    expect(pnl.cogs + pnl.operatingExpenses).toBe(expectedOutflows);
    expect(pnl.grossProfit).toBe(pnl.grossRevenue - pnl.cogs);
    expect(pnl.netProfit).toBe(pnl.grossProfit - pnl.operatingExpenses);
    expect(pnl.reportingBasis).toContain('Cash & cleared transactions basis');
    expect(pnl.reportingBasisBn).toBeDefined();
  });

  it('generates Cash-flow report with direct method and accounts validation', () => {
    const period = calculateReportingPeriodRange('all_time', new Date('2026-10-15'));
    const cf = generateCashFlowReport(transactions, profile, metrics, period);

    expect(cf.netOperatingCashFlow).toBe(cf.operatingInflows - cf.operatingOutflows);
    expect(cf.closingCash).toBe(metrics.currentCash);
    expect(cf.liquidAccounts.length).toBe(4);
    expect(cf.reportingBasis).toContain('Direct Cash Flow Method in BDT');
  });

  it('generates Expense Breakdown matching total recorded outflows', () => {
    const period = calculateReportingPeriodRange('all_time', new Date('2026-10-15'));
    const exp = generateExpenseBreakdownReport(transactions, period);

    const expectedOutflows = transactions
      .filter((t) => t.type === 'outflow')
      .reduce((sum, t) => sum + t.amount, 0);

    expect(exp.totalExpenses).toBe(expectedOutflows);

    const sumCategories = exp.categories.reduce((sum, c) => sum + c.amount, 0);
    expect(sumCategories).toBe(expectedOutflows);

    if (exp.categories.length > 0) {
      expect(exp.topSpendingDrivers.length).toBeGreaterThan(0);
    }
  });

  it('generates Budget Performance report and validates variance arithmetic', () => {
    const period = calculateReportingPeriodRange('all_time', new Date('2026-10-15'));
    const bgt = generateBudgetPerformanceReport(transactions, budgetLimits, period);

    expect(bgt.totalSpent).toBeGreaterThan(0);
    expect(bgt.totalBudget).toBeGreaterThan(0);
    expect(bgt.totalVariance).toBe(bgt.totalBudget - bgt.totalSpent);

    for (const cat of bgt.categoryPerformance) {
      expect(cat.variance).toBe(cat.budgetLimit - cat.actualSpent);
      if (cat.budgetLimit > 0) {
        expect(cat.utilizationPercent).toBeCloseTo((cat.actualSpent / cat.budgetLimit) * 100, 1);
      }
    }
  });

  it('generates Receivables Aging report matching total customer dues balance', () => {
    const ar = generateReceivablesAgingReport(customerDues, '2026-10-15');

    const expectedRemaining = customerDues.reduce(
      (sum, d) => sum + Math.max(0, d.amountDue - (d.paidAmount || 0)),
      0
    );
    expect(ar.totalReceivables).toBe(expectedRemaining);

    const bracketSum = ar.agingBrackets.reduce((sum, b) => sum + b.amount, 0);
    expect(bracketSum).toBe(expectedRemaining);

    expect(ar.agingBrackets.length).toBe(5);
    expect(ar.itemizedReceivables.length).toBe(customerDues.length);
    expect(ar.reportingBasis).toContain('Bakir Khata Aging');
  });

  it('generates Payables Aging report matching total supplier payables balance', () => {
    const ap = generatePayablesAgingReport(supplierPayables, '2026-10-15');

    const expectedPayable = supplierPayables.reduce(
      (sum, s) => sum + Math.max(0, s.amount - (s.paidAmount || 0)),
      0
    );
    expect(ap.totalPayables).toBe(expectedPayable);

    const bracketSum = ap.agingBrackets.reduce((sum, b) => sum + b.amount, 0);
    expect(bracketSum).toBe(expectedPayable);

    expect(ap.agingBrackets.length).toBe(4);
    expect(ap.itemizedPayables.length).toBe(supplierPayables.length);
    expect(ap.reportingBasis).toContain('Supplier Credit & Mahajan Aging');
  });

  it('generates Loan Repayment Schedule with reducing balance and handles 0% interest correctly', () => {
    // Standard 11.5% loan
    const loanStd = generateLoanScheduleReport(500000, 11.5, 24, 0, 55000);
    expect(loanStd.principal).toBe(500000);
    expect(loanStd.monthlyEMI).toBeGreaterThan(0);
    expect(loanStd.totalInterest).toBeGreaterThan(0);
    expect(loanStd.totalRepayment).toBe(loanStd.principal + loanStd.totalInterest);
    expect(loanStd.amortizationSchedule.length).toBe(24);
    expect(loanStd.amortizationSchedule[23].endingBalance).toBe(0);

    // Zero interest (Qard Hasan / grant)
    const loanZero = generateLoanScheduleReport(300000, 0, 12, 0, 40000);
    expect(loanZero.isZeroInterest).toBe(true);
    expect(loanZero.totalInterest).toBe(0);
    expect(loanZero.totalRepayment).toBe(300000);
    expect(loanZero.monthlyEMI).toBe(25000); // 300000 / 12
    expect(loanZero.amortizationSchedule[11].endingBalance).toBe(0);
  });

  it('generates Transaction Ledger report with running balance audit trail', () => {
    const period = calculateReportingPeriodRange('all_time', new Date('2026-10-15'));
    const ledger = generateTransactionLedgerReport(transactions, period, 10000);

    expect(ledger.transactionCount).toBe(transactions.length);
    expect(ledger.netMovement).toBe(ledger.totalInflows - ledger.totalOutflows);
    expect(ledger.ledgerRows.length).toBe(transactions.length);

    // Verify running balance arithmetic
    let cur = 10000;
    for (const row of ledger.ledgerRows) {
      if (row.type === 'inflow') cur += row.amount;
      else cur -= row.amount;
      expect(row.runningBalance).toBe(cur);
    }
  });

  it('exports valid formatted CSV for all 8 report types', () => {
    const period = calculateReportingPeriodRange('all_time', new Date('2026-10-15'));
    const pnl = generateProfitAndLossReport(transactions, profile, metrics, period);
    const cf = generateCashFlowReport(transactions, profile, metrics, period);
    const exp = generateExpenseBreakdownReport(transactions, period);
    const bgt = generateBudgetPerformanceReport(transactions, budgetLimits, period);
    const ar = generateReceivablesAgingReport(customerDues, '2026-10-15');
    const ap = generatePayablesAgingReport(supplierPayables, '2026-10-15');
    const loan = generateLoanScheduleReport(500000, 11.5, 24, 0, 55000);
    const led = generateTransactionLedgerReport(transactions, period, 0);

    const reports: [any, any][] = [
      ['pnl', pnl],
      ['cash_flow', cf],
      ['expense_breakdown', exp],
      ['budget_performance', bgt],
      ['receivables_aging', ar],
      ['payables_aging', ap],
      ['loan_schedule', loan],
      ['transaction_ledger', led],
    ];

    for (const [type, data] of reports) {
      const csv = exportReportToCSV(type, data, profile, 'en');
      expect(csv.charCodeAt(0)).toBe(0xfeff); // UTF-8 BOM for Excel Bengali compatibility
      expect(csv).toContain('\r\n');
      expect(csv).not.toContain(' | '); // Never cram multiple fields into one pipe-delimited cell
      expect(csv).toContain(profile.name);
      expect(csv.length).toBeGreaterThan(100);
      expect(csv).toContain('BDT');

      const parsed = parseCSVString(csv);
      expect(parsed.errors).toEqual([]);
      expect(parsed.headers.length).toBeGreaterThanOrEqual(8);
      expect(parsed.rawRows.length).toBeGreaterThanOrEqual(1);
      for (const row of parsed.rawRows) {
        expect(row.length).toBe(parsed.headers.length);
      }
    }
  });
});
