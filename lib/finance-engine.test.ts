import { describe, it, expect } from 'vitest';
import {
  toMinorUnits,
  fromMinorUnits,
  roundMoney,
  sanitizeAmount,
  safeAdd,
  safeSub,
  safeMul,
  safeDiv,
  safePercentage,
  calculateTotalRevenue,
  calculateCOGS,
  calculateGrossProfit,
  calculateOperatingExpenses,
  calculateOperatingProfit,
  calculateNetProfit,
  calculateCashAndBankBalances,
  calculateAccountsReceivable,
  calculateAccountsPayable,
  calculateDSO,
  calculateWorkingCapital,
  calculateBudgetUtilization,
  identifyUnusuallyHighExpenses,
  generateCostSavingRecommendations,
  calculateLoanEMI,
  calculateAmortizationSchedule,
  calculateLoanAffordability,
  calculateCashRunway,
  calculateFinancialHealth,
  generateBakirKhataReminder,
  calculateCashflowForecast,
  analyzeDataCoverage,
} from './finance-engine';
import { BusinessProfile, Transaction, CustomerDue, SupplierPayable } from './types';

describe('Financial Calculation Engine', () => {
  // --------------------------------------------------------------------------
  // 1. DECIMAL-SAFE MINOR-UNIT ARITHMETIC & PRECISION
  // --------------------------------------------------------------------------
  describe('Decimal-Safe Minor-Unit Arithmetic', () => {
    it('accurately converts to and from minor units without floating point leak', () => {
      expect(toMinorUnits(10.55)).toBe(1055);
      expect(fromMinorUnits(1055)).toBe(10.55);
      expect(roundMoney(0.1 + 0.2)).toBe(0.3); // Classic IEEE-754 float leak avoided
    });

    it('handles safeAdd with multiple decimal numbers cleanly', () => {
      const sum = safeAdd(0.1, 0.2, 0.3, 0.4);
      expect(sum).toBe(1.0);
    });

    it('handles safeSub accurately', () => {
      expect(safeSub(100.5, 30.25)).toBe(70.25);
      expect(safeSub(0.3, 0.1)).toBe(0.2);
    });

    it('handles safeMul and safeDiv with proper minor-unit rounding', () => {
      expect(safeMul(10.5, 3)).toBe(31.5);
      expect(safeMul(100, 0.155)).toBe(15.5);
      expect(safeDiv(100, 3)).toBe(33.33);
      expect(safeDiv(50, 0)).toBe(0); // Safe division by zero
    });

    it('computes safePercentage with custom decimal precision', () => {
      expect(safePercentage(25, 100)).toBe(25);
      expect(safePercentage(1, 3, 2)).toBe(33.33);
      expect(safePercentage(50, 0)).toBe(0); // Zero total denominator
    });

    it('sanitizes invalid inputs (null, undefined, NaN, formatted string)', () => {
      expect(sanitizeAmount(null)).toBe(0);
      expect(sanitizeAmount(undefined)).toBe(0);
      expect(sanitizeAmount(NaN)).toBe(0);
      expect(sanitizeAmount('50,000.75')).toBe(50000.75);
      expect(sanitizeAmount('invalid_text')).toBe(0);
      expect(sanitizeAmount(-50)).toBe(-50);
    });
  });

  // --------------------------------------------------------------------------
  // 2. REVENUE, COGS, GROSS PROFIT & OPERATING EXPENSES
  // --------------------------------------------------------------------------
  describe('Accounting Profit: Revenue, COGS, Gross & Net Profit', () => {
    const mockTransactions: Transaction[] = [
      {
        id: 't1',
        date: '2026-10-01',
        description: 'Sales of cotton fabrics',
        category: 'বিক্রি (Sales / Revenue)',
        type: 'inflow',
        amount: 25000,
        paymentMethod: 'cash',
        status: 'cleared',
      },
      {
        id: 't2',
        date: '2026-10-02',
        description: 'Wholesale yarn purchase',
        category: 'মালের ক্রয়মূল্য (COGS / Stock Purchase)',
        type: 'outflow',
        amount: 15000,
        paymentMethod: 'bank',
        status: 'cleared',
      },
      {
        id: 't3',
        date: '2026-10-03',
        description: 'Staff salary',
        category: 'কর্মচারীর বেতন (Staff Salary)',
        type: 'outflow',
        amount: 4000,
        paymentMethod: 'bkash_personal',
        status: 'cleared',
      },
      {
        id: 't4',
        date: '2026-10-04',
        description: 'Shop rent',
        category: 'দোকান ভাড়া ও বিদ্যুৎ (Shop Rent & Electricity)',
        type: 'outflow',
        amount: 3000,
        paymentMethod: 'cash',
        status: 'cleared',
      },
    ];

    it('calculates total revenue strictly from sales transactions', () => {
      const rev = calculateTotalRevenue(mockTransactions);
      expect(rev).toBe(25000);
    });

    it('calculates COGS accurately from inventory outflow transactions', () => {
      const cogs = calculateCOGS(mockTransactions);
      expect(cogs).toBe(15000);
    });

    it('calculates Gross Profit and Gross Margin correctly', () => {
      const { grossProfit, grossMarginPercent } = calculateGrossProfit(25000, 15000);
      expect(grossProfit).toBe(10000);
      expect(grossMarginPercent).toBe(40.0);
    });

    it('calculates Operating Expenses (OpEx) excluding COGS', () => {
      const { totalOpEx, breakdown } = calculateOperatingExpenses(mockTransactions);
      expect(totalOpEx).toBe(7000); // 4000 salary + 3000 rent
      expect(breakdown['কর্মচারীর বেতন (Staff Salary)']).toBe(4000);
      expect(breakdown['দোকান ভাড়া ও বিদ্যুৎ (Shop Rent & Electricity)']).toBe(3000);
    });

    it('calculates Operating Profit and Net Profit', () => {
      const { operatingProfit } = calculateOperatingProfit(10000, 7000);
      expect(operatingProfit).toBe(3000);

      const { netProfit, netMarginPercent } = calculateNetProfit(operatingProfit, 500, 0, 25000);
      expect(netProfit).toBe(2500); // 3000 - 500 financing expense
      expect(netMarginPercent).toBe(10.0);
    });

    it('handles edge cases of 0 revenue without crashing or NaN', () => {
      const { grossProfit, grossMarginPercent } = calculateGrossProfit(0, 500);
      expect(grossProfit).toBe(0);
      expect(grossMarginPercent).toBe(0);

      const { netProfit, netMarginPercent } = calculateNetProfit(0, 0, 0, 0);
      expect(netProfit).toBe(0);
      expect(netMarginPercent).toBe(0);
    });
  });

  // --------------------------------------------------------------------------
  // 3. CASH FLOW VS ACCOUNTING PROFIT SEPARATION
  // --------------------------------------------------------------------------
  describe('Cash Flow vs Accounting Profit Separation', () => {
    const baseProfile: BusinessProfile = {
      id: 'p1',
      name: 'Test Store',
      nameBn: 'টেস্ট স্টোর',
      industry: 'Retail',
      industryBn: 'খুচরা ব্যবসা',
      location: 'Dhaka',
      currency: 'BDT',
      currencySymbol: '৳',
      currentCashBalance: 50000,
      cashInHand: 20000,
      bkashBalance: 10000,
      nagadBalance: 5000,
      bankBalance: 15000,
      monthlyRevenueAverage: 200000,
      monthlyBurnRate: 150000,
      targetReserveMonths: 3,
      dailySalesAverage: 6500,
    };

    it('Rule 1: Credit sales must NOT increase cash until collected', () => {
      const dues: CustomerDue[] = [
        {
          id: 'cd1',
          customerName: 'Rahim Mia',
          phone: '01700000000',
          amountDue: 12000,
          paidAmount: 0,
          dateGiven: '2026-10-01',
          dueDate: '2026-10-15',
          daysOverdue: 0,
          status: 'unpaid',
          itemsDescription: 'Textiles on credit',
          reminderSentCount: 0,
          riskRating: 'LOW',
        },
      ];

      // No cash transactions yet for this credit sale
      const balances = calculateCashAndBankBalances(baseProfile, []);
      // Total cash remains initial 50,000, NOT 62,000!
      expect(balances.totalCash).toBe(50000);

      // Accounts receivable reflects the credit sale
      const ar = calculateAccountsReceivable(dues);
      expect(ar.totalAR).toBe(12000);
    });

    it('Rule 2: Loan principal disbursement increases cash but MUST NOT count as revenue', () => {
      const loanTx: Transaction[] = [
        {
          id: 'tx-loan-disbursed',
          date: '2026-10-05',
          description: 'SME Bank loan received',
          category: 'ঋণ গ্রহণ (Loan Disbursement)',
          type: 'inflow',
          amount: 100000,
          paymentMethod: 'bank',
          status: 'cleared',
        },
      ];

      // Liquid cash increases by 100,000 in bank
      const balances = calculateCashAndBankBalances(baseProfile, loanTx);
      expect(balances.bankBalance).toBe(115000);
      expect(balances.totalCash).toBe(150000);

      // Revenue must be 0, NOT 100,000!
      const revenue = calculateTotalRevenue(loanTx);
      expect(revenue).toBe(0);
    });

    it('Rule 3: Loan principal repayment decreases cash but MUST NOT count as an operating expense', () => {
      const loanRepaymentTx: Transaction[] = [
        {
          id: 'tx-loan-repaid',
          date: '2026-10-06',
          description: 'Bank loan principal installment',
          category: 'ঋণ পরিশোধ (Loan Repayment)',
          type: 'outflow',
          amount: 10000,
          paymentMethod: 'bank',
          status: 'cleared',
        },
      ];

      // Bank balance decreases
      const balances = calculateCashAndBankBalances(baseProfile, loanRepaymentTx);
      expect(balances.totalCash).toBe(40000);

      // Operating expenses must be 0!
      const { totalOpEx } = calculateOperatingExpenses(loanRepaymentTx);
      expect(totalOpEx).toBe(0);
    });

    it('Rule 4: Internal account transfers must NOT change total business cash', () => {
      // Transfer 5,000 from Bank to Cash Drawer
      const transferOutTx: Transaction = {
        id: 'tx-tf-1',
        date: '2026-10-07',
        description: 'ATM Cash withdrawal for drawer',
        category: 'অ্যাকাউন্ট ট্রান্সফার (Account Transfer)',
        type: 'outflow',
        amount: 5000,
        paymentMethod: 'bank',
        status: 'cleared',
      };
      const transferInTx: Transaction = {
        id: 'tx-tf-2',
        date: '2026-10-07',
        description: 'Cash received from ATM withdrawal',
        category: 'অ্যাকাউন্ট ট্রান্সফার (Account Transfer)',
        type: 'inflow',
        amount: 5000,
        paymentMethod: 'cash',
        status: 'cleared',
      };

      const balances = calculateCashAndBankBalances(baseProfile, [transferOutTx, transferInTx]);

      // Total business cash is unchanged at 50,000
      expect(balances.totalCash).toBe(50000);
      // Bank decreased by 5,000 (15,000 -> 10,000)
      expect(balances.bankBalance).toBe(10000);
      // Cash in hand increased by 5,000 (20,000 -> 25,000)
      expect(balances.cashInHand).toBe(25000);

      // Transfers do not affect revenue or operating expenses
      expect(calculateTotalRevenue([transferInTx])).toBe(0);
      expect(calculateOperatingExpenses([transferOutTx]).totalOpEx).toBe(0);
    });

    it('Rule 5: Owner contributions and withdrawals do NOT affect operational P&L', () => {
      const ownerTx: Transaction[] = [
        {
          id: 'tx-owner-in',
          date: '2026-10-08',
          description: 'Owner injected fresh equity',
          category: 'মালিকের মূলধন বিনিয়োগ (Owner Contribution)',
          type: 'inflow',
          amount: 50000,
          paymentMethod: 'bank',
          status: 'cleared',
        },
        {
          id: 'tx-owner-out',
          date: '2026-10-09',
          description: 'Owner personal withdrawal',
          category: 'মালিকের নগদ উত্তোলন (Owner Withdrawal)',
          type: 'outflow',
          amount: 10000,
          paymentMethod: 'cash',
          status: 'cleared',
        },
      ];

      expect(calculateTotalRevenue(ownerTx)).toBe(0);
      expect(calculateOperatingExpenses(ownerTx).totalOpEx).toBe(0);
    });
  });

  // --------------------------------------------------------------------------
  // 4. ACCOUNTS RECEIVABLE & PAYABLE
  // --------------------------------------------------------------------------
  describe('Accounts Receivable and Accounts Payable', () => {
    const customerDues: CustomerDue[] = [
      {
        id: 'cd1',
        customerName: 'Current Customer',
        phone: '01711111111',
        amountDue: 10000,
        paidAmount: 2000,
        dateGiven: '2026-10-01',
        dueDate: '2026-10-20',
        daysOverdue: 0,
        status: 'partial',
        itemsDescription: 'Rice bags',
        reminderSentCount: 0,
        riskRating: 'LOW',
      },
      {
        id: 'cd2',
        customerName: 'Overdue Customer 1',
        phone: '01722222222',
        amountDue: 5000,
        paidAmount: 0,
        dateGiven: '2026-09-01',
        dueDate: '2026-09-15',
        daysOverdue: 25,
        status: 'unpaid',
        itemsDescription: 'Oil cans',
        reminderSentCount: 1,
        riskRating: 'MEDIUM',
      },
      {
        id: 'cd3',
        customerName: 'Old Customer',
        phone: '01733333333',
        amountDue: 8000,
        paidAmount: 0,
        dateGiven: '2026-07-01',
        dueDate: '2026-07-15',
        daysOverdue: 80,
        status: 'unpaid',
        itemsDescription: 'Flour sacks',
        reminderSentCount: 3,
        riskRating: 'HIGH',
      },
      {
        id: 'cd4',
        customerName: 'Paid Customer',
        phone: '01744444444',
        amountDue: 15000,
        paidAmount: 15000,
        dateGiven: '2026-08-01',
        dueDate: '2026-08-15',
        daysOverdue: 0,
        status: 'paid',
        itemsDescription: 'Paid order',
        reminderSentCount: 0,
        riskRating: 'LOW',
      },
    ];

    const supplierPayables: SupplierPayable[] = [
      {
        id: 'sp1',
        supplierName: 'Wholesale Depot',
        dueDate: '2026-10-25',
        amount: 30000,
        category: 'মহাজন/সাপ্লায়ারের দেনা (Supplier Repayment)',
        status: 'unpaid',
        terms: 'Net 15',
      },
      {
        id: 'sp2',
        supplierName: 'Packaging Supplier',
        dueDate: '2026-10-01', // Overdue relative to 2026-10-12
        amount: 10000,
        category: 'মহাজন/সাপ্লায়ারের দেনা (Supplier Repayment)',
        status: 'unpaid',
        terms: 'Net 7',
      },
    ];

    it('calculates total and overdue AR with aging breakdown', () => {
      const ar = calculateAccountsReceivable(customerDues);
      // cd1 remaining: 8000 (current)
      // cd2 remaining: 5000 (1-30 days overdue)
      // cd3 remaining: 8000 (60+ days overdue)
      // cd4 remaining: 0 (paid)
      expect(ar.totalAR).toBe(21000);
      expect(ar.overdueAR).toBe(13000); // 5000 + 8000
      expect(ar.totalCount).toBe(3);
      expect(ar.overdueCount).toBe(2);
      expect(ar.aging.current).toBe(8000);
      expect(ar.aging.days1to30).toBe(5000);
      expect(ar.aging.days60Plus).toBe(8000);
    });

    it('calculates total and overdue AP accurately', () => {
      const ap = calculateAccountsPayable(supplierPayables, '2026-10-12');
      expect(ap.totalAP).toBe(40000);
      expect(ap.overdueAP).toBe(10000);
      expect(ap.totalCount).toBe(2);
      expect(ap.overdueCount).toBe(1);
    });

    it('calculates Days Sales Outstanding (DSO)', () => {
      // 21000 AR / (300000 monthly sales / 30 = 10000 daily sales) = 2.1 -> 2 days
      const dso = calculateDSO(21000, 300000, 30);
      expect(dso).toBe(2);
    });

    it('calculates Working Capital & Current Ratio', () => {
      const wc = calculateWorkingCapital(50000, 21000, 40000);
      expect(wc.currentAssets).toBe(71000); // 50k cash + 21k AR
      expect(wc.currentLiabilities).toBe(40000);
      expect(wc.netWorkingCapital).toBe(31000);
      expect(wc.workingCapitalRatio).toBe(1.78);
    });
  });

  // --------------------------------------------------------------------------
  // 5. BUDGET UTILIZATION
  // --------------------------------------------------------------------------
  describe('Budget Utilization Engine', () => {
    const limits = {
      'কর্মচারীর বেতন (Staff Salary)': 50000,
      'দোকান ভাড়া ও বিদ্যুৎ (Shop Rent & Electricity)': 30000,
      'প্যাকেজিং খরচ (Packaging)': 10000,
    };

    const transactions: Transaction[] = [
      {
        id: 't-b1',
        date: '2026-10-02',
        description: 'Staff advances',
        category: 'কর্মচারীর বেতন (Staff Salary)',
        type: 'outflow',
        amount: 25000,
        paymentMethod: 'bank',
        status: 'cleared',
      },
      {
        id: 't-b2',
        date: '2026-10-05',
        description: 'Electricity bill',
        category: 'দোকান ভাড়া ও বিদ্যুৎ (Shop Rent & Electricity)',
        type: 'outflow',
        amount: 26000, // 86.7% utilization (warning)
        paymentMethod: 'bkash_personal',
        status: 'cleared',
      },
      {
        id: 't-b3',
        date: '2026-10-06',
        description: 'Boxes order',
        category: 'প্যাকেজিং খরচ (Packaging)',
        type: 'outflow',
        amount: 12000, // 120% utilization (over_budget)
        paymentMethod: 'cash',
        status: 'cleared',
      },
    ];

    it('computes budget utilization, remaining limits and alert statuses', () => {
      const summary = calculateBudgetUtilization(limits, transactions);
      expect(summary.totalBudget).toBe(90000);
      expect(summary.totalSpent).toBe(63000);
      expect(summary.remainingBudget).toBe(27000);
      expect(summary.overallUtilizationPercent).toBe(70.0);

      const salary = summary.categoryBreakdown['কর্মচারীর বেতন (Staff Salary)'];
      expect(salary.spent).toBe(25000);
      expect(salary.remaining).toBe(25000);
      expect(salary.utilizationPercent).toBe(50.0);
      expect(salary.status).toBe('under_budget');

      const rent = summary.categoryBreakdown['দোকান ভাড়া ও বিদ্যুৎ (Shop Rent & Electricity)'];
      expect(rent.utilizationPercent).toBe(86.7);
      expect(rent.status).toBe('warning');

      const pkg = summary.categoryBreakdown['প্যাকেজিং খরচ (Packaging)'];
      expect(pkg.utilizationPercent).toBe(120.0);
      expect(pkg.status).toBe('over_budget');
    });

    it('triggers in-app alerts at 70%, 90%, and 100% thresholds precisely', () => {
      const testLimits = {
        'Category 70': 10000,
        'Category 90': 10000,
        'Category 100': 10000,
        'Category OK': 10000,
      };

      const testTxs: Transaction[] = [
        {
          id: 'tx-70',
          date: '2026-10-01',
          description: 'Expense 72%',
          category: 'Category 70',
          type: 'outflow',
          amount: 7200,
          paymentMethod: 'cash',
          status: 'cleared',
        },
        {
          id: 'tx-90',
          date: '2026-10-02',
          description: 'Expense 95%',
          category: 'Category 90',
          type: 'outflow',
          amount: 9500,
          paymentMethod: 'cash',
          status: 'cleared',
        },
        {
          id: 'tx-100',
          date: '2026-10-03',
          description: 'Expense 110%',
          category: 'Category 100',
          type: 'outflow',
          amount: 11000,
          paymentMethod: 'cash',
          status: 'cleared',
        },
        {
          id: 'tx-ok',
          date: '2026-10-04',
          description: 'Expense 40%',
          category: 'Category OK',
          type: 'outflow',
          amount: 4000,
          paymentMethod: 'cash',
          status: 'cleared',
        },
      ];

      const res = calculateBudgetUtilization(testLimits, testTxs);
      expect(res.alerts).toBeDefined();
      expect(res.alerts!.length).toBe(3);

      const alert100 = res.alerts!.find((a) => a.category === 'Category 100');
      expect(alert100).toBeDefined();
      expect(alert100!.level).toBe('breached');
      expect(alert100!.threshold).toBe(100);
      expect(alert100!.utilizationPercent).toBe(110);

      const alert90 = res.alerts!.find((a) => a.category === 'Category 90');
      expect(alert90).toBeDefined();
      expect(alert90!.level).toBe('warning');
      expect(alert90!.threshold).toBe(90);
      expect(alert90!.utilizationPercent).toBe(95);

      const alert70 = res.alerts!.find((a) => a.category === 'Category 70');
      expect(alert70).toBeDefined();
      expect(alert70!.level).toBe('caution');
      expect(alert70!.threshold).toBe(70);
      expect(alert70!.utilizationPercent).toBe(72);
    });

    it('calculates Month-over-Month (MoM) spending changes correctly', () => {
      const momLimits = {
        'মালের ক্রয়মূল্য (COGS / Stock Purchase)': 200000,
      };

      const multiMonthTxs: Transaction[] = [
        {
          id: 'tx-curr',
          date: '2026-10-05',
          description: 'Oct inventory',
          category: 'মালের ক্রয়মূল্য (COGS / Stock Purchase)',
          type: 'outflow',
          amount: 120000,
          paymentMethod: 'bank',
          status: 'cleared',
        },
        {
          id: 'tx-prev',
          date: '2026-09-20',
          description: 'Sep inventory',
          category: 'মালের ক্রয়মূল্য (COGS / Stock Purchase)',
          type: 'outflow',
          amount: 100000,
          paymentMethod: 'bank',
          status: 'cleared',
        },
      ];

      const res = calculateBudgetUtilization(momLimits, multiMonthTxs, {
        currentMonth: '2026-10',
        previousMonth: '2026-09',
      });

      const cogs = res.categoryBreakdown['মালের ক্রয়মূল্য (COGS / Stock Purchase)'];
      expect(cogs.spent).toBe(120000);
      expect(cogs.prevMonthSpent).toBe(100000);
      expect(cogs.momChangeAmount).toBe(20000);
      expect(cogs.momChangePercent).toBe(20.0);
    });

    it('identifies unusually high expenses strictly supported by transaction data', () => {
      const txs: Transaction[] = [
        {
          id: 't-norm-1',
          date: '2026-10-01',
          description: 'Regular packing bags',
          category: 'প্যাকেজিং খরচ (Packaging)',
          type: 'outflow',
          amount: 800,
          paymentMethod: 'cash',
          status: 'cleared',
        },
        {
          id: 't-norm-2',
          date: '2026-10-02',
          description: 'Regular packing tape',
          category: 'প্যাকেজিং খরচ (Packaging)',
          type: 'outflow',
          amount: 1200,
          paymentMethod: 'cash',
          status: 'cleared',
        },
        {
          id: 't-spike',
          date: '2026-10-05',
          description: 'Massive unbudgeted carton run',
          category: 'প্যাকেজিং খরচ (Packaging)',
          type: 'outflow',
          amount: 9500,
          paymentMethod: 'cash',
          status: 'cleared',
        },
      ];

      const anomalies = identifyUnusuallyHighExpenses(txs, {
        'প্যাকেজিং খরচ (Packaging)': 10000,
      });

      expect(anomalies.length).toBe(1);
      expect(anomalies[0].transactionId).toBe('t-spike');
      expect(anomalies[0].amount).toBe(9500);
      expect(anomalies[0].ratio).toBeGreaterThan(1.8);
    });

    it('generates practical cost-saving suggestions based on category burn patterns', () => {
      const limits = {
        'বিকাশ/নগদ ক্যাশআউট চার্জ (MFS Fees)': 5000,
        'কুরিয়ার ও ডেলিভারি (Courier & Delivery)': 15000,
      };

      const txs: Transaction[] = [
        {
          id: 'mfs-1',
          date: '2026-10-05',
          description: 'MFS agent fees',
          category: 'বিকাশ/নগদ ক্যাশআউট চার্জ (MFS Fees)',
          type: 'outflow',
          amount: 4200,
          paymentMethod: 'bkash_personal',
          status: 'cleared',
        },
      ];

      const summary = calculateBudgetUtilization(limits, txs);
      const recs = generateCostSavingRecommendations(summary, txs);

      expect(recs.length).toBeGreaterThanOrEqual(1);
      const mfsRec = recs.find((r) => r.id === 'rec-mfs-fees');
      expect(mfsRec).toBeDefined();
      expect(mfsRec!.potentialMonthlySavings).toBeGreaterThan(0);
      expect(mfsRec!.actionableStep).toBeDefined();
      expect(mfsRec!.status).toBe('active');
    });
  });

  // --------------------------------------------------------------------------
  // 6. LOAN INTEREST, EMI & AMORTIZATION
  // --------------------------------------------------------------------------
  describe('Loan Calculations & Amortization Schedule', () => {
    it('calculates standard loan EMI and total interest', () => {
      // 100,000 BDT loan at 12% annual interest for 12 months
      const { monthlyEMI, totalPayable, totalInterest } = calculateLoanEMI(100000, 12, 12);
      expect(monthlyEMI).toBe(8885);
      expect(totalPayable).toBe(106620);
      expect(totalInterest).toBe(6620);
    });

    it('handles 0% interest rate edge case correctly', () => {
      const { monthlyEMI, totalPayable, totalInterest } = calculateLoanEMI(120000, 0, 12);
      expect(monthlyEMI).toBe(10000);
      expect(totalPayable).toBe(120000);
      expect(totalInterest).toBe(0);
    });

    it('guarantees ending balance is exactly 0.00 in amortization schedule', () => {
      const schedule = calculateAmortizationSchedule(100000, 11.5, 24);
      expect(schedule.length).toBe(24);
      expect(schedule[0].beginningBalance).toBe(100000);
      // Final month ending balance must be exactly 0
      expect(schedule[schedule.length - 1].endingBalance).toBe(0);
    });

    it('calculates loan affordability and Debt Service Coverage Ratio (DSCR)', () => {
      const simSafe = calculateLoanAffordability(300000, 11.5, 24, 60000);
      expect(simSafe.dscr).toBeGreaterThan(1.5);
      expect(simSafe.affordabilityStatus).toBe('SAFE');
      expect(simSafe.maxSafeEmi).toBe(36000); // 60% of 60,000

      const simRisky = calculateLoanAffordability(2000000, 15, 12, 20000);
      expect(simRisky.dscr).toBeLessThan(1.0);
      expect(simRisky.affordabilityStatus).toBe('RISKY');
    });

    it('handles negative or invalid loan inputs gracefully', () => {
      const sim = calculateLoanAffordability(-5000, -2, 0, -100);
      expect(sim.loanAmount).toBe(1000); // Clamped minimum
      expect(sim.tenureMonths).toBe(3); // Clamped minimum
      expect(sim.monthlyEMI).toBeGreaterThan(0);
    });

    it('supports zero-interest loans (0% rate) with exact principal division and 0 total interest', () => {
      const zeroLoan = calculateLoanEMI(600000, 0, 12);
      expect(zeroLoan.monthlyEMI).toBe(50000);
      expect(zeroLoan.totalInterest).toBe(0);
      expect(zeroLoan.totalPayable).toBe(600000);

      const zeroSchedule = calculateAmortizationSchedule(600000, 0, 12);
      expect(zeroSchedule.length).toBe(12);
      expect(zeroSchedule[0].principalPayment).toBe(50000);
      expect(zeroSchedule[0].interestPayment).toBe(0);
      expect(zeroSchedule[11].endingBalance).toBe(0);
    });

    it('supports grace periods with interest-only moratorium and reducing-balance amortization', () => {
      // 120,000 BDT loan at 12% annual interest for 12 months with 2 months grace period
      // Monthly interest = 120000 * 0.01 = 1200 BDT during grace months
      // Remaining 10 months amortize 120,000 BDT
      const graceEMI = calculateLoanEMI(120000, 12, 12, 2);
      expect(graceEMI.gracePeriodEMI).toBe(1200);
      expect(graceEMI.postGraceTenure).toBe(10);
      expect(graceEMI.monthlyEMI).toBe(12670);

      const schedule = calculateAmortizationSchedule(120000, 12, 12, 2);
      expect(schedule.length).toBe(12);
      // Month 1 and 2 are grace period
      expect(schedule[0].isGracePeriod).toBe(true);
      expect(schedule[0].principalPayment).toBe(0);
      expect(schedule[0].interestPayment).toBe(1200);
      expect(schedule[0].endingBalance).toBe(120000);

      expect(schedule[1].isGracePeriod).toBe(true);
      expect(schedule[1].principalPayment).toBe(0);

      // Month 3 begins active amortization
      expect(schedule[2].isGracePeriod).toBe(false);
      expect(schedule[2].principalPayment).toBeGreaterThan(0);

      // Final month ending balance must be exactly 0
      expect(schedule[11].endingBalance).toBe(0);
    });

    it('incorporates existing monthly debt payments and optional fees into repayment burden', () => {
      // 500,000 BDT loan, 11.5%, 24 months
      // Free cash flow = 80,000 BDT
      // Existing debt = 20,000 BDT
      // Processing fee = 5,000 BDT
      const sim = calculateLoanAffordability(500000, 11.5, 24, 80000, {
        existingMonthlyDebt: 20000,
        processingFee: 5000,
      });

      expect(sim.existingMonthlyDebt).toBe(20000);
      expect(sim.processingFee).toBe(5000);
      expect(sim.totalMonthlyDebtService).toBe(sim.monthlyEMI + 20000);
      expect(sim.totalRepaymentWithFees).toBe(sim.totalPayable + 5000);

      // Debt Burden Ratio (DBR %)
      const expectedDBR = Number(((sim.totalMonthlyDebtService! / 80000) * 100).toFixed(1));
      expect(sim.debtBurdenRatioPercent).toBe(expectedDBR);

      // DSCR = 80,000 / (monthlyEMI + 20,000)
      const expectedDSCR = Number((80000 / sim.totalMonthlyDebtService!).toFixed(2));
      expect(sim.dscr).toBe(expectedDSCR);
    });

    it('provides a transparent loan readiness indicator and non-bank CIB disclaimer', () => {
      const sim = calculateLoanAffordability(300000, 9.0, 24, 75000, {
        existingMonthlyDebt: 5000,
      });

      expect(sim.readinessLevel).toBe('HIGH');
      expect(sim.readinessScore).toBeGreaterThanOrEqual(75);
      expect(sim.readinessFactors).toBeDefined();
      expect(sim.readinessFactors!.length).toBeGreaterThanOrEqual(3);

      // Verification of regulatory disclaimer
      expect(sim.disclaimerText).toContain('NOT constitute an official credit score');
      expect(sim.disclaimerText).toContain('nor a guarantee of loan approval');
      expect(sim.disclaimerTextBn).toContain('সিআইবি (CIB) রিপোর্ট বা কোনো অফিসিয়াল ব্যাংক ক্রেডিট স্কোর নয়');

      // Verification of adjustable scenarios
      expect(sim.scenarios).toBeDefined();
      expect(sim.scenarios!.length).toBe(5);
      const zeroScenario = sim.scenarios!.find((s) => s.id === 'zero_interest');
      expect(zeroScenario).toBeDefined();
      expect(zeroScenario!.annualInterestRate).toBe(0);
      expect(zeroScenario!.totalInterest).toBe(0);
    });
  });

  // --------------------------------------------------------------------------
  // 7. CASH RUNWAY & LIQUIDITY METRICS
  // --------------------------------------------------------------------------
  describe('Cash Runway & Master Financial Health Metrics', () => {
    it('calculates HIGH risk when runway is under 2 months in deficit', () => {
      const { runwayMonths, runwayRisk } = calculateCashRunway(50000, 100000, -30000);
      expect(runwayMonths).toBe(1.7);
      expect(runwayRisk).toBe('HIGH');
    });

    it('calculates LOW risk when business has sufficient cash buffer', () => {
      const { runwayMonths, runwayRisk } = calculateCashRunway(200000, 50000, 20000);
      expect(runwayRisk).toBe('LOW');
    });

    it('runs calculateFinancialHealth integrating all modules with deterministic precision', () => {
      const profile: BusinessProfile = {
        id: 'test-1',
        name: 'Bhai Bhai Store',
        nameBn: 'ভাই ভাই স্টোর',
        industry: 'Retail',
        industryBn: 'মুদি দোকান',
        location: 'Dhaka',
        currency: 'BDT',
        currencySymbol: '৳',
        currentCashBalance: 95000,
        cashInHand: 40000,
        bkashBalance: 25000,
        nagadBalance: 10000,
        bankBalance: 20000,
        monthlyRevenueAverage: 350000,
        monthlyBurnRate: 300000,
        targetReserveMonths: 3,
        dailySalesAverage: 12000,
      };

      const metrics = calculateFinancialHealth(profile, [], [], []);
      expect(metrics.currentCash).toBe(95000);
      expect(metrics.cashInHand).toBe(40000);
      expect(metrics.monthlyRevenue).toBe(350000);
      expect(metrics.grossProfit).toBeGreaterThan(0);
      expect(metrics.grossMarginPercent).toBeGreaterThan(0);
      expect(metrics.netProfit).toBe(50000);
      expect(metrics.totalCustomerDues).toBe(0);
      expect(metrics.totalSupplierPayables).toBe(0);
    });

    it('calculates supplier payables aging breakdown and handles partial payments', () => {
      const sps: SupplierPayable[] = [
        {
          id: 'sp-curr',
          supplierName: 'Fresh Miller',
          dueDate: '2026-10-25', // Future / current
          amount: 25000,
          paidAmount: 5000, // Remaining 20000
          category: 'মালের ক্রয়মূল্য (COGS / Stock Purchase)',
          status: 'partial',
          terms: 'Net 15',
        },
        {
          id: 'sp-mild',
          supplierName: 'Oil Mill',
          dueDate: '2026-10-02', // 10 days overdue
          amount: 15000,
          paidAmount: 0,
          category: 'মালের ক্রয়মূল্য (COGS / Stock Purchase)',
          status: 'unpaid',
          terms: 'Net 7',
        },
        {
          id: 'sp-mod',
          supplierName: 'Spice Importer',
          dueDate: '2026-08-30', // ~43 days overdue
          amount: 12000,
          paidAmount: 2000, // Remaining 10000
          category: 'মালের ক্রয়মূল্য (COGS / Stock Purchase)',
          status: 'partial',
          terms: 'Net 30',
        },
      ];

      const ap = calculateAccountsPayable(sps, '2026-10-12');
      expect(ap.totalAP).toBe(45000); // 20k + 15k + 10k
      expect(ap.overdueAP).toBe(25000); // 15k + 10k
      expect(ap.aging.current).toBe(20000);
      expect(ap.aging.days1to30).toBe(15000);
      expect(ap.aging.days31to60).toBe(10000);
      expect(ap.aging.days60Plus).toBe(0);
    });

    it('generates polite, regular, and urgent reminders in both Bangla and English without auto-sending', () => {
      const customer: CustomerDue = {
        id: 'c1',
        customerName: 'Karim Ahmed',
        phone: '01712345678',
        amountDue: 12000,
        paidAmount: 2000, // Remaining 10000
        dateGiven: '2026-09-01',
        dueDate: '2026-09-15',
        daysOverdue: 27,
        status: 'partial',
        itemsDescription: 'Rice and Oil',
        reminderSentCount: 1,
        riskRating: 'MEDIUM',
      };

      const drafts = generateBakirKhataReminder(customer, 'Bhai Bhai General Store', '01700112233');
      expect(drafts.polite).toContain('আসসালামু আলাইকুম Karim Ahmed সাহেব');
      expect(drafts.polite).toContain('৳10,000');
      expect(drafts.politeEn).toContain('Dear Karim Ahmed');
      expect(drafts.politeEn).toContain('৳10,000');
      expect(drafts.regularEn).toContain('following up');
      expect(drafts.urgentEn).toContain('URGENT PAYMENT NOTICE');
      expect(drafts.urgentEn).toContain('27 days');
    });

    it('prevents duplicate revenue recognition when collecting customer receivables', () => {
      // Recognized credit sale or initial base sales: 100,000
      const txs: Transaction[] = [
        {
          id: 't-sale',
          date: '2026-10-01',
          description: 'Sales',
          amount: 100000,
          type: 'inflow',
          category: 'বিক্রি (Sales / Revenue)',
          paymentMethod: 'cash',
          status: 'cleared',
        },
        {
          id: 't-coll',
          date: '2026-10-05',
          description: 'Due Collection from Rahim',
          amount: 25000,
          type: 'inflow',
          category: 'গ্রাহকের বাকি আদায় (Receivable Collection)',
          paymentMethod: 'cash',
          status: 'cleared',
        },
      ];

      // Total revenue must strictly remain 100,000, NOT 125,000!
      const rev = calculateTotalRevenue(txs);
      expect(rev).toBe(100000);

      // But cash collection DOES properly increase cash balances
      const profile: BusinessProfile = {
        id: 'p1',
        name: 'Store',
        nameBn: 'স্টোর',
        industry: 'Retail',
        industryBn: 'খুচরা',
        location: 'Dhaka',
        currency: 'BDT',
        currencySymbol: '৳',
        currentCashBalance: 10000,
        cashInHand: 10000,
        bkashBalance: 0,
        nagadBalance: 0,
        bankBalance: 0,
        monthlyRevenueAverage: 100000,
        monthlyBurnRate: 50000,
        targetReserveMonths: 2,
        dailySalesAverage: 3000,
      };

      const balances = calculateCashAndBankBalances(profile, txs);
      // Base 10,000 + 100,000 sales + 25,000 receivable collection = 135,000 cash
      expect(balances.cashInHand).toBe(135000);
      expect(balances.totalCash).toBe(135000);
    });
  });

  // --------------------------------------------------------------------------
  // 10. MULTI-HORIZON CASH-FLOW FORECASTING (7, 30, 90 DAYS & SCENARIOS)
  // --------------------------------------------------------------------------
  describe('Multi-Horizon Cash-Flow Forecasting Engine', () => {
    const testProfile: BusinessProfile = {
      id: 'p-test',
      name: 'Test Store',
      nameBn: 'টেস্ট স্টোর',
      industry: 'Retail',
      industryBn: 'খুচরা',
      location: 'Dhaka',
      currency: 'BDT',
      currencySymbol: '৳',
      currentCashBalance: 50000,
      cashInHand: 20000,
      bkashBalance: 15000,
      nagadBalance: 5000,
      bankBalance: 10000,
      monthlyRevenueAverage: 300000,
      monthlyBurnRate: 240000,
      targetReserveMonths: 2,
      dailySalesAverage: 10000,
    };

    const testTxs: Transaction[] = [
      {
        id: 'tx-1',
        date: '2026-10-01',
        description: 'Sales',
        category: 'বিক্রি (Sales / Revenue)',
        type: 'inflow',
        amount: 10000,
        paymentMethod: 'cash',
        status: 'cleared',
      },
      {
        id: 'tx-2',
        date: '2026-10-02',
        description: 'Inventory',
        category: 'মালের ক্রয়মূল্য (COGS / Stock Purchase)',
        type: 'outflow',
        amount: 6000,
        paymentMethod: 'cash',
        status: 'cleared',
      },
    ];

    const testDues: CustomerDue[] = [
      {
        id: 'due-1',
        customerName: 'Customer A',
        phone: '01700-000000',
        amountDue: 20000,
        paidAmount: 0,
        dateGiven: '2026-10-01',
        dueDate: '2026-10-15',
        daysOverdue: 0,
        status: 'unpaid',
        itemsDescription: 'Items',
        reminderSentCount: 0,
        riskRating: 'LOW',
      },
    ];

    const testBills: SupplierPayable[] = [
      {
        id: 'sup-1',
        supplierName: 'Supplier X',
        dueDate: '2026-10-18',
        amount: 30000,
        category: 'মালের ক্রয়মূল্য (COGS / Stock Purchase)',
        status: 'unpaid',
        terms: 'Credit',
      },
    ];

    it('generates deterministic forecast sequences for 7, 30, and 90 days', () => {
      const f7 = calculateCashflowForecast(testProfile, testTxs, testDues, testBills, {
        horizon: '7d',
        startDate: '2026-10-12',
      });
      expect(f7.dailyPoints.length).toBe(7);
      expect(f7.daysCount).toBe(7);

      const f30 = calculateCashflowForecast(testProfile, testTxs, testDues, testBills, {
        horizon: '30d',
        startDate: '2026-10-12',
      });
      expect(f30.dailyPoints.length).toBe(30);
      expect(f30.daysCount).toBe(30);

      const f90 = calculateCashflowForecast(testProfile, testTxs, testDues, testBills, {
        horizon: '90d',
        startDate: '2026-10-12',
      });
      expect(f90.dailyPoints.length).toBe(90);
      expect(f90.daysCount).toBe(90);
    });

    it('models base-case, best-case, and downside scenarios transparently', () => {
      const base = calculateCashflowForecast(testProfile, testTxs, testDues, testBills, {
        horizon: '30d',
        scenario: 'base',
        startDate: '2026-10-12',
      });

      const best = calculateCashflowForecast(testProfile, testTxs, testDues, testBills, {
        horizon: '30d',
        scenario: 'best',
        startDate: '2026-10-12',
      });

      const downside = calculateCashflowForecast(testProfile, testTxs, testDues, testBills, {
        horizon: '30d',
        scenario: 'downside',
        startDate: '2026-10-12',
      });

      expect(best.totalProjectedInflow).toBeGreaterThan(base.totalProjectedInflow);
      expect(base.totalProjectedInflow).toBeGreaterThan(downside.totalProjectedInflow);
      expect(best.closingCash).toBeGreaterThan(downside.closingCash);
    });

    it('identifies minimum expected balance and potential cash-shortfall dates', () => {
      // Setup low starting cash and large immediate bill to trigger shortfall
      const stressedProfile: BusinessProfile = {
        ...testProfile,
        currentCashBalance: 15000,
        cashInHand: 15000,
        bkashBalance: 0,
        nagadBalance: 0,
        bankBalance: 0,
        dailySalesAverage: 1000,
        monthlyBurnRate: 150000, // 5000/day
      };

      const bigBills: SupplierPayable[] = [
        {
          id: 'sup-big',
          supplierName: 'Huge Wholesaler',
          dueDate: '2026-10-14',
          amount: 80000,
          category: 'মালের ক্রয়মূল্য (COGS / Stock Purchase)',
          status: 'unpaid',
          terms: 'Cash on due',
        },
      ];

      const res = calculateCashflowForecast(stressedProfile, [], [], bigBills, {
        horizon: '7d',
        startDate: '2026-10-12',
      });

      expect(res.hasCashShortfall).toBe(true);
      expect(res.shortfallDates.length).toBeGreaterThan(0);
      expect(res.shortfallDates).toContain('2026-10-14');
      expect(res.minimumProjectedBalance).toBeLessThan(0);
    });

    it('evaluates data coverage and flags insufficient historical data without inventing numbers', () => {
      // Only 2 transactions for 90d requirement
      const cov = analyzeDataCoverage(testTxs, 90);
      expect(cov.isHistoricalSufficient).toBe(false);
      expect(cov.missingDataNotes.length).toBeGreaterThan(0);
      expect(cov.limitations.length).toBeGreaterThan(0);
    });
  });
});
