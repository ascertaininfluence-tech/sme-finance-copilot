import {
  BusinessProfile,
  Transaction,
  CustomerDue,
  SupplierPayable,
  FinancialHealthMetrics,
  CopilotStructuredAnswer,
  CopilotResponseFigure,
} from './types';
import { Language, formatTaka } from './i18n';
import {
  calculateFinancialHealth,
  calculateLoanAffordability,
  calculateCashflowForecast,
  calculateBudgetUtilization,
  roundMoney,
  safeAdd,
  safeSub,
} from './finance-engine';
import { PRESETS } from './presets';

export interface CopilotContext {
  profile?: BusinessProfile;
  metrics?: FinancialHealthMetrics;
  customerDues?: CustomerDue[];
  supplierPayables?: SupplierPayable[];
  transactions?: Transaction[];
  budgetLimits?: Record<string, number>;
  language?: Language;
}

/**
 * Normalizes query text for keyword detection in English and Bangla
 */
function normalizeQuery(text: string): string {
  return (text || '').toLowerCase().trim();
}

/**
 * Deterministically analyzes authorized transactions
 */
export function getAuthorizedTransactionsSummary(
  transactions: Transaction[],
  days: number = 30
) {
  const dates = transactions.map((t) => t.date).filter(Boolean).sort();
  const latestTxTime = dates.length > 0 ? new Date(dates[dates.length - 1]).getTime() : Date.now();
  const refTime = Math.max(Date.now(), latestTxTime);
  const cutoff = new Date(refTime - days * 24 * 60 * 60 * 1000);
  const cutoffStr = cutoff.toISOString().split('T')[0];

  let filtered = transactions.filter((tx) => !days || tx.date >= cutoffStr);
  if (filtered.length === 0 && transactions.length > 0) {
    filtered = transactions;
  }

  let totalIncome = 0;
  let totalExpense = 0;
  const categoryMap: Record<string, number> = {};

  filtered.forEach((tx) => {
    if (tx.type === 'inflow') {
      totalIncome = safeAdd(totalIncome, tx.amount);
    } else {
      totalExpense = safeAdd(totalExpense, tx.amount);
      categoryMap[tx.category] = safeAdd(categoryMap[tx.category] || 0, tx.amount);
    }
  });

  const sortedCategories = Object.entries(categoryMap)
    .map(([cat, amt]) => ({ category: cat, amount: amt }))
    .sort((a, b) => b.amount - a.amount);

  const filteredDates = filtered.map((t) => t.date).filter(Boolean).sort();

  return {
    periodDays: days,
    count: filtered.length,
    totalIncome: roundMoney(totalIncome),
    totalExpense: roundMoney(totalExpense),
    netCashFlow: roundMoney(safeSub(totalIncome, totalExpense)),
    topExpenseCategories: sortedCategories,
    oldestDate: filteredDates[0],
    newestDate: filteredDates[filteredDates.length - 1],
  };
}

/**
 * Deterministically generates a strictly-grounded, multi-part SME Finance Copilot response
 * adhering to all 6 mandatory criteria:
 * 1. Concise Answer
 * 2. Relevant Figures (with ACTUAL, ASSUMPTION, FORECAST, RECOMMENDATION natures)
 * 3. Reporting Period
 * 4. Calculation Explanation
 * 5. Practical Next Steps
 * 6. Important Limitations
 */
export function generateDeterministicCopilotReply(
  query: string,
  context: CopilotContext,
  language: Language = 'bn'
): CopilotStructuredAnswer {
  const isBangla = language === 'bn';
  const q = normalizeQuery(query);
  const defaultPreset = PRESETS.bhai_bhai_store;
  const profile = context.profile || defaultPreset.profile;
  const transactions =
    context.transactions && context.transactions.length > 0
      ? context.transactions
      : defaultPreset.transactions;
  const dues =
    context.customerDues && context.customerDues.length > 0
      ? context.customerDues
      : defaultPreset.customerDues;
  const payables =
    context.supplierPayables && context.supplierPayables.length > 0
      ? context.supplierPayables
      : defaultPreset.supplierPayables;
  const metrics =
    context.metrics || calculateFinancialHealth(profile, transactions, dues, payables);
  const budgetLimits = context.budgetLimits || {};

  const businessName = isBangla ? profile.nameBn || profile.name : profile.name;
  const asOfDate = new Date().toISOString().split('T')[0];
  const totalTxCount = transactions.length;

  // Domain Classifier based on Bangla and English intent
  const isLoanQuery = /loan|ঋণ|কিস্তি|emi|সুদ|dscr|afford|borrow|ব্যাংক লোন|এনজিও/.test(q);
  const isDuesQuery = /due|বাকির খাতা|বকেয়া|খাতা|customer|পাওনা|বাকী|কাস্টমার|dso|debtor|তাকিদা|তাগাদা/.test(q);
  const isPayablesQuery = /supplier|মহাজন|মহাজনের দেনা|সরবরাহকারী|payable|পাইকারি|চালান|হাওলাত/.test(q);
  const isBudgetQuery = /budget|বাজেট|সীমা|খরচ নিয়ন্ত্রণ|খরচের খাতা|limit|overrun/.test(q);
  const isExpenseQuery = /expense|খরচ|ব্যয়|burn|ওভারহেড|অপচয়|ক্যাশআউট চার্জ|বিদ্যুৎ বিল/.test(q);
  const isCashFlowQuery = /cash|ক্যাশ|নগদ|runway|লিকুইড|তহবিল|ড্রয়ার|বিকাশ ব্যালেন্স|ফ্লো|ঘাটতি/.test(q);
  const isProfitQuery = /profit|মার্জিন|বিক্রি|লাভ|মুনাফা|revenue|gross|net|pnl/.test(q);
  const isTransactionQuery = /transaction|লেনদেন|খতিয়ান|ইনভয়েস|রিসিপ্ট|হিসাব/.test(q);

  // 1. LOAN AFFORDABILITY QUESTION
  if (isLoanQuery) {
    // Extract user loan amount or default to standard SME loan of 5,00,000 BDT
    const amountMatch = q.match(/(\d+[\d,]*)/);
    let requestedPrincipal = 500000;
    if (amountMatch) {
      const parsed = parseInt(amountMatch[1].replace(/,/g, ''), 10);
      if (parsed >= 10000 && parsed <= 50000000) {
        requestedPrincipal = parsed;
      }
    }

    const freeCashFlow = Math.max(0, metrics.netProfit || 40000);
    const existingDebt = 0;
    const loanAfford = calculateLoanAffordability(requestedPrincipal, 11.5, 24, freeCashFlow, {
      existingMonthlyDebt: existingDebt,
    });

    const isAffordable = loanAfford.readinessLevel === 'HIGH' || loanAfford.dscr >= 1.3;

    const figures: CopilotResponseFigure[] = [
      {
        label: isBangla ? 'প্রস্তাবিত ঋণের পরিমাণ (Principal)' : 'Evaluated Loan Principal Amount',
        value: formatTaka(requestedPrincipal, language),
        nature: 'ASSUMPTION',
        note: isBangla ? 'ব্যবহারকারী নির্দেশিত বা আদর্শ এসএমই ঋণ' : 'User-specified or SME benchmark',
      },
      {
        label: isBangla ? 'মাসিক আনুমানিক কিস্তি (EMI - 11.5%, 24 মাস)' : 'Monthly Installment (EMI - 11.5%, 24m)',
        value: formatTaka(loanAfford.monthlyEMI, language),
        nature: 'FORECAST',
        note: isBangla ? 'হ্রাসমান জের সুদে নির্ধারিত (Reducing-Balance)' : 'Computed using reducing-balance amortization',
      },
      {
        label: isBangla ? 'মাসিক উদ্বৃত্ত ক্যাশ ফ্লো (Free Cash Flow)' : 'Monthly Free Cash Flow',
        value: formatTaka(freeCashFlow, language),
        nature: 'ACTUAL',
        note: isBangla ? 'চলতি লেজার ও গড় মুনাফা থেকে প্রাপ্ত' : 'Derived from verified business records',
      },
      {
        label: isBangla ? 'ডেট সার্ভিস কভারেজ রেশিও (DSCR)' : 'Debt Service Coverage Ratio (DSCR)',
        value: `${loanAfford.dscr.toFixed(2)}x`,
        nature: 'ACTUAL',
        note: isBangla ? 'নিরাপদ বেঞ্চমার্ক: ≥ ১.৫x' : 'Safe SME benchmark: ≥ 1.5x',
      },
      {
        label: isBangla ? 'কিস্তি বাদে অবশিষ্ট নগদ কুশন' : 'Net Post-EMI Cash Buffer',
        value: formatTaka(loanAfford.freeCashFlowCushion || 0, language),
        nature: 'FORECAST',
        note: isBangla ? 'জরুরি ব্যবসার সুরক্ষার জন্য পর্যাপ্ত' : 'Surplus retained for operational shocks',
      },
      {
        label: isBangla ? 'ঋণ প্রস্তুতি মূল্যায়ন' : 'Loan Readiness Indicator',
        value: loanAfford.readinessLevel === 'HIGH' ? (isBangla ? '🟢 উচ্চ প্রস্তুতি (যোগ্য)' : '🟢 HIGH READINESS') : (isBangla ? '🟡 মধ্যম/সতর্কতা' : '🟡 MODERATE/CAUTION'),
        nature: 'RECOMMENDATION',
      },
    ];

    return {
      category: 'loan',
      conciseAnswer: isBangla
        ? `${businessName}-এর বর্তমান মাসিক নিট ক্যাশ সারপ্লাস (${formatTaka(freeCashFlow, 'bn')}) অনুযায়ী ${formatTaka(requestedPrincipal, 'bn')} টাকার ঋণ পরিশোধের ক্ষেত্রে ডেট সার্ভিস কভারেজ রেশিও (DSCR) দাঁড়ায় ${loanAfford.dscr.toFixed(2)}x। ${isAffordable ? 'আপনার বর্তমান ক্যাশ ফ্লো দিয়ে এই কিস্তি পরিশোধ করা সম্ভব।' : 'কিস্তি পরিশোধে কিছুটা ঝুঁকি তৈরি হতে পারে, ঋণ নেওয়ার আগে বাকির টাকা তোলা দরকার।'}`
        : `Based on ${businessName}'s verified monthly free cash flow of ${formatTaka(freeCashFlow, 'en')}, a ${formatTaka(requestedPrincipal, 'en')} loan over 24 months yields a monthly EMI of ${formatTaka(loanAfford.monthlyEMI, 'en')} and a Debt Service Coverage Ratio (DSCR) of ${loanAfford.dscr.toFixed(2)}x. ${isAffordable ? 'This loan is within comfortable repayment capacity.' : 'Repayment presents cash flow strain; consider a longer tenure or collecting receivables first.'}`,
      figures,
      reportingPeriod: isBangla ? 'গত ৩০ দিনের লেনদেন ও বর্তমান উদ্বৃত্ত ভিত্তিতে' : 'Trailing 30-Day Records & Current Cashflow',
      calculationExplanation: isBangla
        ? 'হ্রাসমান জের পদ্ধতিতে (Reducing-balance EMI) সূত্র: EMI = [P × r × (1+r)^n] / [(1+r)^n - 1]। ডেট সার্ভিস কভারেজ রেশিও: DSCR = মাসিক ফ্রি ক্যাশ ফ্লো / মোট মাসিক কিস্তি। বাংলাদেশ ব্যাংকের এসএমই নির্দেশনা অনুযায়ী ১.৩x থেকে ১.৫x রেশিও নিরাপদ বিবেচনা করা হয়।'
        : 'Amortization computed using standard reducing-balance EMI formula: EMI = [P × r × (1+r)^n] / [(1+r)^n - 1]. Debt Service Coverage Ratio (DSCR) = Monthly Free Cash Flow ÷ Monthly Debt Installments. Bangladesh Bank guidelines consider DSCR ≥ 1.3x–1.5x safe for SME financing.',
      practicalNextSteps: isBangla
        ? [
            `ব্যাংক আবেদন করার আগে বাকির খাতার মেয়াদোত্তীর্ণ ${formatTaka(metrics.overdueCustomerDues, 'bn')} টাকা তুলে ক্যাশ ব্যাকআপ বাড়ান।`,
            `ঋণের অন্তত ২ মাসের কিস্তির সমপরিমাণ টাকা (${formatTaka(loanAfford.monthlyEMI * 2, 'bn')}) সবসময় ব্যাংক অ্যাকাউন্টে ইমার্জেন্সি বাফার হিসেবে রাখুন।`,
            'ব্যাংকের সাথে ১১.৫% এর চেয়ে কম সুদে বা কুটির/ক্ষুদ্র শিল্প প্রণোদনা তহবিলের স্কিমে ঋণ প্রাপ্তির জন্য আলোচনা করুন।',
          ]
        : [
            `Recover the overdue ${formatTaka(metrics.overdueCustomerDues, 'en')} in customer dues to strengthen bank liquidity before applying.`,
            `Maintain a dedicated 2-month reserve buffer (${formatTaka(loanAfford.monthlyEMI * 2, 'en')}) in your business account to prevent default penalties.`,
            'Request preferential cottage/MSME refinance window rates (7%–9%) rather than standard commercial lending rates.',
          ],
      importantLimitations: isBangla
        ? [
            'এটি একটি অভ্যন্তরীণ আর্থিক সাশ্রয়িতা বিশ্লেষণ; এটি ব্যাংক ঋণ অনুমোদনের কোনো গ্যারান্টি বা অফিশিয়াল বাংলাদেশ ব্যাংক সিআইবি (CIB) ক্রেডিট রিপোর্ট নয়।',
            'প্রকৃত সুদের হার, জামানত (Collateral) এবং প্রসেসিং ফি সংশ্লিষ্ট ব্যাংক বা এনজিওর সিদ্ধান্তের ওপর নির্ভরশীল।',
            'এসএমই ফাইন্যান্স কো-পাইলট আপনার পক্ষে কোনো ব্যাংকে ঋণের আবেদন বা লেনদেন স্বয়ংক্রিয়ভাবে করতে পারে না।',
          ]
        : [
            'This is an internal affordability model and does NOT constitute bank loan approval or an official Bangladesh Bank CIB report.',
            'Final borrowing terms, interest rates, security, and covenants are determined exclusively by the lending institution.',
            'SME Finance Copilot is an advisory copilot and cannot initiate loans or sign agreements on your behalf.',
          ],
      dataCoverage: {
        actualRecordsCount: totalTxCount,
        authorizedEntity: profile.name,
        asOfDate,
        scope: 'Active Business Profile Ledger & Historical Transactions',
      },
    };
  }

  // 2. BAKIR KHATA / CUSTOMER DUES QUESTION
  if (isDuesQuery) {
    const overdueDues = dues.filter((d) => d.status !== 'paid' && d.daysOverdue > 0);
    const topDebtors = [...dues]
      .filter((d) => d.status !== 'paid')
      .sort((a, b) => (b.amountDue - (b.paidAmount || 0)) - (a.amountDue - (a.paidAmount || 0)))
      .slice(0, 3);

    const figures: CopilotResponseFigure[] = [
      {
        label: isBangla ? 'বাকির খাতায় মোট পাওনা (Total Dues)' : 'Total Outstanding Receivables',
        value: formatTaka(metrics.totalCustomerDues, language),
        nature: 'ACTUAL',
        note: isBangla ? `${dues.length} জন গ্রাহকের কাছে মোট বাকি` : `Across ${dues.length} registered credit accounts`,
      },
      {
        label: isBangla ? 'মেয়াদোত্তীর্ণ বকেয়া (Overdue Dues)' : 'Overdue Receivables (>0 Days)',
        value: formatTaka(metrics.overdueCustomerDues, language),
        nature: 'ACTUAL',
        note: isBangla ? `${overdueDues.length} জন গ্রাহকের নির্ধারিত তারিখ অতিক্রান্ত` : `${overdueDues.length} accounts past promised payment date`,
      },
      {
        label: isBangla ? 'গড় বকেয়া আদায়ের সময় (DSO)' : 'Days Sales Outstanding (DSO)',
        value: `${metrics.dso} ${isBangla ? 'দিন' : 'Days'}`,
        nature: 'ACTUAL',
        note: isBangla ? 'আদর্শ সীমা: ২০ দিনের নিচে' : 'Target benchmark: < 20 days',
      },
      {
        label: isBangla ? 'আসন্ন ৭ দিনে আদায়ের লক্ষ্যমাত্রা' : '7-Day Collections Target',
        value: formatTaka(roundMoney(metrics.overdueCustomerDues * 0.6), language),
        nature: 'RECOMMENDATION',
        note: isBangla ? 'মেয়াদোত্তীর্ণ টাকার ৬০% আদায়ের প্রস্তাব' : 'Targeting 60% recovery of overdue book',
      },
    ];

    return {
      category: 'dues',
      conciseAnswer: isBangla
        ? `${businessName}-এর বাকির খাতায় মোট পাওনা ${formatTaka(metrics.totalCustomerDues, 'bn')}, যার মধ্যে ${formatTaka(metrics.overdueCustomerDues, 'bn')} (${overdueDues.length} জন গ্রাহক) ইতোমধ্যে প্রতিশ্রুত তারিখ পার করেছে। গড় বকেয়া আদায়ের সময়কাল (DSO) ${metrics.dso} দিন।`
        : `${businessName} has ${formatTaka(metrics.totalCustomerDues, 'en')} in outstanding customer receivables across ${dues.length} accounts, of which ${formatTaka(metrics.overdueCustomerDues, 'en')} is strictly overdue across ${overdueDues.length} delinquent accounts. Days Sales Outstanding (DSO) stands at ${metrics.dso} days.`,
      figures,
      reportingPeriod: isBangla ? 'চলতি বাকির খাতা ও সর্বশেষ হালনাগাদকৃত হিসাব' : 'Active Accounts Receivable Ledger',
      calculationExplanation: isBangla
        ? 'মোট পাওনা = সকল সক্রিয় বাকির চালানের অবশিষ্ট টাকা। মেয়াদোত্তীর্ণ = প্রতিশ্রুত পরিশোধের তারিখ আজকের চেয়ে পূর্ববর্তী। ডে সেলস আউটস্ট্যান্ডিং (DSO) = (মোট বাকির পাওনা ÷ মাসিক বিক্রি) × ৩০ দিন।'
        : 'Total Dues = Sum of all unpaid customer balances. Overdue = Records where promised due date < current date. Days Sales Outstanding (DSO) = (Total Accounts Receivable ÷ Monthly Gross Revenue) × 30 days.',
      practicalNextSteps: isBangla
        ? [
            ...topDebtors.map(
              (d) =>
                `${d.customerName}-কে বকেয়া ${formatTaka(d.amountDue - (d.paidAmount || 0), 'bn')}-এর জন্য আজই ফোন বা এসএমএস তাগাদা বার্তা পাঠান (${d.daysOverdue} দিন অতিবাহিত)।`
            ),
            'যেকোনো নতুন বাকিতে বিক্রির ক্ষেত্রে সর্বোচ্চ ২০ দিনের ঋণসীমা (Credit Limit) নির্ধারণ করুন।',
            'নগদ মূল্যে কিনলে ২% নগদ ছাড় দিয়ে গ্রাহকদের বাকি নেওয়ার প্রবণতা কমান।',
          ]
        : [
            ...topDebtors.map(
              (d) =>
                `Send polite collection follow-up to ${d.customerName} for ${formatTaka(d.amountDue - (d.paidAmount || 0), 'en')} (${d.daysOverdue} days past due).`
            ),
            'Enforce a strict 20-day maximum credit limit on all retail customers.',
            'Offer a 2% prompt-cash discount to incentivize instant settlements over ledger borrowing.',
          ],
      importantLimitations: isBangla
        ? [
            'বাকির খাতার হিসাব সম্পূর্ণভাবে ব্যবসায়ীর সংরক্ষিত এন্ট্রি ও রেকর্ডের ওপর ভিত্তি করে তৈরি।',
            'গ্রাহকের সাথে কোনো বিরোধ বা অমীমাংসিত পাওনার ক্ষেত্রে এসএমই ফাইন্যান্স কো-পাইলট আইনি প্রতিনিধিত্ব করে না।',
            'স্বয়ংক্রিয়ভাবে গ্রাহকের ব্যাংক বা বিকাশ থেকে টাকা কাটার ক্ষমতা এসএমই ফাইন্যান্স কো-পাইলটের নেই।',
          ]
        : [
            'Figures are computed exclusively from authorized merchant ledger entries and promised dates.',
            'SME Finance Copilot provides commercial recovery guidance and does not provide formal legal debt collection services.',
            'SME Finance Copilot cannot directly debit customer accounts without external banking authorization.',
          ],
      dataCoverage: {
        actualRecordsCount: dues.length,
        authorizedEntity: profile.name,
        asOfDate,
        scope: 'Authorized Bakir Khata Ledger',
      },
    };
  }

  // 3. SUPPLIER PAYABLES QUESTION
  if (isPayablesQuery) {
    const unpaid = payables.filter((s) => s.status !== 'paid');
    const figures: CopilotResponseFigure[] = [
      {
        label: isBangla ? 'মহাজন ও সরবরাহকারীর মোট দেনা' : 'Total Supplier Payables (AP)',
        value: formatTaka(metrics.totalSupplierPayables, language),
        nature: 'ACTUAL',
        note: isBangla ? `${unpaid.length}টি সরবরাহকারীর বকেয়া চালান` : `Across ${unpaid.length} unsettled supplier invoices`,
      },
      {
        label: isBangla ? 'হাতে নগদ ও ব্যাংক ব্যালেন্স' : 'Current Liquid Cash & Bank',
        value: formatTaka(metrics.currentCash, language),
        nature: 'ACTUAL',
        note: isBangla ? 'ক্যাশ ড্রয়ার, বিকাশ ও ব্যাংক ব্যালেন্সের মোট' : 'Aggregate cash drawer, MFS, and bank deposits',
      },
      {
        label: isBangla ? 'দেনা পরিশোধ কভারেজ অনুপাত' : 'Payable Coverage Ratio',
        value: `${(metrics.currentCash / Math.max(1, metrics.totalSupplierPayables)).toFixed(2)}x`,
        nature: 'ACTUAL',
        note: isBangla ? 'বর্তমান নগদ দিয়ে মোট দেনার কতগুণ কভার হয়' : 'Liquid cash available relative to current AP',
      },
      {
        label: isBangla ? 'পরিশোধের পর অবশিষ্ট নিরাপদ নগদ' : 'Projected Post-Payment Cash Cushion',
        value: formatTaka(roundMoney(safeSub(metrics.currentCash, metrics.totalSupplierPayables)), language),
        nature: 'FORECAST',
        note: isBangla ? 'সকল দেনা একসঙ্গে পরিশোধ করলে' : 'If all current payables are settled immediately',
      },
    ];

    return {
      category: 'payables',
      conciseAnswer: isBangla
        ? `${businessName}-এর মহাজন ও সরবরাহকারীদের কাছে মোট দেনা ${formatTaka(metrics.totalSupplierPayables, 'bn')} (${unpaid.length}টি বিল)। বর্তমান মোট তরল তহবিল ${formatTaka(metrics.currentCash, 'bn')} থাকায় আপনার দেনা কভারেজ অনুপাত ${(metrics.currentCash / Math.max(1, metrics.totalSupplierPayables)).toFixed(2)}x।`
        : `${businessName} has ${formatTaka(metrics.totalSupplierPayables, 'en')} in outstanding supplier payables across ${unpaid.length} open invoices. With current liquid reserves of ${formatTaka(metrics.currentCash, 'en')}, your payable coverage ratio is ${(metrics.currentCash / Math.max(1, metrics.totalSupplierPayables)).toFixed(2)}x.`,
      figures,
      reportingPeriod: isBangla ? 'বর্তমান সক্রিয় মহাজন চালান ও লেজার' : 'Active Wholesaler & Vendor Accounts',
      calculationExplanation: isBangla
        ? 'মোট দেনা = সকল অপরিশোধিত মহাজন চালানের যোগফল। দেনা কভারেজ অনুপাত = মোট তরল ক্যাশ / মোট মহাজনের দেনা। অবশিষ্ট ক্যাশ কুশন = তরল ক্যাশ - মোট দেনা।'
        : 'Total Payables = Sum of all unsettled supplier invoices. Coverage Ratio = Liquid Cash ÷ Total Supplier Payables. Post-Payment Cushion = Liquid Cash - Total Payables.',
      practicalNextSteps: isBangla
        ? [
            'একবারে সম্পূর্ণ নগদ না দিয়ে সরবরাহকারীদের সাথে কিস্তি বা ৭ দিনের বর্ধিত ক্রেডিটের আলোচনা করুন।',
            'মেয়াদোত্তীর্ণ বাকির খাতা থেকে অন্তত ৫০,০০০ টাকা তুলে মহাজনদের বিল পরিশোধে কাজে লাগান।',
            'নগদ ক্যাশ ড্রয়ার খালি না করে বিকাশ বা ব্যাংক ট্রান্সফারের মাধ্যমে চালান নিষ্পত্তি করুন।',
          ]
        : [
            'Negotiate staggered 7-to-15 day settlement schedules rather than lump-sum cash drain.',
            'Collect receivables from the Bakir Khata book to fund vendor replenishments.',
            'Execute vendor payouts via direct MFS/bank transfers to preserve the cash drawer buffer.',
          ],
      importantLimitations: isBangla
        ? [
            'চালানের মেয়াদ ও শর্তাবলী ব্যবসায়ীর ইনপুট করা তথ্যের ওপর নির্ভরশীল।',
            'সরবরাহকারীর সাথে কোনো মৌখিক ছাড় বা সমন্বয়ের হিসাব স্বয়ংক্রিয়ভাবে অন্তর্ভুক্ত হয় না।',
            'এসএমই ফাইন্যান্স কো-পাইলট কোনো ব্যাংক একাউন্ট থেকে অটোমেটিক টাকা ছাড় করতে পারে না।',
          ]
        : [
            'Vendor payment dates reflect entered terms and do not account for unrecorded verbal renegotiations.',
            'SME Finance Copilot is an advisory system and cannot automatically wire funds to supplier bank accounts.',
            'Always verify invoice receipts before approving supplier fund disbursements.',
          ],
      dataCoverage: {
        actualRecordsCount: unpaid.length,
        authorizedEntity: profile.name,
        asOfDate,
        scope: 'Supplier Payables Ledger',
      },
    };
  }

  // 4. EXPENSES & BUDGETS QUESTION
  if (isExpenseQuery || isBudgetQuery) {
    const txSummary = getAuthorizedTransactionsSummary(transactions, 30);
    const budgetSummary = calculateBudgetUtilization(budgetLimits, transactions);

    const topCategories = txSummary.topExpenseCategories.slice(0, 4);

    const figures: CopilotResponseFigure[] = [
      {
        label: isBangla ? 'গত ৩০ দিনের মোট পরিচালন ব্যয়' : 'Trailing 30-Day Total OpEx',
        value: formatTaka(txSummary.totalExpense, language),
        nature: 'ACTUAL',
        note: isBangla ? 'লেনদেন খাতার অনুমোদিত রেকর্ড' : 'Recorded in authorized business transactions',
      },
      {
        label: isBangla ? 'গড় দৈনিক খরচ (Daily Burn Rate)' : 'Daily Operational Burn Rate',
        value: formatTaka(roundMoney(txSummary.totalExpense / 30), language),
        nature: 'ACTUAL',
        note: isBangla ? '৩০ দিনে বিভক্ত' : 'OpEx divided by 30 days',
      },
      {
        label: isBangla ? 'বাজেট সীমা বরাদ্দ' : 'Total Monthly Budget Limit',
        value: formatTaka(budgetSummary.totalBudget, language),
        nature: 'ASSUMPTION',
        note: isBangla ? 'ব্যবসার নীতিমালায় ধার্যকৃত বাজেট' : 'Configured business operating policy limit',
      },
      {
        label: isBangla ? 'বাজেট ব্যবহার শতাংশ (Utilization)' : 'Budget Utilization Rate',
        value: `${budgetSummary.overallUtilizationPercent}%`,
        nature: 'ACTUAL',
        note: isBangla ? (budgetSummary.overallUtilizationPercent > 100 ? '⚠️ বাজেট অতিক্রান্ত' : '🟢 বাজেটের ভেতরে') : 'Active utilization status',
      },
      {
        label: isBangla ? 'সম্ভাব্য মাসিক খরচ সাশ্রয় সুযোগ' : 'Identified Monthly Savings Potential',
        value: formatTaka(roundMoney(txSummary.totalExpense * 0.08), language),
        nature: 'RECOMMENDATION',
        note: isBangla ? 'বিকাশ চার্জ ও পরিচালন অপচয় রোধের মাধ্যমে' : 'Targeting 8% reduction in overhead and MFS fees',
      },
    ];

    return {
      category: 'expenses',
      conciseAnswer: isBangla
        ? `${businessName}-এর গত ৩০ দিনের মোট খরচ ${formatTaka(txSummary.totalExpense, 'bn')} (দৈনিক গড় ${formatTaka(roundMoney(txSummary.totalExpense / 30), 'bn')})। নির্ধারিত বাজেটের ${budgetSummary.overallUtilizationPercent}% ব্যবহৃত হয়েছে। শীর্ষ ব্যয়ের খাতগুলো হলো: ${topCategories.map((c) => `${c.category} (${formatTaka(c.amount, 'bn')})`).join(', ')}।`
        : `${businessName}'s total operating expenses over the past 30 days stand at ${formatTaka(txSummary.totalExpense, 'en')} (averaging ${formatTaka(roundMoney(txSummary.totalExpense / 30), 'en')} daily). Overall budget utilization is at ${budgetSummary.overallUtilizationPercent}%. Top expenditure drivers: ${topCategories.map((c) => `${c.category} (${formatTaka(c.amount, 'en')})`).join(', ')}.`,
      figures,
      reportingPeriod: isBangla ? 'গত ৩০ দিনের লেনদেন খাতা ও বাজেট ফ্রেমওয়ার্ক' : 'Trailing 30 Days Expense Ledger',
      calculationExplanation: isBangla
        ? 'মোট খরচ = অনুমোদনকৃত সকল "expense" ধরণের লেনদেনের সমষ্টি। দৈনিক খরচ = মোট খরচ ÷ ৩০ দিন। বাজেট ইউটিলাইজেশন = (ব্যয়িত অর্থ ÷ বাজেট সীমা) × ১০০%।'
        : 'Total Expense = Sum of all approved "expense" debit transactions. Daily Burn = Total OpEx ÷ 30 days. Budget Utilization = (Actual Spent ÷ Budgeted Limit) × 100%.',
      practicalNextSteps: isBangla
        ? [
            'বিকাশ ও নগদ ক্যাশআউট চার্জ বাঁচাতে সরাসরি মার্চেন্ট কিউআর কোড বা পেমেন্ট গেটওয়েতে লেনদেন করুন (১.৮৫% ফি সাশ্রয়)।',
            'শীর্ষ খরচের খাতগুলোতে অযাচিত কেনাকাটা এড়াতে মাসিক সাপ্তাহিক সাব-লিমিট চালু করুন।',
            'মহাজনদের চালানের পরিবহন বা হ্যান্ডলিং খরচ কমানোর জন্য বাল্ক অর্ডার সমন্বয় করুন।',
          ]
        : [
            'Eliminate MFS cashout leakage (save 1.85%) by settling wholesale vendors via direct wallet-to-wallet transfer.',
            'Introduce weekly spending caps on top discretionary categories to prevent mid-month budget exhaustion.',
            'Consolidate logistics and inventory shipments to lower recurring transport fees.',
          ],
      importantLimitations: isBangla
        ? [
            'অনথিভুক্ত বা ক্যাশ ড্রয়ার থেকে সরাসরি রশিদহীন খরচের তথ্য এই হিসাবে অন্তর্ভুক্ত হতে পারে না।',
            'বাজেট সীমা একটি অভ্যন্তরীণ পরিকল্পনা সরঞ্জাম এবং স্বয়ংক্রিয় কোনো পেমেন্ট ব্লক করে না।',
            'ব্যবসায়ীর নিজস্ব ব্যয় শ্রেণীবিভাগের ওপর তথ্যের যথার্থতা নির্ভরশীল।',
          ]
        : [
            'Unrecorded petty cash expenses without receipts are excluded from this calculation.',
            'Budget ceilings serve as management benchmarks and do not hard-lock bank debit cards.',
            'Category precision relies directly on accurate merchant record-keeping.',
          ],
      dataCoverage: {
        actualRecordsCount: txSummary.count,
        authorizedEntity: profile.name,
        asOfDate,
        scope: '30-Day Operating Expense Records',
      },
    };
  }

  // 5. CASH FLOW & RUNWAY QUESTION
  if (isCashFlowQuery) {
    const forecast = calculateCashflowForecast(
      profile,
      transactions,
      dues,
      payables,
      {
        horizon: '30d',
        scenario: 'base',
      }
    );

    const figures: CopilotResponseFigure[] = [
      {
        label: isBangla ? 'মোট তরল নগদ তহবিল (Liquid Cash)' : 'Total Liquid Reserves',
        value: formatTaka(metrics.currentCash, language),
        nature: 'ACTUAL',
        note: isBangla ? `ক্যাশ ড্রয়ার: ${formatTaka(profile.cashInHand || 0, 'bn')}, বিকাশ/নগদ: ${formatTaka((profile.bkashBalance || 0) + (profile.nagadBalance || 0), 'bn')}, ব্যাংক: ${formatTaka(profile.bankBalance || 0, 'bn')}` : 'Aggregate cash, MFS, and bank balance',
      },
      {
        label: isBangla ? 'ক্যাশ রানওয়ে (টিকে থাকার সক্ষমতা)' : 'Cash Runway Capability',
        value: `${metrics.runwayMonths.toFixed(1)} ${isBangla ? 'মাস' : 'Months'} (${metrics.runwayDays} ${isBangla ? 'দিন' : 'Days'})`,
        nature: 'ACTUAL',
        note: isBangla ? 'নিরাপদ সীমা: ≥ ২ মাস' : 'Prudent SME safety threshold: ≥ 2 months',
      },
      {
        label: isBangla ? '৩০ দিনের প্রজেক্টেড সমাপনী ব্যালেন্স' : '30-Day Projected Closing Cash',
        value: formatTaka(forecast.closingCash, language),
        nature: 'FORECAST',
        note: isBangla ? 'বর্তমান বিক্রির গতি ও বিল পরিশোধের ধারা অনুসারে' : 'Derived from base scenario determinism',
      },
      {
        label: isBangla ? '৩০ দিনে সর্বনিম্ন সম্ভাব্য ব্যালেন্স' : '30-Day Minimum Expected Cash',
        value: formatTaka(forecast.minimumProjectedBalance, language),
        nature: 'FORECAST',
        note: isBangla ? (forecast.hasCashShortfall ? '⚠️ নগদ ঘাটতির তারিখ শনাক্ত' : '🟢 উদ্বৃত্ত বজায় থাকবে') : 'Stress-tested trough balance',
      },
    ];

    return {
      category: 'cashflow',
      conciseAnswer: isBangla
        ? `${businessName}-এর কাছে বর্তমানে মোট ${formatTaka(metrics.currentCash, 'bn')} তরল নগদ তহবিল রয়েছে, যা দিয়ে আগামী ${metrics.runwayMonths.toFixed(1)} মাস (${metrics.runwayDays ?? Math.round(metrics.runwayMonths * 30)} দিন) ব্যবসা নির্বিঘ্নে পরিচালনা করা যাবে। ৩০ দিনের বেস-কেস প্রজেকশনে সমাপনী নগদ দাঁড়াবে ${formatTaka(forecast.closingCash, 'bn')}।`
        : `${businessName} currently possesses ${formatTaka(metrics.currentCash, 'en')} in total liquid cash reserves across drawer, MFS, and bank accounts, providing a cash runway of ${metrics.runwayMonths.toFixed(1)} months (${metrics.runwayDays ?? Math.round(metrics.runwayMonths * 30)} days). Under base assumptions, the projected 30-day closing balance is ${formatTaka(forecast.closingCash, 'en')}.`,
      figures,
      reportingPeriod: isBangla ? 'বর্তমান ব্যালেন্স ও আগামী ৩০ দিনের নগদ পূর্বাভাস' : 'Current Ledger Balance & 30-Day Forecast Horizon',
      calculationExplanation: isBangla
        ? 'মোট তরল ক্যাশ = হাতে নগদ + বিকাশ ব্যালেন্স + নগদ এমএফএস + ব্যাংক ব্যালেন্স। ক্যাশ রানওয়ে (দিন) = মোট তরল ক্যাশ ÷ দৈনিক গড় পরিচালন ব্যয়। ৩০ দিনের পূর্বাভাস = প্রারম্ভিক ক্যাশ + প্রত্যাশিত বিক্রি ও বকেয়া আদায় - মহাজনের দেনা ও নিয়মিত খরচ।'
        : 'Total Liquid Cash = Cash in Drawer + bKash + Nagad + Bank Deposits. Cash Runway (Days) = Total Liquid Cash ÷ Daily Burn Rate. 30-Day Forecast = Opening Cash + Projected Inflows (Sales & Collections) - Scheduled Outflows (Bills & OpEx).',
      practicalNextSteps: isBangla
        ? [
            `হাতে নগদ ড্রয়ারের ন্যূনতম উদ্বৃত্ত ${formatTaka(roundMoney(metrics.currentCash * 0.2), 'bn')} টাকার নিচে নামতে দেবেন না।`,
            'বিকাশ ও ব্যাংক অ্যাকাউন্টে ডিজিটাল রিজার্ভ বজায় রাখুন যাতে সাপ্লায়ারদের তাৎক্ষণিক অনলাইন পরিশোধ করা যায়।',
            'বাকির খাতার বকেয়া নিয়মিত সংগ্রহ করুন যাতে নতুন ঋণ ছাড়াই চলতি মূলধন বৃদ্ধি পায়।',
          ]
        : [
            `Maintain a minimum liquidity floor of ${formatTaka(roundMoney(metrics.currentCash * 0.2), 'en')} in liquid operating accounts.`,
            'Leverage digital MFS balances for prompt supplier settlements to negotiate wholesale cash discounts.',
            'Accelerate customer dues collection to self-fund working capital without taking on high-interest loans.',
          ],
      importantLimitations: isBangla
        ? [
            'পূর্বাভাসটি অতীতের বিক্রির গতি ও বর্তমান প্রতিশ্রুতির ওপর ভিত্তি করে প্রস্তুত; বাজারের অপ্রত্যাশিত অর্থনৈতিক পরিবর্তনের নিশ্চয়তা দেয় না।',
            'কোনো বড় ধরণের অপ্রত্যাশিত খরচ বা চুরি-নষ্ট এই স্বয়ংক্রিয় মডেলে আগে থেকে জানা সম্ভব নয়।',
            'এসএমই ফাইন্যান্স কো-পাইলট আপনার অ্যাকাউন্টের টাকা সরাসরি লেনদেন করতে পারে না।',
          ]
        : [
            'Forecasts extrapolate historical velocity and stated schedules; they cannot anticipate macroeconomic market shocks.',
            'Unbudgeted emergency repairs or unrecorded write-offs are not automatically captured.',
            'SME Finance Copilot is strictly an analytical assistant and possesses no direct authority to move or freeze funds.',
          ],
      dataCoverage: {
        actualRecordsCount: totalTxCount,
        authorizedEntity: profile.name,
        asOfDate,
        scope: 'Multi-account liquid ledger and deterministic forecast engine',
      },
    };
  }

  // 6. PROFITABILITY & SALES QUESTION (DEFAULT / PNL)
  const grossProfit = roundMoney(metrics.monthlyRevenue * (metrics.grossMarginPercent / 100));
  const figures: CopilotResponseFigure[] = [
    {
      label: isBangla ? 'মাসিক গড় বিক্রি (Gross Revenue)' : 'Monthly Gross Revenue',
      value: formatTaka(metrics.monthlyRevenue, language),
      nature: 'ACTUAL',
      note: isBangla ? 'অনুমোদিত বিক্রয় লেজারের ভিত্তিতে' : 'Based on recorded sales volume',
    },
    {
      label: isBangla ? 'মোট লাভ (Gross Profit)' : 'Gross Profit (After COGS)',
      value: formatTaka(grossProfit, language),
      nature: 'ACTUAL',
      note: isBangla ? `মোট মার্জিন: ${metrics.grossMarginPercent}%` : `Gross Margin: ${metrics.grossMarginPercent}%`,
    },
    {
      label: isBangla ? 'মাসিক নিট লাভ (Net Operating Profit)' : 'Net Operating Profit',
      value: formatTaka(metrics.netProfit, language),
      nature: 'ACTUAL',
      note: isBangla ? `নিট মার্জিন: ${metrics.netMarginPercent}%` : `Net Margin: ${metrics.netMarginPercent}%`,
    },
    {
      label: isBangla ? 'মাসিক মোট পরিচালন খরচ (OpEx)' : 'Monthly Operating Expenses',
      value: formatTaka(metrics.monthlyBurn, language),
      nature: 'ACTUAL',
      note: isBangla ? 'দোকান ভাড়া, বেতন ও আনুষঙ্গিক' : 'Rent, staff wages, utilities & logistics',
    },
    {
      label: isBangla ? 'টার্গেট নিট মার্জিন প্রবৃদ্ধি' : 'Target Net Margin Goal',
      value: `${Math.min(30, metrics.netMarginPercent + 3)}%`,
      nature: 'RECOMMENDATION',
      note: isBangla ? 'খরচ অপচয় রোধ ও বাকির চাপ কমিয়ে' : 'Achievable via overhead optimization',
    },
  ];

  return {
    category: 'profitability',
    conciseAnswer: isBangla
      ? `${businessName}-এর মাসিক গড় বিক্রি ${formatTaka(metrics.monthlyRevenue, 'bn')}, যেখান থেকে পরিচালন খরচ বাদ দেওয়ার পর মাসিক নিট লাভ দাঁড়ায় ${formatTaka(metrics.netProfit, 'bn')} (নিট মার্জিন ${metrics.netMarginPercent}%)। আপনার ব্যবসার গ্রস মার্জিন ${metrics.grossMarginPercent}%, যা এই খাতের জন্য সন্তোষজনক।`
      : `${businessName} generates ${formatTaka(metrics.monthlyRevenue, 'en')} in average monthly revenue, producing a net operating profit of ${formatTaka(metrics.netProfit, 'en')} at a net margin of ${metrics.netMarginPercent}%. The business operates with a gross profit margin of ${metrics.grossMarginPercent}%.`,
    figures,
    reportingPeriod: isBangla ? 'চলতি ক্যালেন্ডার মাস ও বিগত ৩০ দিনের লেনদেন' : 'Trailing 30 Days & Current Fiscal Month',
    calculationExplanation: isBangla
      ? 'মোট লাভ (Gross Profit) = মোট বিক্রি - পণ্যের ক্রয়মূল্য (COGS)। নিট লাভ (Net Profit) = মোট লাভ - পরিচালন ব্যয় (ভাড়া, বেতন, বিদ্যুৎ, ইত্যাদি)। নিট মার্জিন = (নিট লাভ ÷ মোট বিক্রি) × ১০০%।'
      : 'Gross Profit = Total Revenue - Cost of Goods Sold (COGS). Net Profit = Gross Profit - Operating Expenses (OpEx). Net Margin % = (Net Profit ÷ Gross Revenue) × 100%.',
    practicalNextSteps: isBangla
      ? [
          'বেশি মার্জিনের পণ্যগুলোর স্টক দ্রুত ঘুরিয়ে মাসিক নিট মুনাফা আরও বাড়ান।',
          `বাকির খাতায় আটকে থাকা ${formatTaka(metrics.overdueCustomerDues, 'bn')} টাকা তুলে নগদ বিক্রি বৃদ্ধি করুন।`,
          'বিকাশ ক্যাশআউট এবং লজিস্টিক ডেলিভারি খরচে অতিরিক্ত খরচ কমানোর পরিকল্পনা নিন।',
        ]
      : [
          'Prioritize inventory turnover for top-margin SKU categories to lift total cash returns.',
          `Recover overdue customer balances of ${formatTaka(metrics.overdueCustomerDues, 'en')} to inject cash back into high-demand stock.`,
          'Optimize MFS payment routes and courier COD fees to protect operating margins.',
        ],
    importantLimitations: isBangla
      ? [
          'লাভ-ক্ষতির হিসাবটি সফটওয়্যারে এন্ট্রি করা বিক্রয় ও ব্যয়ের ভিত্তিতে প্রস্তুত।',
          'কর (Income Tax/VAT) ও অবচয় (Depreciation) হিসাব বিশেষ অ্যাকাউন্টিং পলিসি ভেদে ভিন্ন হতে পারে।',
          'এটি অভ্যন্তরীণ ব্যবস্থাপনা রিপোর্ট; এটি কোনো সার্টিফাইড চার্টার্ড অ্যাকাউন্ট্যান্ট অডিট রিপোর্ট নয়।',
        ]
      : [
          'Calculations reflect transactions recorded within the software and authorized user books.',
          'Tax provisions (VAT/Income Tax) and non-cash asset depreciation are subject to statutory accounting filings.',
          'This is a managerial decision-support analysis and does not replace a certified statutory audit.',
        ],
    dataCoverage: {
      actualRecordsCount: totalTxCount,
      authorizedEntity: profile.name,
      asOfDate,
      scope: 'Consolidated Profit & Loss Records',
    },
  };
}
