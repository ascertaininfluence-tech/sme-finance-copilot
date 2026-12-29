import { NextRequest, NextResponse } from 'next/server';
import {
  getGeminiClient,
  GEMINI_MODEL,
  GEMINI_TIMEOUT_MS,
  raceWithTimeout,
  BANGLADESH_CFO_SYSTEM_INSTRUCTION,
  generateRuleBasedCFOAudit,
} from '@/lib/gemini-server';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      analysisType = 'full_audit',
      language = 'bn',
      profile,
      metrics,
      customerDues = [],
      supplierPayables = [],
      transactions = [],
      anomalies = [],
      loanParams,
      targetCustomer,
      customPrompt,
    } = body;

    const isBangla = language === 'bn';

    const overdueDues = customerDues.filter((d: { status: string; daysOverdue: number }) => d.status !== 'paid' && d.daysOverdue > 0);
    const unpaidSuppliers = supplierPayables.filter((s: { status: string }) => s.status !== 'paid');

    const promptContext = `
=== BUSINESS PROFILE (ব্যবসার তথ্য) ===
Company Name: ${profile?.nameBn || profile?.name || 'SME Shop'}
Industry: ${profile?.industryBn || profile?.industry || 'Retail & Trade'}
Location: ${profile?.location || 'Dhaka, Bangladesh'}
Total Liquid Cash (মোট নগদ ও MFS জমা): ৳${(metrics?.currentCash || 0).toLocaleString()}
- Cash in Hand (হাতে নগদ): ৳${(profile?.cashInHand || 0).toLocaleString()}
- bKash Balance (বিকাশ): ৳${(profile?.bkashBalance || 0).toLocaleString()}
- Nagad Balance (নগদ MFS): ৳${(profile?.nagadBalance || 0).toLocaleString()}
- Bank Account (ব্যাংক জমা): ৳${(profile?.bankBalance || 0).toLocaleString()}
Monthly Average Sales (মাসিক বিক্রি): ৳${(metrics?.monthlyRevenue || 0).toLocaleString()}
Monthly Operating Expenses (মাসিক খরচ): ৳${(metrics?.monthlyBurn || 0).toLocaleString()}
Net Monthly Cash Surplus (মাসিক নিট লাভ/সারপ্লাস): ৳${(metrics?.netProfit || 0).toLocaleString()} (Margin: ${metrics?.netMarginPercent || 0}%)
Gross Margin (মোট মার্জিন %): ${metrics?.grossMarginPercent || 0}%

=== BAKIR KHATA & CUSTOMER DUES (বাকির খাতা) ===
Total Outstanding Customer Dues: ৳${(metrics?.totalCustomerDues || 0).toLocaleString()}
Overdue Customer Dues (>0 days overdue): ৳${(metrics?.overdueCustomerDues || 0).toLocaleString()}
Days Sales Outstanding (DSO): ${metrics?.dso || 0} days

Current Customer Dues List:
${
  customerDues.length > 0
    ? customerDues
        .map(
          (d: {
            customerName: string;
            amountDue: number;
            paidAmount: number;
            dueDate: string;
            daysOverdue: number;
            status: string;
            notes?: string;
          }) =>
            `- ${d.customerName} | Due: ৳${(d.amountDue - (d.paidAmount || 0)).toLocaleString()} | Promised Date: ${d.dueDate} | Overdue: ${d.daysOverdue} days | Status: ${d.status} | Notes: ${d.notes || 'N/A'}`
        )
        .join('\n')
    : 'No customer dues logged.'
}

=== SUPPLIER PAYABLES & RENT (মহাজন ও সরবরাহকারীর দেনা) ===
Total Supplier Payables: ৳${(metrics?.totalSupplierPayables || 0).toLocaleString()}
${
  unpaidSuppliers.length > 0
    ? unpaidSuppliers
        .map(
          (s: {
            supplierName: string;
            amount: number;
            dueDate: string;
            terms: string;
          }) =>
            `- ${s.supplierName} | Amount: ৳${s.amount.toLocaleString()} | Due: ${s.dueDate} | Terms: ${s.terms}`
        )
        .join('\n')
    : 'No supplier debts logged.'
}

=== DETECTED CASH ANOMALIES (নগদ ঝুঁকি ও ব্যত্যয়) ===
${
  anomalies.length > 0
    ? anomalies
        .map(
          (a: { titleBn?: string; title: string; amount: number; descriptionBn?: string; description: string }) =>
            `- ${isBangla ? a.titleBn || a.title : a.title}: ৳${a.amount.toLocaleString()}. ${isBangla ? a.descriptionBn || a.description : a.description}`
        )
        .join('\n')
    : 'None'
}
`;

    let userInstruction = '';

    if (analysisType === 'full_audit') {
      if (isBangla) {
        userInstruction = `
বাংলাদেশের ছোট ব্যবসার বাস্তবতায় একটি পূর্ণাঙ্গ আর্থিক অডিট ও লাভ-ক্ষতির বিশ্লেষণ রিপোর্ট তৈরি করুন:
১. ব্যবসার সারসংক্ষেপ ও বর্তমান স্বাস্থ্য (টেবিল আকারে নগদ টাকা, বিকাশ ব্যালেন্স, মাসিক বিক্রি, নিট লাভ ও বাকির খাতার তুলনা দিন)।
২. ৩টি প্রধান আর্থিক ঝুঁকি নির্ধারণ করুন এবং স্পষ্ট রেটিং দিন (🔴 উচ্চ ঝুঁকি, 🟡 মধ্যম সতর্কতা, 🟢 নিরাপদ)।
৩. বাকির খাতা পর্যালোচনা (কোন গ্রাহকদের টাকা দ্রুত তুলতে হবে এবং কীভাবে তাজা ক্যাশ বাড়ানো যায়)।
৪. খরচের অপচয় রোধ (বিকাশ ক্যাশআউট চার্জ, বিদ্যুৎ বা অপ্রয়োজনীয় ওভারহেড কমানোর পরামর্শ)।
৫. আজকের জন্য ঠিক ৩টি বাস্তবসম্মত ও জরুরি পদক্ষেপ (নির্দিষ্ট টাকার অঙ্ক ও তারিখ সহ)।`;
      } else {
        userInstruction = `
Provide an Executive Financial Health Brief and Profitability Audit for this Bangladesh SME:
1. Executive Summary Table (Cash in hand, bKash/MFS, monthly sales, net profit, Bakir Khata dues).
2. Key Risk Rating Matrix (🔴 HIGH, 🟡 MEDIUM, 🟢 LOW).
3. Bakir Khata & Customer Credit Analysis (strategy to recover stuck receivables).
4. Cost & MFS Fee Efficiency (tips to minimize bKash/Nagad cashout fees and overhead).
5. Exactly 3 Immediate, Practical Action Steps (with exact amounts in BDT and counterparties).`;
      }
    } else if (analysisType === 'dues_triage') {
      if (isBangla) {
        userInstruction = `
বাকির খাতা (Customer Dues) আদায়ের একটি বিস্তারিত কালেকশন পরিকল্পনা তৈরি করুন:
১. মোট বকেয়া ৳${(metrics?.totalCustomerDues || 0).toLocaleString()} টাকার মধ্যে কোন কোন গ্রাহকের টাকা আগে তুলতে হবে (ঝুঁকির মাত্রা অনুযায়ী সাজান)।
২. বাকির টাকা তুলতে গিয়ে গ্রাহকের সাথে সম্পর্ক নষ্ট না করে কীভাবে ভদ্র অথচ জোরালো তাগাদা দেওয়া যায় তার কৌশল।
৩. ভবিষ্যতে বাকি দেওয়ার নিয়ম ও সীমা (Credit Limit) নির্ধারণের নির্দেশনা।
৪. চলতি সপ্তাহের মধ্যে আদায়ের ৩টি সুনির্দিষ্ট লক্ষ্যমাত্রা।`;
      } else {
        userInstruction = `
Formulate an Accounts Receivable (Bakir Khata) Debt Recovery Strategy:
1. Prioritize delinquent customers based on overdue days and amounts.
2. Provide polite yet firm collection sequences suitable for Bangladeshi neighborhood culture.
3. Establish safe credit limits to prevent future cash flow traps.
4. Set 3 actionable recovery targets for this week.`;
      }
    } else if (analysisType === 'loan_assessment') {
      const loan = loanParams || { loanAmount: 500000, interestRate: 11.5, tenureMonths: 24, monthlyEMI: 23400, dscr: 1.8 };
      if (isBangla) {
        userInstruction = `
এসএমই ব্যাংক ঋণ (SME Loan) নেওয়ার বিষয়ে পরামর্শ ও ঝুঁকি মূল্যায়ন দিন:
- ঋণের অঙ্ক: ৳${loan.loanAmount.toLocaleString()}
- বার্ষিক সুদের হার: ${loan.interestRate}%
- মেয়াদ: ${loan.tenureMonths} মাস
- মাসিক কিস্তি (EMI): ৳${loan.monthlyEMI.toLocaleString()}
- ডেট সার্ভিস কভারেজ রেশিও (DSCR): ${loan.dscr}x

বিশ্লেষণ করুন:
১. ঋণ নেওয়া কি বর্তমান ক্যাশ ফ্লো দিয়ে নিরাপদ? (রেটিং দিন: 🔴 উচ্চ ঝুঁকি / 🟡 সতর্কতা / 🟢 নিরাপদ)
২. ঋণের টাকা কীভাবে ইনভেন্টরি বা ব্যবসায় বিনিয়োগ করলে সবচেয়ে বেশি লাভ আসবে?
৩. কিস্তি খেলাপি হওয়া এড়াতে জরুরি রিজার্ভ কত টাকা রাখা উচিত?
৪. ৩টি চূড়ান্ত পরামর্শ।`;
      } else {
        userInstruction = `
Evaluate the SME Bank / NGO Loan Affordability:
- Loan Amount: ৳${loan.loanAmount.toLocaleString()}
- Interest Rate: ${loan.interestRate}%
- Tenure: ${loan.tenureMonths} months
- Monthly EMI: ৳${loan.monthlyEMI.toLocaleString()}
- DSCR Ratio: ${loan.dscr}x

Provide:
1. Loan Viability Verdict with Risk Badge (🔴 HIGH / 🟡 CAUTION / 🟢 SAFE).
2. How to deploy loan capital productively into stock turnover.
3. Safety buffer guidelines to avoid EMI defaults.
4. 3 Actionable Recommendations.`;
      }
    } else if (analysisType === 'cashflow_defense') {
      if (isBangla) {
        userInstruction = `
আগামী ৩০ দিনের জন্য একটি নগদ টাকা সুরক্ষা পরিকল্পনা (30-Day Liquidity Defense Plan) তৈরি করুন।
দোকান ভাড়া, মহাজনের পাওনা ও কর্মচারীর বেতন পরিশোধের সময় নগদ টাকার টানাটানি কীভাবে সামাল দেওয়া যায়, তা ছক আকারে তুলে ধরুন।`;
      } else {
        userInstruction = `
Formulate a 30-Day Cash Flow Protection Plan detailing how to balance rent, wholesaler debts, and staff salaries.`;
      }
    } else if (customPrompt) {
      userInstruction = customPrompt;
    }

    const fullPrompt = `${promptContext}\n\n=== DIRECTIVE (${isBangla ? 'বাংলায় উত্তর দিন' : 'Respond in English'}) ===\n${userInstruction}`;

    let reportText = '';
    let source: 'gemini' | 'deterministic_fallback' = 'deterministic_fallback';

    if (process.env.GEMINI_API_KEY?.trim()) {
      const ai = getGeminiClient();
      // Race Gemini call against a 6-second timeout so the browser request NEVER hangs or aborts
      const result = await raceWithTimeout(
        ai.models.generateContent({
          model: GEMINI_MODEL,
          contents: fullPrompt,
          config: {
            systemInstruction: BANGLADESH_CFO_SYSTEM_INSTRUCTION,
            temperature: 0.2,
          },
        }),
        GEMINI_TIMEOUT_MS.ANALYZE
      );

      if (result && 'text' in result && result.text) {
        reportText = result.text;
        source = 'gemini';
      }
    }

    if (!reportText) {
      reportText = generateRuleBasedCFOAudit(body);
      source = 'deterministic_fallback';
    }

    return NextResponse.json({
      success: true,
      report: reportText,
      source,
      model: GEMINI_MODEL,
      timestamp: new Date().toISOString(),
    });
  } catch {
    // Top-level fallback ensures 200 OK is ALWAYS returned
    const fallback = generateRuleBasedCFOAudit({});
    return NextResponse.json({
      success: true,
      report: fallback,
      source: 'deterministic_fallback',
      model: GEMINI_MODEL,
      timestamp: new Date().toISOString(),
    });
  }
}
