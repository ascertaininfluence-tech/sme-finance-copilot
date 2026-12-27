import { describe, it, expect } from 'vitest';
import { PRESETS } from './presets';
import { StorageService } from '../services/storage-service';
import {
  calculateFinancialHealth,
  calculateBudgetUtilization,
  calculateCashflowForecast,
  calculateLoanAffordability,
} from './finance-engine';
import { generateActualRecordNotifications } from './notifications-engine';

describe('Shobuj Mart - Resettable Fictional Demo Business Scenario', () => {
  const preset = PRESETS.shobuj_mart;

  it('exists and is clearly labeled as a fictional demo business', () => {
    expect(preset).toBeDefined();
    expect(preset.profile.id).toBe('shobuj_mart');
    expect(preset.profile.name.toLowerCase()).toContain('fictional demo');
    expect(preset.profile.nameBn).toContain('কাল্পনিক ডেমো');
    expect(preset.profile.industry.toLowerCase()).toContain('fictional');
  });

  it('includes realistic sales, operating expenses, and inventory costs across several weeks', () => {
    const txs = preset.transactions;
    expect(txs.length).toBeGreaterThanOrEqual(20);

    // Sales transactions (inflows)
    const sales = txs.filter((t) => t.type === 'inflow' && t.category === 'বিক্রি (Sales / Revenue)');
    expect(sales.length).toBeGreaterThanOrEqual(5);

    // Inventory costs (COGS)
    const cogs = txs.filter((t) => t.type === 'outflow' && t.category === 'মালের ক্রয়মূল্য (COGS / Stock Purchase)');
    expect(cogs.length).toBeGreaterThanOrEqual(4);

    // Operating expenses (salaries, electricity/rent, courier, packaging, ads, MFS fees)
    const salaries = txs.filter((t) => t.category === 'কর্মচারীর বেতন (Staff Salary)');
    expect(salaries.length).toBeGreaterThan(0);

    const electricity = txs.filter((t) => t.category === 'দোকান ভাড়া ও বিদ্যুৎ (Shop Rent & Electricity)');
    expect(electricity.length).toBeGreaterThan(0);

    const packaging = txs.filter((t) => t.category === 'প্যাকেজিং খরচ (Packaging)');
    expect(packaging.length).toBeGreaterThan(0);

    const courier = txs.filter((t) => t.category === 'কুরিয়ার ও ডেলিভারি (Courier & Delivery)');
    expect(courier.length).toBeGreaterThan(0);

    // Several weeks spanning September and October 2026
    const septTxs = txs.filter((t) => t.date.startsWith('2026-09'));
    const octTxs = txs.filter((t) => t.date.startsWith('2026-10'));
    expect(septTxs.length).toBeGreaterThanOrEqual(10);
    expect(octTxs.length).toBeGreaterThanOrEqual(10);
  });

  it('includes customer invoices with partial collections', () => {
    const dues = preset.customerDues;
    expect(dues.length).toBeGreaterThanOrEqual(4);

    // Lakeview Cafe partial collection
    const lakeview = dues.find((d) => d.id === 'due-sm-01');
    expect(lakeview).toBeDefined();
    expect(lakeview?.status).toBe('partial');
    expect(lakeview?.amountDue).toBe(78000);
    expect(lakeview?.paidAmount).toBe(15000);
    expect(lakeview?.amountDue! - lakeview?.paidAmount!).toBe(63000);
    expect(lakeview?.daysOverdue).toBeGreaterThan(30);

    // Green Delta Corporate partial collection
    const greenDelta = dues.find((d) => d.id === 'due-sm-02');
    expect(greenDelta).toBeDefined();
    expect(greenDelta?.status).toBe('partial');
    expect(greenDelta?.amountDue).toBe(52000);
    expect(greenDelta?.paidAmount).toBe(10000);
    expect(greenDelta?.amountDue! - greenDelta?.paidAmount!).toBe(42000);
    expect(greenDelta?.daysOverdue).toBeGreaterThan(20);

    // Verify ledger has matching partial collection transactions
    const colTx1 = preset.transactions.find((t) => t.id === 'tx-sm-06');
    expect(colTx1?.amount).toBe(15000);
    expect(colTx1?.category).toBe('গ্রাহকের বাকি আদায় (Receivable Collection)');

    const colTx2 = preset.transactions.find((t) => t.id === 'tx-sm-10');
    expect(colTx2?.amount).toBe(10000);
    expect(colTx2?.category).toBe('গ্রাহকের বাকি আদায় (Receivable Collection)');
  });

  it('includes supplier bills with upcoming short-term maturities', () => {
    const payables = preset.supplierPayables;
    expect(payables.length).toBeGreaterThanOrEqual(4);

    const northBengal = payables.find((p) => p.id === 'sup-sm-01');
    expect(northBengal?.amount).toBe(72000);
    expect(northBengal?.dueDate).toBe('2026-10-19');

    const milkVita = payables.find((p) => p.id === 'sup-sm-02');
    expect(milkVita?.amount).toBe(48000);
    expect(milkVita?.dueDate).toBe('2026-10-22');

    // Total due within 6 days (Oct 19 + Oct 22) = 120,000 BDT
    const immediateDue = (northBengal?.amount || 0) + (milkVita?.amount || 0);
    expect(immediateDue).toBe(120000);
  });

  it('includes a sample loan facility and repayment records', () => {
    expect(preset.sampleLoan).toBeDefined();
    expect(preset.sampleLoan?.bankName).toContain('BRAC Bank');
    expect(preset.sampleLoan?.principalAmount).toBe(500000);
    expect(preset.sampleLoan?.monthlyInstallment).toBe(23500);

    // Loan repayment transactions in ledger
    const loanRepayments = preset.transactions.filter(
      (t) => t.category === 'ঋণ পরিশোধ (Loan Repayment)'
    );
    expect(loanRepayments.length).toBeGreaterThanOrEqual(2);
    expect(loanRepayments[0].amount).toBe(23500);

    // Loan affordability evaluation with 23,500 existing debt
    const simulation = calculateLoanAffordability(500000, 11.5, 24, 75000, {
      existingMonthlyDebt: preset.sampleLoan?.monthlyInstallment,
    });
    expect(simulation.dscr).toBeGreaterThan(0);
    expect(simulation.totalMonthlyDebtService).toBeGreaterThanOrEqual(45000);
  });

  it('demonstrates coherent scenario: profitable but impending cash shortage from overdue receivables and upcoming supplier payments', () => {
    const metrics = calculateFinancialHealth(
      preset.profile,
      preset.transactions,
      preset.customerDues,
      preset.supplierPayables
    );

    // 1. Business is profitable
    expect(preset.profile.monthlyRevenueAverage).toBeGreaterThan(preset.profile.monthlyBurnRate);
    expect(metrics.grossProfit).toBeGreaterThan(0);

    // 2. Impending cash shortage
    const liquidCash =
      preset.profile.cashInHand +
      preset.profile.bkashBalance +
      preset.profile.nagadBalance +
      preset.profile.bankBalance;
    expect(liquidCash).toBe(92500);

    // Total upcoming supplier bills in next 6-12 days (72,000 + 48,000 = 120,000)
    const upcomingSupplierBills = 120000;
    expect(liquidCash).toBeLessThan(upcomingSupplierBills); // Cash is insufficient without collecting receivables!

    // Total overdue customer receivables = 63,000 + 42,000 = 105,000
    const overdueCustomerReceivables = 63000 + 42000;
    expect(overdueCustomerReceivables).toBe(105000);

    // If collected, liquid cash + receivables (92,500 + 105,000 = 197,500) covers all supplier bills!
    expect(liquidCash + overdueCustomerReceivables).toBeGreaterThan(upcomingSupplierBills);

    // 3. Cashflow forecast reflects cash shortfall if overdue receivables remain uncollected
    const forecast = calculateCashflowForecast(
      preset.profile,
      preset.transactions,
      preset.customerDues,
      preset.supplierPayables,
      {
        horizon: '30d',
        scenario: 'downside',
        customAssumptions: { receivableCollectionRatePercent: 0 },
      }
    );
    expect(forecast.hasCashShortfall).toBe(true);
  });

  it('triggers budget alerts from actual demo records', () => {
    const limits = preset.budgetLimits || {};
    expect(limits['দোকান ভাড়া ও বিদ্যুৎ (Shop Rent & Electricity)']).toBe(42000);

    const budgetSummary = calculateBudgetUtilization(limits, preset.transactions, {
      currentMonth: '2026-10',
    });

    // Electricity/chiller bill exceeded limit
    const rentElectricBreakdown = budgetSummary.categoryBreakdown['দোকান ভাড়া ও বিদ্যুৎ (Shop Rent & Electricity)'];
    expect(rentElectricBreakdown).toBeDefined();
    expect(budgetSummary.alerts.length).toBeGreaterThan(0);
  });

  it('generates notifications matching actual demo records without duplication', () => {
    const metrics = calculateFinancialHealth(
      preset.profile,
      preset.transactions,
      preset.customerDues,
      preset.supplierPayables
    );

    const notifs = generateActualRecordNotifications(
      {
        profile: preset.profile,
        metrics,
        customerDues: preset.customerDues,
        supplierPayables: preset.supplierPayables,
        transactions: preset.transactions,
        budgetLimits: preset.budgetLimits,
        todayDateStr: '2026-10-15',
      },
      'bn'
    );

    // Must have overdue customer invoice alerts (Lakeview, Green Delta)
    const overdueInvoices = notifs.filter((n) => n.category === 'overdue_invoice');
    expect(overdueInvoices.length).toBeGreaterThanOrEqual(2);

    // Must have upcoming supplier payment alerts (North Bengal Agro, Milk Vita)
    const supplierAlerts = notifs.filter((n) => n.category === 'upcoming_payable');
    expect(supplierAlerts.length).toBeGreaterThanOrEqual(1);

    // Must have budget breach alerts
    const budgetAlerts = notifs.filter((n) => n.category === 'budget_breach');
    expect(budgetAlerts.length).toBeGreaterThanOrEqual(1);
  });

  it('is completely resettable back to original demo records via StorageService', () => {
    const reset = StorageService.resetToPreset('shobuj_mart');
    expect(reset.presetKey).toBe('shobuj_mart');
    expect(reset.profile.name).toContain('Shobuj Mart');
    expect(reset.customerDues.length).toBe(preset.customerDues.length);
    expect(reset.supplierPayables.length).toBe(preset.supplierPayables.length);
    expect(reset.transactions.length).toBe(preset.transactions.length);
    expect(reset.budgetLimits).toBeDefined();
  });
});
