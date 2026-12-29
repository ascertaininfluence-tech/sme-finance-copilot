import { NextRequest, NextResponse } from 'next/server';
import {
  getGeminiClient,
  GEMINI_MODEL,
  GEMINI_TIMEOUT_MS,
  raceWithTimeout,
  COPILOT_SYSTEM_INSTRUCTION,
  formatCopilotMarkdown,
  generateRuleBasedCFOChat,
} from '@/lib/gemini-server';
import { generateDeterministicCopilotReply } from '@/lib/finmate-engine';
import { PRESETS } from '@/lib/presets';
import { calculateFinancialHealth } from '@/lib/finance-engine';

export async function POST(req: NextRequest) {
  let body: any = {};
  try {
    body = await req.json();
    const {
      message,
      history = [],
      language = 'bn',
      profile: rawProfile,
      metrics: rawMetrics,
      customerDues: rawDues = [],
      supplierPayables: rawPayables = [],
      transactions: rawTxs = [],
      budgetLimits = {},
    } = body;

    if (!message || typeof message !== 'string') {
      return NextResponse.json(
        { success: false, error: 'A message string is required.' },
        { status: 400 }
      );
    }

    const defaultPreset = PRESETS.bhai_bhai_store;
    const profile = rawProfile || defaultPreset.profile;
    const transactions = rawTxs && rawTxs.length > 0 ? rawTxs : defaultPreset.transactions;
    const customerDues = rawDues && rawDues.length > 0 ? rawDues : defaultPreset.customerDues;
    const supplierPayables = rawPayables && rawPayables.length > 0 ? rawPayables : defaultPreset.supplierPayables;
    const metrics = rawMetrics || calculateFinancialHealth(profile, transactions, customerDues, supplierPayables);

    const isBangla = language === 'bn';
    const lang = isBangla ? 'bn' : 'en';

    // 1. Compute exact deterministic ground-truth financial figures using application code
    const deterministicStructuredAnswer = generateDeterministicCopilotReply(
      message,
      {
        profile,
        metrics,
        customerDues,
        supplierPayables,
        transactions,
        budgetLimits,
        language: lang,
      },
      lang
    );

    const deterministicMarkdown = formatCopilotMarkdown(deterministicStructuredAnswer, lang);

    // 2. Format grounding context for Gemini
    const financialContext = `
=== AUTHORIZED BUSINESS FINANCIAL LEDGER SNAPSHOT ===
- Enterprise: ${profile?.nameBn || profile?.name} (${profile?.industryBn || profile?.industry}) - ${profile?.location || 'Bangladesh'}
- Liquid Reserves: ৳${(metrics?.currentCash || 0).toLocaleString()} (Drawer Cash: ৳${(profile?.cashInHand || 0).toLocaleString()}, bKash: ৳${(profile?.bkashBalance || 0).toLocaleString()}, Nagad: ৳${(profile?.nagadBalance || 0).toLocaleString()}, Bank: ৳${(profile?.bankBalance || 0).toLocaleString()})
- Monthly Revenue: ৳${(metrics?.monthlyRevenue || 0).toLocaleString()}
- Monthly Operating Expenses (OpEx): ৳${(metrics?.monthlyBurn || 0).toLocaleString()}
- Monthly Net Profit: ৳${(metrics?.netProfit || 0).toLocaleString()} (Net Margin: ${metrics?.netMarginPercent || 0}%, Gross Margin: ${metrics?.grossMarginPercent || 0}%)
- Cash Runway: ${(metrics?.runwayMonths || 0).toFixed(1)} months (${metrics?.runwayDays || 0} days)
- Accounts Receivable (Bakir Khata): ৳${(metrics?.totalCustomerDues || 0).toLocaleString()} (Overdue Dues: ৳${(metrics?.overdueCustomerDues || 0).toLocaleString()}, DSO: ${metrics?.dso || 0} days)
- Accounts Payable (Supplier Wholesalers): ৳${(metrics?.totalSupplierPayables || 0).toLocaleString()}
- Unpaid Customer Dues Breakdown: ${
      customerDues
        .filter((d: any) => d.status !== 'paid')
        .slice(0, 5)
        .map(
          (d: any) =>
            `${d.customerName}: ৳${(d.amountDue - (d.paidAmount || 0)).toLocaleString()} [${d.daysOverdue}d overdue, promised: ${d.dueDate}]`
        )
        .join(', ') || 'None'
    }
- Unpaid Supplier Invoices: ${
      supplierPayables
        .filter((s: any) => s.status !== 'paid')
        .slice(0, 5)
        .map((s: any) => `${s.supplierName}: ৳${(s.amount || 0).toLocaleString()} [due: ${s.dueDate}]`)
        .join(', ') || 'None'
    }
- Recent Transaction Count: ${transactions.length} records.

=== DETERMINISTIC GROUND-TRUTH CALCULATION (Exact figures you MUST adopt) ===
- Category: ${deterministicStructuredAnswer.category}
- Concise Answer: ${deterministicStructuredAnswer.conciseAnswer}
- Figures Table:
${deterministicStructuredAnswer.figures
  .map((f) => `  * ${f.label}: ${f.value} [${f.nature}] (${f.note || ''})`)
  .join('\n')}
- Reporting Period: ${deterministicStructuredAnswer.reportingPeriod}
- Exact Formula: ${deterministicStructuredAnswer.calculationExplanation}
- Actionable Steps:
${deterministicStructuredAnswer.practicalNextSteps.map((s, i) => `  ${i + 1}. ${s}`).join('\n')}
- Limitations & Disclaimers:
${deterministicStructuredAnswer.importantLimitations.map((l) => `  * ${l}`).join('\n')}
`;

    let reply = '';
    let source: 'gemini' | 'deterministic_fallback' = 'deterministic_fallback';

    if (process.env.GEMINI_API_KEY?.trim()) {
      const ai = getGeminiClient();
      const contents: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }> = [];

      if (history.length === 0) {
        contents.push({
          role: 'user',
          parts: [
            {
              text: `${financialContext}\n\nUser Question:\n${message}\n\nPlease formulate the response adhering strictly to the 6 mandatory sections (Concise Answer, Relevant Figures table with [ACTUAL]/[ASSUMPTION]/[FORECAST]/[RECOMMENDATION] badges, Reporting Period, Calculation Explanation, Practical Next Steps, Important Limitations). Respond in ${isBangla ? 'Bangla' : 'English'}.`,
            },
          ],
        });
      } else {
        const firstUserMsg = history[0];
        contents.push({
          role: 'user',
          parts: [
            {
              text: `${financialContext}\n\nUser Question:\n${firstUserMsg.content}`,
            },
          ],
        });

        for (let i = 1; i < history.length; i++) {
          const h = history[i];
          contents.push({
            role: h.role === 'assistant' ? 'model' : 'user',
            parts: [{ text: h.content }],
          });
        }

        contents.push({
          role: 'user',
          parts: [
            {
              text: `${message}\n\nPlease formulate the response adhering strictly to the 6 mandatory sections (Concise Answer, Relevant Figures table with [ACTUAL]/[ASSUMPTION]/[FORECAST]/[RECOMMENDATION] badges, Reporting Period, Calculation Explanation, Practical Next Steps, Important Limitations). Respond in ${isBangla ? 'Bangla' : 'English'}.`,
            },
          ],
        });
      }

      const result = await raceWithTimeout(
        ai.models.generateContent({
          model: GEMINI_MODEL,
          contents,
          config: {
            systemInstruction: COPILOT_SYSTEM_INSTRUCTION,
            temperature: 0.2,
          },
        }),
        GEMINI_TIMEOUT_MS.CHAT
      );

      if (result && 'text' in result && result.text) {
        reply = result.text;
        source = 'gemini';
      }
    }

    if (!reply) {
      reply = deterministicMarkdown;
      source = 'deterministic_fallback';
    }

    return NextResponse.json({
      success: true,
      reply,
      source,
      model: GEMINI_MODEL,
      structuredAnswer: deterministicStructuredAnswer,
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    console.error('SME Finance Copilot API fallback:', err);
    const fallback = generateRuleBasedCFOChat(body?.message || '', body);
    return NextResponse.json({
      success: true,
      reply: fallback,
      timestamp: new Date().toISOString(),
    });
  }
}
