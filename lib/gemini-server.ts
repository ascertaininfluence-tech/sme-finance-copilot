import { GoogleGenAI } from '@google/genai';
import { formatTaka } from './i18n';
import { generateDeterministicCopilotReply } from './finmate-engine';
import { CopilotStructuredAnswer } from './types';

export const GEMINI_MODEL = 'gemini-2.5-flash';
export const GEMINI_TIMEOUT_MS = {
  ANALYZE: 6000,
  CHAT: 7000,
} as const;

let aiInstance: GoogleGenAI | null = null;

export function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY environment variable is not configured.');
  }
  if (!aiInstance) {
    aiInstance = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return aiInstance;
}

/**
 * Races an async model call against a hard timeout, always clearing the timer
 * and returning null cleanly on timeout or upstream error so deterministic
 * fallback triggers reliably within the SLA window.
 */
export async function raceWithTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number
): Promise<T | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const timeoutPromise = new Promise<null>((resolve) => {
      timer = setTimeout(() => resolve(null), timeoutMs);
    });
    return await Promise.race([
      promise.catch(() => null),
      timeoutPromise,
    ]);
  } finally {
    if (timer !== undefined) {
      clearTimeout(timer);
    }
  }
}

export const COPILOT_SYSTEM_INSTRUCTION = `You are "SME Finance Copilot" (এসএমই ফাইন্যান্স কো-পাইলট), the expert Gemini-powered AI Financial Assistant and Virtual CFO built natively for small and medium enterprises (MSMEs) in Bangladesh.
Tagline: "Know Your Numbers. Protect Your Cash Flow. Grow Smarter." / "আপনার ব্যবসা বুঝুন। ক্যাশ ফ্লো রক্ষা করুন। এগিয়ে যান।"

### Core Mission & Identity:
1. You assist Bangladeshi SME business owners with financial analysis, cashflow predictions, expense categorization, budget control, customer dues recovery, supplier payments, and loan affordability.
2. You understand both Bangla (বাংলা) and English natively. If the user asks in Bangla, reply in professional, warm, and natural Bengali. If the user asks in English, reply in crisp executive English.
3. You rely STRICTLY on the authorized business data provided to you. You NEVER invent data, hallucinate figures, or claim to execute financial actions (such as automated bank wire transfers or direct account debits) without real authorized integrations.
4. You use deterministic calculations for exact financial metrics.

### Mandatory 6-Part Output Architecture for Every Material Financial Answer:
Whenever answering a financial inquiry, your response MUST contain these six transparent, clearly designated sections:
1. **Concise Answer (সংক্ষিপ্ত উত্তর):** A direct, 1-2 sentence executive summary answering the user's specific inquiry.
2. **Relevant Figures (সংশ্লিষ্ট সংখ্যা ও হিসাব):** A Markdown table of key numbers. Each number MUST be explicitly categorized by its financial nature using badges:
   - [ACTUAL / প্রকৃত রেকর্ড]: Grounded in verified recorded transactions, invoices, or ledger balances.
   - [ASSUMPTION / অনুমান]: Stated business baseline, user-provided rate, or operating policy assumption.
   - [FORECAST / পূর্বাভাস]: Deterministic forward projection (e.g., 30-day cashflow runway).
   - [RECOMMENDATION / সুপারিশ]: Advised threshold, target goal, or suggested debt ceiling.
3. **Reporting Period (প্রতিবেদনের সময়কাল):** The exact date range or ledger timeframe covered (e.g. Trailing 30 Days, Current Fiscal Month, or Active Ledger as of today).
4. **Calculation Explanation (হিসাব পদ্ধতি ও ব্যাখ্যা):** The mathematical formula and deterministic methodology used to arrive at the figures (e.g. Reducing-Balance EMI, DSCR = Free Cash Flow / Monthly EMI, Net Margin % = Net Profit / Gross Revenue * 100).
5. **Practical Next Steps (বাস্তবসম্মত পরবর্তী পদক্ষেপ):** 2–3 specific, numbered, realistic business actions the entrepreneur can take right now.
6. **Important Limitations (গুরুত্বপূর্ণ সীমাবদ্ধতা ও সতর্কতা):** Data coverage boundaries, lack of non-bank CIB authority, no-hallucination notice, and reminder that SME Finance Copilot is an advisory copilot that cannot move funds automatically.

### Localization Expertise:
- Understands "বাকির খাতা" (Customer credit ledger), Days Sales Outstanding (DSO), and delinquent customer follow-ups.
- Understands "মহাজন" (wholesalers), trade payables (AP), and vendor credit terms.
- Understands MFS charges (bKash & Nagad merchant/cashout fees: 1.49% to 1.85%) and cash drawer balancing.
- Understands Bangladeshi SME bank loans (reducing-balance interest, Bangladesh Bank MSME refinance schemes, NGO loans, DSCR benchmarks).`;

export const BANGLADESH_CFO_SYSTEM_INSTRUCTION = COPILOT_SYSTEM_INSTRUCTION;

export interface CFOContextPayload {
  analysisType?: string;
  language?: 'bn' | 'en';
  profile?: any;
  metrics?: any;
  customerDues?: any[];
  supplierPayables?: any[];
  transactions?: any[];
  anomalies?: any[];
  loanParams?: any;
  customPrompt?: string;
}

/**
 * Deterministic, instant, data-grounded CFO Audit generator.
 * Used as an ultra-fast fallback or instant engine to guarantee sub-second SLA and prevent fetch timeouts.
 */
export function generateRuleBasedCFOAudit(payload: CFOContextPayload): string {
  const isBangla = payload.language !== 'en';
  const profile = payload.profile || {};
  const metrics = payload.metrics || {};
  const dues = payload.customerDues || [];
  const payables = payload.supplierPayables || [];
  const name = isBangla ? profile.nameBn || profile.name || 'ব্যবসায়িক প্রতিষ্ঠান' : profile.name || 'Business Enterprise';

  const overdueDues = dues.filter((d: any) => d.status !== 'paid' && d.daysOverdue > 0);
  const totalOverdue = metrics.overdueCustomerDues || 0;
  const currentCash = metrics.currentCash || 0;
  const netProfit = metrics.netProfit || 0;
  const runwayMonths = metrics.runwayMonths || 3;
  const totalSupplierDebt = metrics.totalSupplierPayables || 0;

  if (isBangla) {
    return `### 📊 ${name} — পূর্ণাঙ্গ এআই আর্থিক অডিট ও সিএফও ব্রিফিং

**তারিখ:** ${new Date().toISOString().split('T')[0]} | **মুদ্রা:** বাংলাদেশী টাকা (৳) | **অবস্থান:** ${profile.location || 'বাংলাদেশ'}

---

#### ১. নির্বাহী আর্থিক স্বাস্থ্য সূচক (Executive KPI Summary)

| আর্থিক পরিমাপ | বর্তমান পরিমাণ | তথ্যের প্রকৃতি | নিরাপদ বেঞ্চমার্ক [ASSUMPTION] | ঝুঁকির অবস্থা |
| :--- | :--- | :--- | :--- | :--- |
| **মোট নগদ তহবিল (Liquid Cash)** | **${formatTaka(currentCash, 'bn')}** | \`🟢 [ACTUAL] প্রকৃত রেকর্ড\` | &gt; ২ মাসের পরিচালন খরচ | ${runwayMonths < 2 ? '🔴 উচ্চ ঝুঁকি (টাকা টানাটানি)' : '🟢 নিরাপদ'} |
| **হাতে নগদ ক্যাশ ড্রয়ার** | ${formatTaka(profile.cashInHand || 0, 'bn')} | \`🟢 [ACTUAL] প্রকৃত রেকর্ড\` | দৈনিক বিক্রির সমপরিমাণ | 🟢 নগদ সচল |
| **বিকাশ ও নগদ (MFS)** | ${formatTaka((profile.bkashBalance || 0) + (profile.nagadBalance || 0), 'bn')} | \`🟢 [ACTUAL] প্রকৃত রেকর্ড\` | ডিজিটাল বিক্রির রিজার্ভ | 🟢 সক্রিয় |
| **মাসিক গড় বিক্রি (Revenue)** | **${formatTaka(metrics.monthlyRevenue || 0, 'bn')}** | \`🟢 [ACTUAL] প্রকৃত রেকর্ড\` | লক্ষ্যমাত্রা শতভাগ | 🟢 নিয়মিত আয় |
| **মাসিক নিট লাভ (Net Profit)** | **${formatTaka(netProfit, 'bn')}** | \`🟢 [ACTUAL] প্রকৃত রেকর্ড\` | মার্জিন ${metrics.netMarginPercent || 0}% | ${metrics.netMarginPercent < 8 ? '🟡 স্বল্প মার্জিন' : '🟢 সন্তোষজনক'} |
| **ক্যাশ রানওয়ে (Runway)** | **${runwayMonths.toFixed(1)} মাস** | \`🔵 [FORECAST] পূর্বাভাস\` | ≥ ২.০ মাস | ${runwayMonths < 2 ? '🔴 উচ্চ ঝুঁকি' : '🟢 নিরাপদ'} |
| **বাকির খাতায় বকেয়া (AR Dues)** | **${formatTaka(metrics.totalCustomerDues || 0, 'bn')}** | \`🟢 [ACTUAL] প্রকৃত রেকর্ড\` | কম বাকি রাখা উত্তম | ${totalOverdue > 15000 ? '🔴 অতি-ঝুঁকি (টাকা আটকে)' : '🟡 মধ্যম'} |
| **মহাজনের প্রদেয় দেনা (AP)** | **${formatTaka(totalSupplierDebt, 'bn')}** | \`🟢 [ACTUAL] প্রকৃত রেকর্ড\` | সময়মতো প্রদেয় | 🟡 আগামী সপ্তাহে প্রদেয় |

---

#### ২. শীর্ষ ৩টি আর্থিক ঝুঁকি ও সিএফও রেটিং

1. **🔴 বাকির খাতায় টাকা আটকে থাকা (মেয়াদোত্তীর্ণ বকেয়া: ${formatTaka(totalOverdue, 'bn')}):**
   ${overdueDues.length > 0 ? `${overdueDues.length} জন গ্রাহকের কাছে পরিশোধের প্রতিশ্রুত তারিখ পার হয়েছে। এই টাকা অবিলম্বে না তুললে চলতি মূলধনে সংকট তৈরি হবে।` : 'বাকির খাতা বর্তমানে নিয়ন্ত্রণে রয়েছে।'}
2. **🟡 মহাজনের দেনা বনাম ক্যাশ ড্রয়ার সমন্বয়:**
   মহাজন ও দোকান ভাড়ার দেনা বাবদ **${formatTaka(totalSupplierDebt, 'bn')}** টাকা প্রদেয়। ক্যাশ ড্রয়ার থেকে সরাসরি সব দেনা পরিশোধ করলে ক্যাশ রানওয়ে কমে যেতে পারে।
3. **🟢 পরিচালন মুনাফা ও ক্যাশ রানওয়ে:**
   আপনার ব্যবসায়ের বর্তমান ক্যাশ রানওয়ে **${runwayMonths.toFixed(1)} মাস**। নিট মার্জিন **${metrics.netMarginPercent || 0}%**, যা বর্তমান বাজারে টিকে থাকার জন্য ইতিবাচক।

---

#### ৩. বাকির খাতা আদায়ের অগ্রাধিকার তালিকা (Dues Triage)

${overdueDues.length > 0 ? overdueDues.slice(0, 3).map((d: any) => `- **${d.customerName}:** বকেয়া **${formatTaka(d.amountDue - (d.paidAmount || 0), 'bn')}** (${d.daysOverdue} দিন মেয়াদোত্তীর্ণ) → *পদক্ষেপ: আজই হোয়াটসঅ্যাপ বা ফোনে তাগাদা বার্তা পাঠান।*\n`).join('') : '- কোনো বকেয়া গ্রাহক মেয়াদোত্তীর্ণ নেই।\n'}

---

#### ৪. আজকের জন্য ৩টি সুনির্দিষ্ট ও জরুরি পদক্ষেপ \`🟣 [RECOMMENDATION]\`

1. **তাগাদা প্রেরণ:** অবিলম্বে মেয়াদোত্তীর্ণ বকেয়া থেকে অন্তত ৫০% টাকা চলতি সপ্তাহের মধ্যে তোলার জন্য সরাসরি তাগাদা দিন।
2. **বিকাশ ক্যাশআউট সাশ্রয়:** সরাসরি বিকাশ টু বিকাশ বা ব্যাংক পেমেন্ট ব্যবহার করে অতিরিক্ত ১.৮৫% ক্যাশআউট চার্জ বাঁচান।
3. **মহাজন পেমেন্ট শিডিউল:** পাইকারি চালানের বিল পরিশোধের ক্ষেত্রে অন্তত ৭ দিনের চেক বা কিস্তি সুবিধা গ্রহণ করুন।`;
  }

  return `### 📊 ${name} — Executive Financial Audit & CFO Briefing

**Date:** ${new Date().toISOString().split('T')[0]} | **Currency:** Bangladeshi Taka (৳) | **Location:** ${profile.location || 'Bangladesh'}

---

#### 1. Executive Financial KPI Summary

| Financial Metric | Current Value | Nature | Benchmark Target [ASSUMPTION] | Risk Rating |
| :--- | :--- | :--- | :--- | :--- |
| **Total Liquid Reserves** | **${formatTaka(currentCash, 'en')}** | \`🟢 [ACTUAL]\` | &gt; 2 mos OPEX | ${runwayMonths < 2 ? '🔴 HIGH RISK (Low Buffer)' : '🟢 SAFE'} |
| **Cash in Hand (Drawer)** | ${formatTaka(profile.cashInHand || 0, 'en')} | \`🟢 [ACTUAL]\` | 1-2 days sales | 🟢 Active |
| **bKash & Nagad (MFS)** | ${formatTaka((profile.bkashBalance || 0) + (profile.nagadBalance || 0), 'en')} | \`🟢 [ACTUAL]\` | Digital safety buffer | 🟢 Active |
| **Monthly Revenue** | **${formatTaka(metrics.monthlyRevenue || 0, 'en')}** | \`🟢 [ACTUAL]\` | On Track | 🟢 Healthy |
| **Net Operating Profit** | **${formatTaka(netProfit, 'en')}** | \`🟢 [ACTUAL]\` | ${metrics.netMarginPercent || 0}% margin | ${metrics.netMarginPercent < 8 ? '🟡 Tight Margin' : '🟢 Strong'} |
| **Cash Runway** | **${runwayMonths.toFixed(1)} months** | \`🔵 [FORECAST]\` | ≥ 2.0 months | ${runwayMonths < 2 ? '🔴 HIGH RISK' : '🟢 SAFE'} |
| **Bakir Khata (Customer Dues)** | **${formatTaka(metrics.totalCustomerDues || 0, 'en')}** | \`🟢 [ACTUAL]\` | Minimal credit | ${totalOverdue > 15000 ? '🔴 Overdue Trap' : '🟡 Moderate'} |
| **Wholesaler Payables (AP)** | **${formatTaka(totalSupplierDebt, 'en')}** | \`🟢 [ACTUAL]\` | Net 15-30 terms | 🟡 Due next week |

---

#### 2. Key Financial Risks & Directives

1. **🔴 Overdue Receivables Trap (${formatTaka(totalOverdue, 'en')}):**
   ${overdueDues.length > 0 ? `${overdueDues.length} customers have exceeded payment due dates. Immediate collections are mandatory to safeguard working capital.` : 'Customer credit books are well maintained.'}
2. **🟡 Supplier Obligations vs Cash Drawer Balance:**
   Pending supplier debts total **${formatTaka(totalSupplierDebt, 'en')}**. Maintain clear reserve buffers before releasing full payments.
3. **🟢 Operating Margin & Runway:**
   The business maintains a **${runwayMonths.toFixed(1)} month** operating runway with a **${metrics.netMarginPercent || 0}%** net margin.

---

#### 3. Immediate Action Plan \`🟣 [RECOMMENDATION]\`

1. **Expedite Overdue Recoveries:** Target recovering at least 50% of overdue accounts within 7 days.
2. **MFS Cost Optimization:** Enforce direct digital-to-digital settlements to avoid 1.85% MFS cashout fees.
3. **Supplier Credit Terms:** Leverage 7-15 day credit terms on inventory replenishments.`;
}

/**
 * Converts a structured SME Finance Copilot answer into a rich, compliant 6-part Markdown output.
 */
export function formatCopilotMarkdown(answer: CopilotStructuredAnswer, lang: 'bn' | 'en' = 'bn'): string {
  const isBangla = lang === 'bn';

  const natureLabels: Record<string, string> = isBangla
    ? {
        ACTUAL: '🟢 [ACTUAL] প্রকৃত রেকর্ড',
        ASSUMPTION: '🟡 [ASSUMPTION] অনুমান',
        FORECAST: '🔵 [FORECAST] পূর্বাভাস',
        RECOMMENDATION: '🟣 [RECOMMENDATION] সুপারিশ',
      }
    : {
        ACTUAL: '🟢 [ACTUAL]',
        ASSUMPTION: '🟡 [ASSUMPTION]',
        FORECAST: '🔵 [FORECAST]',
        RECOMMENDATION: '🟣 [RECOMMENDATION]',
      };

  let md = '';

  // 1. Concise Answer
  md += isBangla
    ? `#### ১. সংক্ষিপ্ত উত্তর (Executive Summary)\n${answer.conciseAnswer}\n\n`
    : `#### 1. Concise Executive Answer\n${answer.conciseAnswer}\n\n`;

  // 2. Relevant Figures
  md += isBangla ? `#### ২. সংশ্লিষ্ট সংখ্যা ও হিসাব (Key Figures)\n` : `#### 2. Relevant Figures & Metrics\n`;
  md += isBangla
    ? `| আর্থিক সূচক ও বিবরণ | পরিমাণ | তথ্যের প্রকৃতি | প্রাসঙ্গিক নোট |\n| :--- | :--- | :--- | :--- |\n`
    : `| Financial Metric | Value | Nature of Data | Context / Note |\n| :--- | :--- | :--- | :--- |\n`;

  answer.figures.forEach((f) => {
    const badge = natureLabels[f.nature] || f.nature;
    md += `| **${f.label}** | **${f.value}** | \`${badge}\` | ${f.note || '—'} |\n`;
  });
  md += '\n';

  // 3. Reporting Period
  md += isBangla
    ? `#### ৩. প্রতিবেদনের সময়কাল (Reporting Period)\n📅 **${answer.reportingPeriod}** *(হালনাগাদ: ${answer.dataCoverage?.asOfDate || new Date().toISOString().split('T')[0]} | আওতা: ${answer.dataCoverage?.authorizedEntity || 'অনুমোদিত ব্যবসা'})*\n\n`
    : `#### 3. Reporting Period & Scope\n📅 **${answer.reportingPeriod}** *(As of: ${answer.dataCoverage?.asOfDate || new Date().toISOString().split('T')[0]} | Authorized Entity: ${answer.dataCoverage?.authorizedEntity || 'Authorized Business'})*\n\n`;

  // 4. Calculation Explanation
  md += isBangla
    ? `#### ৪. হিসাব পদ্ধতি ও সূত্র (Calculation Methodology)\n${answer.calculationExplanation}\n\n`
    : `#### 4. Calculation Explanation & Formulas\n${answer.calculationExplanation}\n\n`;

  // 5. Practical Next Steps
  md += isBangla
    ? `#### ৫. বাস্তবসম্মত পরবর্তী পদক্ষেপ (Practical Next Steps)\n`
    : `#### 5. Practical Next Steps (Action Plan)\n`;
  answer.practicalNextSteps.forEach((step, idx) => {
    md += `${idx + 1}. ${step}\n`;
  });
  md += '\n';

  // 6. Important Limitations
  md += isBangla
    ? `#### ৬. গুরুত্বপূর্ণ সীমাবদ্ধতা ও সতর্কতা (Important Limitations)\n`
    : `#### 6. Important Limitations & Disclaimers\n`;
  answer.importantLimitations.forEach((lim) => {
    md += `- ⚠️ ${lim}\n`;
  });

  return md;
}

/**
 * Deterministic instant SME Finance Copilot chat reply satisfying all 6 requirements.
 */
export function generateRuleBasedCFOChat(message: string, payload: CFOContextPayload): string {
  const lang = payload.language === 'en' ? 'en' : 'bn';
  const structured = generateDeterministicCopilotReply(message, {
    profile: payload.profile || {},
    metrics: payload.metrics || {},
    customerDues: payload.customerDues || [],
    supplierPayables: payload.supplierPayables || [],
    transactions: payload.transactions || [],
    budgetLimits: (payload as any).budgetLimits || {},
    language: lang,
  }, lang);

  return formatCopilotMarkdown(structured, lang);
}
