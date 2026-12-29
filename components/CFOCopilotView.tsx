'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  BusinessProfile,
  FinancialHealthMetrics,
  CustomerDue,
  SupplierPayable,
  Transaction,
  ChatMessage,
  CopilotStructuredAnswer,
} from '@/lib/types';
import { Language, DICTIONARY, formatTaka } from '@/lib/i18n';
import {
  Sparkles,
  Send,
  Copy,
  Check,
  Download,
  Trash2,
  RefreshCw,
  TrendingUp,
  AlertTriangle,
  FileSpreadsheet,
  Calendar,
  Layers,
  ArrowRight,
  ShieldAlert,
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import LegalDisclaimer from '@/components/LegalDisclaimer';

interface CFOCopilotViewProps {
  profile: BusinessProfile;
  metrics: FinancialHealthMetrics;
  customerDues: CustomerDue[];
  supplierPayables: SupplierPayable[];
  transactions: Transaction[];
  budgetLimits?: Record<string, number>;
  anomalies: any[];
  language: Language;
  initialPrompt?: string;
  initialAnalysisType?: string;
}

export function CFOCopilotView({
  profile,
  metrics,
  customerDues,
  supplierPayables,
  transactions,
  budgetLimits = {},
  anomalies,
  language,
  initialPrompt,
  initialAnalysisType,
}: CFOCopilotViewProps) {
  const isBangla = language === 'bn';
  const t = DICTIONARY[language];
  const fm = t.copilot;

  const [activeCategoryFilter, setActiveCategoryFilter] = useState<string>('all');
  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    {
      id: 'welcome-copilot',
      role: 'assistant',
      content: isBangla
        ? `#### ১. সংক্ষিপ্ত উত্তর (Executive Summary)
আসসালামু আলাইকুম! আমি **এসএমই ফাইন্যান্স কো-পাইলট (SME Finance Copilot)** — আপনার সার্বক্ষণিক এআই আর্থিক সহকারী ও ভার্চুয়াল সিএফও। **${profile.nameBn || profile.name}**-এর বর্তমান অনুমোদিত হিসাব খাতা ও লেনদেনের সার্বিক পর্যালোচনা সম্পন্ন করেছি।

#### ২. সংশ্লিষ্ট সংখ্যা ও হিসাব (Key Figures)
| আর্থিক সূচক ও বিবরণ | পরিমাণ | তথ্যের প্রকৃতি | প্রাসঙ্গিক নোট |
| :--- | :--- | :--- | :--- |
| **মোট তরল নগদ তহবিল** | **${formatTaka(metrics.currentCash, 'bn')}** | \`🟢 প্রকৃত রেকর্ড (Actual)\` | ক্যাশ ড্রয়ার, বিকাশ ও ব্যাংক জমা |
| **মাসিক গড় বিক্রি** | **${formatTaka(metrics.monthlyRevenue, 'bn')}** | \`🟢 প্রকৃত রেকর্ড (Actual)\` | অনুমোদিত বিক্রয় লেজার |
| **মাসিক নিট লাভ** | **${formatTaka(metrics.netProfit, 'bn')}** | \`🟢 প্রকৃত রেকর্ড (Actual)\` | নিট মার্জিন ${metrics.netMarginPercent}% |
| **ক্যাশ রানওয়ে সক্ষমতা** | **${metrics.runwayMonths.toFixed(1)} মাস (${metrics.runwayDays ?? Math.round(metrics.runwayMonths * 30)} দিন)** | \`🔵 পূর্বাভাস (Forecast)\` | বর্তমান পরিচালন ব্যয়ের ভিত্তিতে |
| **বাকির খাতায় পাওনা** | **${formatTaka(metrics.totalCustomerDues, 'bn')}** | \`🟢 প্রকৃত রেকর্ড (Actual)\` | মেয়াদোত্তীর্ণ: ${formatTaka(metrics.overdueCustomerDues, 'bn')} |
| **মহাজনের প্রদেয় দেনা** | **${formatTaka(metrics.totalSupplierPayables, 'bn')}** | \`🟢 প্রকৃত রেকর্ড (Actual)\` | সরবরাহকারীর অপরিশোধিত চালান |

#### ৩. প্রতিবেদনের সময়কাল (Reporting Period)
📅 **চলতি সক্রিয় লেজার ও বিগত ৩০ দিনের লেনদেন** *(হালনাগাদ: ${new Date().toISOString().split('T')[0]} | আওতা: ${profile.nameBn || profile.name})*

#### ৪. হিসাব পদ্ধতি ও সূত্র (Calculation Methodology)
নিট লাভ = মোট বিক্রি - (পণ্যের ক্রয়মূল্য + পরিচালন খরচ)। ক্যাশ রানওয়ে (দিন) = মোট তরল নগদ ÷ দৈনিক গড় ব্যয়। ডেট সার্ভিস কভারেজ রেশিও (DSCR) ও বাকির খাতার বয়স অনুপাত আন্তর্জাতিক ও বাংলাদেশ ব্যাংকের এসএমই নিয়মানুযায়ী নির্ধারিত।

#### ৫. বাস্তবসম্মত পরবর্তী পদক্ষেপ (Practical Next Steps)
1. বাকির খাতার মেয়াদোত্তীর্ণ **${formatTaka(metrics.overdueCustomerDues, 'bn')}** টাকা আদায়ের জন্য আজই শীর্ষ গ্রাহকদের সাথে ফোনে যোগাযোগ করুন।
2. মহাজনদের চালানের বিল পরিশোধের ক্ষেত্রে অন্তত ৭ দিনের কিস্তি সুবিধা গ্রহণ করে ক্যাশ ড্রয়ারে জরুরি বাফার রাখুন।
3. অতিরিক্ত বিকাশ ও নগদ ক্যাশআউট চার্জ (১.৮৫%) বাঁচাতে সরাসরি ডিজিটাল টু ডিজিটাল পেমেন্ট চ্যানেল ব্যবহার করুন।

#### ৬. গুরুত্বপূর্ণ সীমাবদ্ধতা ও সতর্কতা (Important Limitations)
- ⚠️ এসএমই ফাইন্যান্স কো-পাইলট কোনো ব্যাংকের অনুমোদনকারী কর্তৃপক্ষ নয় এবং এর মূল্যায়ন কোনো অফিশিয়াল বাংলাদেশ ব্যাংক সিআইবি (CIB) ক্রেডিট রিপোর্ট নয়।
- ⚠️ এসএমই ফাইন্যান্স কো-পাইলট সরাসরি আপনার ব্যাংক অ্যাকাউন্ট থেকে অর্থ স্থানান্তর বা উত্তোলন করতে পারে না।
- ⚠️ হিসাবসমূহ সম্পূর্ণভাবে সফটওয়্যারে এন্ট্রি করা অনুমোদিত হিসাবের ওপর নির্ভরশীল।`
        : `#### 1. Concise Executive Answer
Good day! I am **SME Finance Copilot**, your Gemini-powered AI Financial Assistant & Virtual CFO for **${profile.name}**. I have verified your active ledger, transactions, working capital balances, and credit registers.

#### 2. Relevant Figures & Metrics
| Financial Metric | Value | Nature of Data | Context / Note |
| :--- | :--- | :--- | :--- |
| **Total Liquid Reserves** | **${formatTaka(metrics.currentCash, 'en')}** | \`🟢 ACTUAL RECORD\` | Cash in hand, bKash & Bank |
| **Monthly Gross Revenue** | **${formatTaka(metrics.monthlyRevenue, 'en')}** | \`🟢 ACTUAL RECORD\` | Trailing 30-day recorded sales |
| **Monthly Net Profit** | **${formatTaka(metrics.netProfit, 'en')}** | \`🟢 ACTUAL RECORD\` | Net margin: ${metrics.netMarginPercent}% |
| **Cash Runway** | **${metrics.runwayMonths.toFixed(1)} Months (${metrics.runwayDays ?? Math.round(metrics.runwayMonths * 30)} Days)** | \`🔵 FORECAST\` | Runway under current burn rate |
| **Bakir Khata Receivables** | **${formatTaka(metrics.totalCustomerDues, 'en')}** | \`🟢 ACTUAL RECORD\` | Overdue: ${formatTaka(metrics.overdueCustomerDues, 'en')} |
| **Supplier Payables (AP)** | **${formatTaka(metrics.totalSupplierPayables, 'en')}** | \`🟢 ACTUAL RECORD\` | Active trade obligations |

#### 3. Reporting Period & Scope
📅 **Trailing 30-Day Ledger & Active Position** *(As of: ${new Date().toISOString().split('T')[0]} | Authorized Entity: ${profile.name})*

#### 4. Calculation Methodology & Formulas
Net Profit = Gross Revenue - (COGS + OpEx). Cash Runway = Liquid Cash ÷ Daily Operational Burn Rate. Receivables Aging and DSCR computed according to standard SME prudential benchmarks.

#### 5. Practical Next Steps (Action Plan)
1. Recover delinquent customer dues of **${formatTaka(metrics.overdueCustomerDues, 'en')}** to strengthen self-funded operating capital.
2. Negotiate 7-14 day credit terms with wholesale suppliers to preserve cash drawer liquidity.
3. Eliminate direct MFS cashout fees (1.85%) by switching to peer-to-peer digital vendor payouts.

#### 6. Important Limitations & Disclaimers
- ⚠️ SME Finance Copilot is an advisory system and does not constitute an official banking approval or Bangladesh Bank CIB credit rating.
- ⚠️ SME Finance Copilot cannot execute automated bank transfers or fund withdrawals on your behalf.
- ⚠️ All computations rely exclusively on authorized data logged in your business ledger.`,
      timestamp: isBangla ? 'স্বাগতম ব্রিফিং' : 'Initial Briefing',
    },
  ]);

  const [inputValue, setInputValue] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [lastPrompt, setLastPrompt] = useState<string>('');

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const lastTriggeredPromptRef = useRef<string | null>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isGenerating]);

  // Execute query against server-side SME Finance Copilot API
  const executeQuery = useCallback(
    async (text: string) => {
      if (!text.trim() || isGenerating) return;

      const userMsg: ChatMessage = {
        id: `user-${Date.now()}`,
        role: 'user',
        content: text.trim(),
        timestamp: new Date().toLocaleTimeString(),
      };

      setMessages((prev) => [...prev, userMsg]);
      setIsGenerating(true);
      setErrorText(null);
      setLastPrompt(text.trim());

      try {
        const historyPayload = messages.map((m) => ({
          role: m.role,
          content: m.content,
        }));

        const res = await fetch('/api/cfo/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: text.trim(),
            history: historyPayload,
            language,
            profile,
            metrics,
            customerDues,
            supplierPayables,
            transactions,
            budgetLimits,
          }),
        });

        const data = await res.json();

        if (data.success && data.reply) {
          const asstMsg: ChatMessage = {
            id: `asst-${Date.now()}`,
            role: 'assistant',
            content: data.reply,
            timestamp: new Date().toLocaleTimeString(),
            structuredData: data.structuredAnswer as CopilotStructuredAnswer,
          };
          setMessages((prev) => [...prev, asstMsg]);
        } else {
          setErrorText(data.error || (isBangla ? 'উত্তর পেতে সমস্যা হয়েছে।' : 'Failed to retrieve response.'));
        }
      } catch (err: any) {
        console.error('SME Finance Copilot fetch error:', err);
        setErrorText(
          isBangla
            ? 'সার্ভারের সাথে সংযোগে সাময়িক সমস্যা হয়েছে। অনুগ্রহ করে পুনরায় চেষ্টা করুন।'
            : 'Temporary connection failure with the SME Finance Copilot engine. Please retry.'
        );
      } finally {
        setIsGenerating(false);
      }
    },
    [isGenerating, messages, language, profile, metrics, customerDues, supplierPayables, transactions, budgetLimits, isBangla]
  );

  useEffect(() => {
    if (initialPrompt && initialPrompt !== lastTriggeredPromptRef.current) {
      lastTriggeredPromptRef.current = initialPrompt;
      executeQuery(initialPrompt);
    }
  }, [initialPrompt, executeQuery]);

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputValue.trim() || isGenerating) return;
    const q = inputValue;
    setInputValue('');
    executeQuery(q);
  };

  const handleCopy = (id: string, text: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    }
  };

  const downloadFullBrief = () => {
    const text = messages
      .map((m) => `## ${m.role === 'user' ? 'USER' : 'SME FINANCE COPILOT'} (${m.timestamp})\n\n${m.content}\n\n---\n`)
      .join('\n');
    const blob = new Blob([text], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `SME-Finance-Copilot-Brief-${profile.id || 'SME'}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleClearHistory = () => {
    setMessages([messages[0]]);
  };

  const filteredSuggestedQuestions = fm.suggestedQuestions.filter((q) => {
    if (activeCategoryFilter === 'all') return true;
    return q.category === activeCategoryFilter;
  });

  return (
    <div className="flex flex-col h-[82vh] rounded-2xl bg-slate-900/70 border border-slate-800 overflow-hidden font-sans shadow-2xl">
      {/* SME Finance Copilot Header */}
      <div className="px-5 py-3.5 border-b border-slate-800 bg-slate-950/80 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-500/20 to-teal-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400 shadow-inner">
            <Sparkles className="w-5 h-5 animate-pulse" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-base font-bold text-white tracking-tight">{fm.assistantName}</span>
              <span className="text-[10px] font-mono font-medium text-emerald-400 bg-emerald-950/60 px-2 py-0.5 rounded-full border border-emerald-800/60 flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
                {fm.badge}
              </span>
            </div>
            <p className="text-xs text-slate-400">{fm.subtitle}</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={downloadFullBrief}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-300 bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors border border-slate-700"
            title={fm.exportBrief}
          >
            <Download className="w-3.5 h-3.5 text-emerald-400" />
            <span className="hidden sm:inline">{fm.exportBrief}</span>
          </button>
          {messages.length > 1 && (
            <button
              onClick={handleClearHistory}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-400 hover:text-rose-300 hover:bg-rose-950/30 rounded-lg transition-colors border border-slate-800"
              title={fm.clearHistory}
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{fm.clearHistory}</span>
            </button>
          )}
        </div>
      </div>

      {/* Suggested Inquiries Toolbar with Category Chips */}
      <div className="px-5 py-2.5 bg-slate-950/50 border-b border-slate-800/80 flex flex-col gap-2">
        <div className="flex items-center justify-between text-xs text-slate-400">
          <span className="font-medium flex items-center gap-1.5">
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" />
            {fm.suggestedQuestionsTitle}
          </span>
          <div className="flex items-center gap-1 overflow-x-auto text-[11px]">
            <button
              onClick={() => setActiveCategoryFilter('all')}
              className={`px-2 py-0.5 rounded-md transition-colors ${
                activeCategoryFilter === 'all'
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-semibold'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {isBangla ? 'সকল' : 'All'}
            </button>
            {Object.entries(fm.categories).map(([catKey, label]) => (
              <button
                key={catKey}
                onClick={() => setActiveCategoryFilter(catKey)}
                className={`px-2 py-0.5 rounded-md transition-colors whitespace-nowrap ${
                  activeCategoryFilter === catKey
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-semibold'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs whitespace-nowrap no-scrollbar">
          {filteredSuggestedQuestions.map((q, idx) => (
            <button
              key={idx}
              onClick={() => executeQuery(q.query)}
              disabled={isGenerating}
              className="px-3 py-1.5 rounded-lg bg-slate-800/90 hover:bg-slate-700 text-slate-200 hover:text-emerald-300 border border-slate-700/80 hover:border-emerald-500/40 transition-all text-left flex items-center gap-1.5 shrink-0 group disabled:opacity-40"
            >
              <span>{q.label}</span>
              <ArrowRight className="w-3 h-3 text-slate-500 group-hover:text-emerald-400 group-hover:translate-x-0.5 transition-transform" />
            </button>
          ))}
        </div>
      </div>

      {/* Messages Stream */}
      <div className="flex-1 overflow-y-auto p-5 space-y-6">
        {messages.map((m) => {
          const isUser = m.role === 'user';
          return (
            <div key={m.id} className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}>
              <div className="flex items-center gap-2 mb-1.5 px-1 text-[11px] text-slate-400 font-mono">
                {isUser ? (
                  <span>{isBangla ? 'উদ্যোক্তা / ব্যবসায়ী' : 'Business Owner'}</span>
                ) : (
                  <span className="flex items-center gap-1 text-emerald-400 font-semibold">
                    <Sparkles className="w-3 h-3" />
                    <span>SME Finance Copilot</span>
                  </span>
                )}
                <span>·</span>
                <span>{m.timestamp}</span>
              </div>

              <div
                className={`max-w-4xl p-5 rounded-2xl text-sm leading-relaxed transition-all ${
                  isUser
                    ? 'bg-slate-800/95 text-white rounded-br-sm border border-slate-700 shadow-md'
                    : 'bg-slate-950 text-slate-200 rounded-bl-sm border border-slate-800/90 shadow-xl'
                }`}
              >
                {/* Standard Rich Markdown Rendering */}
                <div className="prose prose-invert prose-sm max-w-none text-slate-200 prose-headings:text-emerald-300 prose-headings:font-bold prose-headings:mt-4 prose-headings:mb-2 prose-table:my-3 prose-th:bg-slate-900/90 prose-th:text-slate-200 prose-td:text-slate-300 prose-code:text-emerald-300 prose-code:bg-slate-900 prose-code:px-1 prose-code:py-0.5 prose-code:rounded prose-strong:text-white">
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>{m.content}</ReactMarkdown>
                </div>

                {!isUser && (
                  <div className="mt-5 pt-3.5 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                    <span className="text-[11px] text-slate-500 flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                      {fm.groundedNote}
                    </span>
                    <button
                      onClick={() => handleCopy(m.id, m.content)}
                      className="flex items-center gap-1 text-slate-400 hover:text-white px-2 py-1 rounded bg-slate-900 hover:bg-slate-800 border border-slate-800 transition-colors"
                    >
                      {copiedId === m.id ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                          <span className="text-emerald-400 font-medium">{fm.copied}</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>{fm.copy}</span>
                        </>
                      )}
                    </button>
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {/* Loading Indicator */}
        {isGenerating && (
          <div className="flex items-center gap-3.5 p-4 rounded-xl bg-slate-950 border border-emerald-500/30 max-w-md shadow-lg">
            <div className="w-6 h-6 border-2 border-emerald-400 border-t-transparent rounded-full animate-spin shrink-0" />
            <div className="text-xs text-slate-300">
              <span className="font-semibold text-emerald-400 block mb-0.5">{fm.typingIndicator}</span>
              <span className="text-slate-400">
                {isBangla
                  ? 'অনুমোদিত লেনদেন, ক্যাশ ফ্লো, লাভ ও ঋণ সাশ্রয়িতা মেলানো হচ্ছে'
                  : 'Retrieving metrics, auditing cash flow, and verifying ledger balances'}
              </span>
            </div>
          </div>
        )}

        {/* Error State with Retry Button */}
        {errorText && (
          <div className="p-4 rounded-xl bg-rose-950/40 border border-rose-500/40 text-xs text-rose-200 flex items-center justify-between gap-3 max-w-lg">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
              <span>{errorText}</span>
            </div>
            {lastPrompt && (
              <button
                onClick={() => executeQuery(lastPrompt)}
                className="px-2.5 py-1 rounded bg-rose-900 hover:bg-rose-800 text-rose-100 font-medium flex items-center gap-1 transition-colors shrink-0"
              >
                <RefreshCw className="w-3 h-3" />
                <span>{fm.retryButton}</span>
              </button>
            )}
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Input Box */}
      <div className="p-4 border-t border-slate-800 bg-slate-950/90">
        <form onSubmit={handleSendMessage} className="flex items-center gap-2.5">
          <input
            type="text"
            placeholder={fm.inputPlaceholder}
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            disabled={isGenerating}
            className="flex-1 px-4 py-3 bg-slate-900/90 border border-slate-800 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-400 focus:ring-1 focus:ring-emerald-400 transition-colors"
          />
          <button
            type="submit"
            disabled={isGenerating || !inputValue.trim()}
            className="px-5 py-3 rounded-xl bg-emerald-400 hover:bg-emerald-300 disabled:opacity-40 text-slate-950 font-bold text-sm transition-all flex items-center gap-2 shrink-0 shadow-md hover:shadow-emerald-500/20"
          >
            <span>{isBangla ? 'জিজ্ঞাসা করুন' : 'Ask Copilot'}</span>
            <Send className="w-4 h-4" />
          </button>
        </form>
        <p className="mt-2 text-[11px] text-slate-500 text-center">
          {fm.disclaimerNotice}
        </p>
        <LegalDisclaimer
          language={language}
          variant="panel"
          showBothLanguages
          className="mt-3"
        />
      </div>
    </div>
  );
}
