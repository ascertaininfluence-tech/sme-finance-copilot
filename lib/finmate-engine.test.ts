import { describe, it, expect } from 'vitest';
import {
  generateDeterministicCopilotReply,
  getAuthorizedTransactionsSummary,
  CopilotContext,
} from './finmate-engine';
import {
  formatCopilotMarkdown,
  generateRuleBasedCFOAudit,
  GEMINI_MODEL,
  GEMINI_TIMEOUT_MS,
  raceWithTimeout,
} from './gemini-server';
import { BusinessProfile, Transaction, CustomerDue, SupplierPayable } from './types';
import { calculateFinancialHealth } from './finance-engine';

describe('SME Finance Copilot Assistant Engine', () => {
  const sampleProfile: BusinessProfile = {
    id: 'sme-test-1',
    name: 'Al-Madina General Store',
    nameBn: 'আল-মদিনা জেনারেল স্টোর',
    industry: 'Grocery & Retail',
    industryBn: 'মুদি ও ডিপার্টমেন্টাল স্টোর',
    location: 'Dhaka, Bangladesh',
    currency: 'BDT',
    cashInHand: 45000,
    bkashBalance: 32000,
    nagadBalance: 18000,
    bankBalance: 125000,
    monthlySalesTarget: 500000,
    establishedYear: 2020,
    tradeLicenseNo: 'TRAD/DNCC/12345/2021',
  };

  const sampleTransactions: Transaction[] = [
    {
      id: 'tx-1',
      date: '2026-10-10',
      description: 'Daily Counter Sales',
      type: 'inflow',
      amount: 25000,
      category: 'Sales',
      paymentMethod: 'cash',
    },
    {
      id: 'tx-2',
      date: '2026-10-09',
      description: 'bKash Customer Payments',
      type: 'inflow',
      amount: 15000,
      category: 'Sales',
      paymentMethod: 'bkash',
    },
    {
      id: 'tx-3',
      date: '2026-10-08',
      description: 'Shop Rent October',
      type: 'outflow',
      amount: 18000,
      category: 'Rent',
      paymentMethod: 'bank',
    },
    {
      id: 'tx-4',
      date: '2026-10-07',
      description: 'Employee Wages',
      type: 'outflow',
      amount: 12000,
      category: 'Salary',
      paymentMethod: 'cash',
    },
    {
      id: 'tx-5',
      date: '2026-10-06',
      description: 'Electricity Bill Desco',
      type: 'outflow',
      amount: 4500,
      category: 'Utilities',
      paymentMethod: 'bkash',
    },
  ];

  const sampleDues: CustomerDue[] = [
    {
      id: 'due-1',
      customerName: 'Rafiqul Islam',
      customerPhone: '01711223344',
      amountDue: 18500,
      paidAmount: 3500,
      dueDate: '2026-09-25',
      daysOverdue: 18,
      status: 'overdue',
    },
    {
      id: 'due-2',
      customerName: 'Shamim Traders',
      customerPhone: '01811998877',
      amountDue: 12000,
      paidAmount: 0,
      dueDate: '2026-10-20',
      daysOverdue: 0,
      status: 'pending',
    },
  ];

  const samplePayables: SupplierPayable[] = [
    {
      id: 'ap-1',
      supplierName: 'Meghna Oil Wholesaler',
      amount: 45000,
      dueDate: '2026-10-25',
      terms: 'Net 15',
      status: 'unpaid',
      category: 'Inventory',
    },
  ];

  const metrics = calculateFinancialHealth(sampleProfile, sampleTransactions, sampleDues, samplePayables);

  const context: CopilotContext = {
    profile: sampleProfile,
    metrics,
    transactions: sampleTransactions,
    customerDues: sampleDues,
    supplierPayables: samplePayables,
    budgetLimits: {
      Rent: 20000,
      Salary: 15000,
      Utilities: 5000,
    },
  };

  it('summarizes authorized transactions deterministically', () => {
    const summary = getAuthorizedTransactionsSummary(sampleTransactions, 30);
    expect(summary.count).toBe(5);
    expect(summary.totalIncome).toBe(40000);
    expect(summary.totalExpense).toBe(34500);
    expect(summary.netCashFlow).toBe(5500);
    expect(summary.topExpenseCategories[0].category).toBe('Rent');
  });

  it('answers loan affordability inquiries in Bangla with all 6 mandatory sections', () => {
    const reply = generateDeterministicCopilotReply('আমরা কি ৫,০০,০০০ টাকার এসএমই ব্যাংক ঋণ নিতে পারি?', context, 'bn');

    expect(reply.category).toBe('loan');
    expect(reply.conciseAnswer).toBeTruthy();
    expect(reply.conciseAnswer).toContain('ডেট সার্ভিস কভারেজ');

    // 2. Figures table with required nature badges
    expect(reply.figures.length).toBeGreaterThan(3);
    const natures = reply.figures.map((f) => f.nature);
    expect(natures).toContain('ACTUAL');
    expect(natures).toContain('FORECAST');
    expect(natures).toContain('RECOMMENDATION');

    // 3. Reporting Period
    expect(reply.reportingPeriod).toBeTruthy();

    // 4. Calculation Explanation
    expect(reply.calculationExplanation).toContain('সূত্র');

    // 5. Practical Next Steps
    expect(reply.practicalNextSteps.length).toBeGreaterThanOrEqual(2);

    // 6. Important Limitations
    expect(reply.importantLimitations.length).toBeGreaterThanOrEqual(2);
    expect(reply.importantLimitations.some((l) => l.includes('সিআইবি') || l.includes('CIB'))).toBe(true);
  });

  it('answers loan affordability inquiries in English with all 6 mandatory sections', () => {
    const reply = generateDeterministicCopilotReply('Can we afford a 500k loan EMI for our business?', context, 'en');

    expect(reply.category).toBe('loan');
    expect(reply.conciseAnswer).toContain('Debt Service Coverage Ratio');
    expect(reply.figures.some((f) => f.label.includes('Principal'))).toBe(true);
    expect(reply.reportingPeriod).toContain('Records');
    expect(reply.calculationExplanation).toContain('reducing-balance');
    expect(reply.practicalNextSteps.length).toBeGreaterThanOrEqual(2);
    expect(reply.importantLimitations.some((l) => l.includes('CIB'))).toBe(true);
  });

  it('answers customer dues (Bakir Khata) questions identifying overdue amounts and debtors', () => {
    const reply = generateDeterministicCopilotReply('বাকির খাতার বকেয়া টাকা কত এবং কাদের কাছে আটকে আছে?', context, 'bn');

    expect(reply.category).toBe('dues');
    expect(reply.conciseAnswer).toContain('বাকির খাতা');
    expect(reply.figures.some((f) => f.label.includes('মোট পাওনা'))).toBe(true);
    expect(reply.figures.some((f) => f.nature === 'ACTUAL')).toBe(true);
    expect(reply.practicalNextSteps.some((s) => s.includes('Rafiqul Islam'))).toBe(true);
  });

  it('answers cash flow and runway inquiries with deterministic projections', () => {
    const reply = generateDeterministicCopilotReply('আমাদের ক্যাশ রানওয়ে কত দিন এবং ৩০ দিনের সমাপনী ব্যালেন্স কত?', context, 'bn');

    expect(reply.category).toBe('cashflow');
    expect(reply.figures.some((f) => f.label.includes('তরল নগদ'))).toBe(true);
    expect(reply.figures.some((f) => f.nature === 'FORECAST')).toBe(true);
    expect(reply.calculationExplanation).toContain('ক্যাশ রানওয়ে');
  });

  it('answers supplier payables questions detailing obligations and coverage', () => {
    const reply = generateDeterministicCopilotReply('মহাজনদের কত দেনা আছে এবং বর্তমান ক্যাশ দিয়ে কীভাবে শোধ করব?', context, 'bn');

    expect(reply.category).toBe('payables');
    expect(reply.figures.some((f) => f.label.includes('মহাজন'))).toBe(true);
    expect(reply.figures.some((f) => f.nature === 'ACTUAL')).toBe(true);
  });

  it('answers expense and budget inquiries analyzing spending drivers', () => {
    const reply = generateDeterministicCopilotReply('আমাদের খরচের খাতগুলো কী এবং বাজেট কেমন চলছে?', context, 'bn');

    expect(reply.category).toBe('expenses');
    expect(reply.figures.some((f) => f.label.includes('পরিচালন ব্যয়'))).toBe(true);
    expect(reply.calculationExplanation).toContain('বাজেট');
  });

  it('answers profitability inquiries calculating gross and net margins', () => {
    const reply = generateDeterministicCopilotReply('What is our monthly net profit and margin?', context, 'en');

    expect(reply.category).toBe('profitability');
    expect(reply.figures.some((f) => f.label.includes('Net Operating Profit'))).toBe(true);
    expect(reply.calculationExplanation).toContain('Net Margin');
  });

  it('formats SME Finance Copilot structured answers into Markdown with distinct sections', () => {
    const reply = generateDeterministicCopilotReply('আমরা কি ঋণ নিতে পারি?', context, 'bn');
    const md = formatCopilotMarkdown(reply, 'bn');

    expect(md).toContain('#### ১. সংক্ষিপ্ত উত্তর');
    expect(md).toContain('#### ২. সংশ্লিষ্ট সংখ্যা ও হিসাব');
    expect(md).toContain('#### ৩. প্রতিবেদনের সময়কাল');
    expect(md).toContain('#### ৪. হিসাব পদ্ধতি ও সূত্র');
    expect(md).toContain('#### ৫. বাস্তবসম্মত পরবর্তী পদক্ষেপ');
    expect(md).toContain('#### ৬. গুরুত্বপূর্ণ সীমাবদ্ধতা ও সতর্কতা');
    expect(md).toContain('| **');
    expect(md).toContain('`🟢 [ACTUAL] প্রকৃত রেকর্ড`');
    expect(md).toContain('[ASSUMPTION]');
    expect(md).toContain('[FORECAST]');
    expect(md).toContain('[RECOMMENDATION]');
  });

  it('uses stable gemini-2.5-flash model and 6000ms-7000ms fallback timeout window', async () => {
    expect(GEMINI_MODEL).toBe('gemini-2.5-flash');
    expect(GEMINI_TIMEOUT_MS.ANALYZE).toBeGreaterThanOrEqual(6000);
    expect(GEMINI_TIMEOUT_MS.ANALYZE).toBeLessThanOrEqual(7000);
    expect(GEMINI_TIMEOUT_MS.CHAT).toBeGreaterThanOrEqual(6000);
    expect(GEMINI_TIMEOUT_MS.CHAT).toBeLessThanOrEqual(7000);

    const timedOut = await raceWithTimeout(
      new Promise<string>((resolve) => setTimeout(() => resolve('late'), 200)),
      20
    );
    expect(timedOut).toBeNull();

    const failed = await raceWithTimeout(Promise.reject(new Error('boom')), 200);
    expect(failed).toBeNull();

    const fast = await raceWithTimeout(Promise.resolve('ok'), 200);
    expect(fast).toBe('ok');
  });

  it('labels deterministic CFO audit fallback figures with [ACTUAL], [ASSUMPTION], [FORECAST], and [RECOMMENDATION]', () => {
    const enAudit = generateRuleBasedCFOAudit({ language: 'en', profile: sampleProfile, metrics });
    expect(enAudit).toContain('[ACTUAL]');
    expect(enAudit).toContain('[ASSUMPTION]');
    expect(enAudit).toContain('[FORECAST]');
    expect(enAudit).toContain('[RECOMMENDATION]');

    const bnAudit = generateRuleBasedCFOAudit({ language: 'bn', profile: sampleProfile, metrics });
    expect(bnAudit).toContain('[ACTUAL]');
    expect(bnAudit).toContain('[ASSUMPTION]');
    expect(bnAudit).toContain('[FORECAST]');
    expect(bnAudit).toContain('[RECOMMENDATION]');
  });
});
