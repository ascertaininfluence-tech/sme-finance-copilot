export type Language = 'bn' | 'en';

export type DisplayNumeralPref = 'auto' | 'bn' | 'en';
export type DisplayDatePref = 'BD' | 'ISO' | 'DMY' | 'MDY';
export type DisplayCurrencyGroupingPref = 'auto' | 'south_asian' | 'international';

export interface CurrencyOption {
  code: string;
  symbol: string;
  labelEn: string;
  labelBn: string;
  grouping: 'south_asian' | 'international';
}

export const SUPPORTED_CURRENCIES: CurrencyOption[] = [
  {
    code: 'BDT',
    symbol: '৳',
    labelEn: 'Bangladeshi Taka (BDT ৳)',
    labelBn: 'বাংলাদেশি টাকা (BDT ৳)',
    grouping: 'south_asian',
  },
  {
    code: 'USD',
    symbol: '$',
    labelEn: 'US Dollar (USD $)',
    labelBn: 'মার্কিন ডলার (USD $)',
    grouping: 'international',
  },
  {
    code: 'EUR',
    symbol: '€',
    labelEn: 'Euro (EUR €)',
    labelBn: 'ইউরো (EUR €)',
    grouping: 'international',
  },
  {
    code: 'GBP',
    symbol: '£',
    labelEn: 'British Pound (GBP £)',
    labelBn: 'ব্রিটিশ পাউন্ড (GBP £)',
    grouping: 'international',
  },
  {
    code: 'INR',
    symbol: '₹',
    labelEn: 'Indian Rupee (INR ₹)',
    labelBn: 'ভারতীয় রুপি (INR ₹)',
    grouping: 'south_asian',
  },
  {
    code: 'SAR',
    symbol: '﷼',
    labelEn: 'Saudi Riyal (SAR ﷼)',
    labelBn: 'সৌদি রিয়াল (SAR ﷼)',
    grouping: 'international',
  },
  {
    code: 'AED',
    symbol: 'د.إ',
    labelEn: 'UAE Dirham (AED د.إ)',
    labelBn: 'আমিরাতি দিরহাম (AED د.إ)',
    grouping: 'international',
  },
  {
    code: 'MYR',
    symbol: 'RM',
    labelEn: 'Malaysian Ringgit (MYR RM)',
    labelBn: 'মালয়েশিয়ান রিঙ্গিত (MYR RM)',
    grouping: 'international',
  },
  {
    code: 'SGD',
    symbol: 'S$',
    labelEn: 'Singapore Dollar (SGD S$)',
    labelBn: 'সিঙ্গাপুর ডলার (SGD S$)',
    grouping: 'international',
  },
];

export function getCurrencyMeta(
  code?: string,
  customCode?: string,
  customSymbol?: string
): CurrencyOption {
  const normalized = (code || 'BDT').trim().toUpperCase();
  if (normalized === 'CUSTOM') {
    const resolvedCode = (customCode || 'CUR').trim().toUpperCase() || 'CUR';
    const resolvedSymbol = (customSymbol || '$').trim() || '$';
    return {
      code: resolvedCode,
      symbol: resolvedSymbol,
      labelEn: `Custom (${resolvedCode} ${resolvedSymbol})`,
      labelBn: `কাস্টম মুদ্রা (${resolvedCode} ${resolvedSymbol})`,
      grouping: 'international',
    };
  }
  const found = SUPPORTED_CURRENCIES.find((c) => c.code === normalized);
  if (!found) return SUPPORTED_CURRENCIES[0];
  if (customSymbol && customSymbol.trim()) {
    return {
      ...found,
      symbol: customSymbol.trim(),
    };
  }
  return found;
}

let activeNumeralPref: DisplayNumeralPref = 'auto';
let activeDatePref: DisplayDatePref = 'BD';
let activeCurrencyCode = 'BDT';
let activeCurrencySymbol = '৳';
let activeCurrencyGrouping: DisplayCurrencyGroupingPref = 'auto';
let activeDecimalPlaces = 0;

export function setDisplayPreferences(prefs: {
  numeralPreference?: DisplayNumeralPref;
  dateFormat?: DisplayDatePref;
  currencyCode?: string;
  currencySymbol?: string;
  currencyGrouping?: DisplayCurrencyGroupingPref;
  decimalPlaces?: number;
}) {
  if (prefs.numeralPreference) activeNumeralPref = prefs.numeralPreference;
  if (prefs.dateFormat) activeDatePref = prefs.dateFormat;
  if (prefs.currencyGrouping) activeCurrencyGrouping = prefs.currencyGrouping;
  if (typeof prefs.decimalPlaces === 'number' && Number.isFinite(prefs.decimalPlaces)) {
    activeDecimalPlaces = Math.max(0, Math.min(4, Math.round(prefs.decimalPlaces)));
  }
  if (prefs.currencyCode) {
    const meta = getCurrencyMeta(prefs.currencyCode, prefs.currencyCode, prefs.currencySymbol);
    activeCurrencyCode = meta.code;
    activeCurrencySymbol = prefs.currencySymbol || meta.symbol;
  } else if (prefs.currencySymbol) {
    activeCurrencySymbol = prefs.currencySymbol;
  }
}

export const BENGALI_NUMERALS: Record<string, string> = {
  '0': '০',
  '1': '১',
  '2': '২',
  '3': '৩',
  '4': '৪',
  '5': '৫',
  '6': '৬',
  '7': '৭',
  '8': '৮',
  '9': '৯',
};

export function toBengaliNumerals(numStr: string | number): string {
  return String(numStr).replace(/[0-9]/g, (w) => BENGALI_NUMERALS[w] || w);
}

/**
 * Format currency using active workspace currency preference
 * Supports South Asian numbering (Lakhs/Crores for BDT & INR) and International grouping
 */
export function formatTaka(
  amount: number,
  lang: Language = 'bn',
  useBengaliDigits?: boolean
): string {
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  const isNegative = safeAmount < 0;
  const decimals = activeDecimalPlaces;
  const fixedStr = decimals > 0
    ? Math.abs(safeAmount).toFixed(decimals)
    : Math.abs(Math.round(safeAmount)).toString();
  const [intPart, decPart] = fixedStr.split('.');

  const meta = getCurrencyMeta(activeCurrencyCode);
  const grouping =
    activeCurrencyGrouping === 'auto' ? meta.grouping : activeCurrencyGrouping;
  let groupedInt = '';
  if (grouping === 'south_asian') {
    if (intPart.length <= 3) {
      groupedInt = intPart;
    } else {
      const lastThree = intPart.substring(intPart.length - 3);
      const otherNumbers = intPart.substring(0, intPart.length - 3);
      const formattedOther = otherNumbers.replace(/\B(?=(\d{2})+(?!\d))/g, ',');
      groupedInt = formattedOther + ',' + lastThree;
    }
  } else {
    groupedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  const result = decPart ? `${groupedInt}.${decPart}` : groupedInt;
  const symbol = activeCurrencySymbol || meta.symbol;
  const shouldUseBn =
    typeof useBengaliDigits === 'boolean'
      ? useBengaliDigits || (activeNumeralPref === 'bn' || (activeNumeralPref === 'auto' && lang === 'bn'))
      : activeNumeralPref === 'bn' || (activeNumeralPref === 'auto' && lang === 'bn');

  const displayStr = shouldUseBn ? toBengaliNumerals(result) : result;
  return `${isNegative ? '-' : ''}${symbol}${displayStr}`;
}

export function formatDateBD(dateStr: string, lang: Language = 'bn'): string {
  try {
    if (!dateStr) return '';

    const shouldBnDigits =
      activeNumeralPref === 'bn' || (activeNumeralPref === 'auto' && lang === 'bn');

    if (activeDatePref === 'ISO') {
      const isoOnly = dateStr.slice(0, 10);
      return shouldBnDigits ? toBengaliNumerals(isoOnly) : isoOnly;
    }

    // Parse YYYY-MM-DD directly to prevent timezone mismatch between SSR (UTC) and Client (local)
    const parts = dateStr.slice(0, 10).split('-');
    if (parts.length === 3) {
      const year = parseInt(parts[0], 10);
      const monthIdx = parseInt(parts[1], 10) - 1;
      const day = parseInt(parts[2], 10);
      if (!isNaN(year) && !isNaN(monthIdx) && !isNaN(day) && monthIdx >= 0 && monthIdx < 12) {
        if (activeDatePref === 'DMY') {
          const formatted = `${String(day).padStart(2, '0')}/${String(monthIdx + 1).padStart(2, '0')}/${year}`;
          return shouldBnDigits ? toBengaliNumerals(formatted) : formatted;
        }
        if (activeDatePref === 'MDY') {
          const formatted = `${String(monthIdx + 1).padStart(2, '0')}/${String(day).padStart(2, '0')}/${year}`;
          return shouldBnDigits ? toBengaliNumerals(formatted) : formatted;
        }
        const monthsEn = [
          'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
          'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
        ];
        const monthsBn = [
          'জানু', 'ফেব্রু', 'মার্চ', 'এপ্রিল', 'মে', 'জুন',
          'জুলাই', 'আগস্ট', 'সেপ্টে', 'অক্টো', 'নভে', 'ডিসে',
        ];
        const month = lang === 'bn' ? monthsBn[monthIdx] : monthsEn[monthIdx];
        if (shouldBnDigits) {
          return `${toBengaliNumerals(day)} ${month}, ${toBengaliNumerals(year)}`;
        }
        return `${day} ${month}, ${year}`;
      }
    }

    const date = new Date(dateStr);
    if (isNaN(date.getTime())) return dateStr;

    const day = date.getUTCDate();
    const monthsEn = [
      'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
      'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
    ];
    const monthsBn = [
      'জানু', 'ফেব্রু', 'মার্চ', 'এপ্রিল', 'মে', 'জুন',
      'জুলাই', 'আগস্ট', 'সেপ্টে', 'অক্টো', 'নভে', 'ডিসে',
    ];
    const month = lang === 'bn' ? monthsBn[date.getUTCMonth()] : monthsEn[date.getUTCMonth()];
    const year = date.getUTCFullYear();

    if (shouldBnDigits) {
      return `${toBengaliNumerals(day)} ${month}, ${toBengaliNumerals(year)}`;
    }
    return `${day} ${month}, ${year}`;
  } catch {
    return dateStr;
  }
}

export const DICTIONARY = {
  bn: {
    appName: 'SME Finance Copilot',
    tagline: 'আপনার ব্যবসা বুঝুন। ক্যাশ ফ্লো রক্ষা করুন। এগিয়ে যান।',
    taglineSubtitle: 'বাংলাদেশের ক্ষুদ্র ও মাঝারি ব্যবসার জন্য এআই-চালিত আর্থিক বুদ্ধিমত্তা প্ল্যাটফর্ম',
    switchLanguage: 'English',

    // Navigation Tabs (12 Pages)
    tabs: {
      dashboard: 'ড্যাশবোর্ড',
      transactions: 'লেনদেন খাতা',
      cashflow: 'ক্যাশ ফ্লো পূর্বাভাস',
      analytics: 'আর্থিক বিশ্লেষণ',
      receivables: 'বাকির খাতা ও বকেয়া',
      payables: 'মহাজনের দেনা (সাপ্লায়ার)',
      budgets: 'বাজেট ও খরচ নিয়ন্ত্রণ',
      loan: 'ঋণ প্রস্তুতি ও সাশ্রয়িতা',
      copilot: 'এসএমই ফাইন্যান্স কো-পাইলট (এআই)',
      reports: 'আর্থিক রিপোর্ট ও স্টেটমেন্ট',
      notifications: 'নোটিফিকেশন ও অ্যালার্ট',
      settings: 'ব্যবসার সেটিংস',
      // Backward compatibility aliases
      overview: 'ড্যাশবোর্ড',
      dues: 'বাকির খাতা ও বকেয়া',
      pnl: 'আর্থিক বিশ্লেষণ',
    },

    // SME Finance Copilot AI
    copilot: {
      assistantName: 'SME Finance Copilot (এসএমই ফাইন্যান্স কো-পাইলট)',
      subtitle: 'জেমিনাই-চালিত এআই ফাইন্যান্সিয়াল অ্যাসিস্ট্যান্ট ও ভার্চুয়াল সিএফও',
      badge: 'Gemini 2.5 Flash • Deterministic Math Grounded',
      welcomeTitle: 'আসসালামু আলাইকুম! আমি এসএমই ফাইন্যান্স কো-পাইলট',
      welcomeIntro: 'আমি আপনার ব্যবসার সার্বক্ষণিক এআই আর্থিক সহকারী। অনুমোদিত লেনদেন খাতা, লাভ-ক্ষতি, নগদ প্রবাহ, বাকির খাতা ও ঋণ সাশ্রয়িতার ভিত্তিতে নির্ভুল হিসাব ও নির্দেশনা প্রদানে নিয়োজিত।',
      suggestedQuestionsTitle: 'প্রস্তাবিত আর্থিক প্রশ্নাবলী (ক্লিক করে সরাসরি জানুন):',
      inputPlaceholder: "এসএমই ফাইন্যান্স কো-পাইলটকে আর্থিক প্রশ্ন করুন (যেমন: 'আমাদের মাসিক নিট লাভ কত?', 'বাকির খাতার বকেয়া কীভাবে তুলব?')...",
      exportBrief: 'অডিট রিপোর্ট ডাউনলোড',
      copy: 'কপি করুন',
      copied: 'কপি হয়েছে',
      groundedNote: 'চলতি হিসাব ও অনুমোদিত লেজারের ভিত্তিতে যাচাইকৃত',
      typingIndicator: 'এসএমই ফাইন্যান্স কো-পাইলট হিসাব যাচাই ও বিশ্লেষণ করছে...',
      retryButton: 'পুনরায় চেষ্টা করুন',
      clearHistory: 'চ্যাট মুছুন',
      disclaimerNotice: 'বিধিবদ্ধ সতর্কবার্তা: এসএমই ফাইন্যান্স কো-পাইলট একটি আর্থিক পরামর্শক সহকারী; এটি সরাসরি ব্যাংক তহবিল স্থানান্তর করে না এবং এর মূল্যায়ন কোনো অফিশিয়াল ব্যাংক সিআইবি (CIB) ক্রেডিট রিপোর্ট নয়।',
      sections: {
        conciseAnswer: '১. সংক্ষিপ্ত উত্তর (Executive Summary)',
        figures: '২. সংশ্লিষ্ট সংখ্যা ও হিসাব (Relevant Figures)',
        reportingPeriod: '৩. প্রতিবেদনের সময়কাল (Reporting Period)',
        calculationExplanation: '৪. হিসাব পদ্ধতি ও সূত্র (Calculation Explanation)',
        practicalNextSteps: '৫. বাস্তবসম্মত পরবর্তী পদক্ষেপ (Practical Next Steps)',
        importantLimitations: '৬. গুরুত্বপূর্ণ সীমাবদ্ধতা ও সতর্কতা (Important Limitations)',
      },
      categories: {
        profitability: 'লাভ ও মার্জিন',
        cashflow: 'ক্যাশ ফ্লো ও রানওয়ে',
        dues: 'বাকির খাতা ও বকেয়া',
        payables: 'মহাজনের দেনা',
        expenses: 'খরচ ও বাজেট',
        loan: 'ঋণ সাশ্রয়িতা ও কিস্তি',
        transactions: 'অনুমোদিত লেনদেন',
      },
      suggestedQuestions: [
        { category: 'profitability', label: 'চলতি মাসিক নিট লাভ ও মার্জিন কত?', query: 'আমাদের চলতি মাসিক মোট বিক্রি, পরিচালন খরচ এবং নিট লাভ কত?' },
        { category: 'cashflow', label: 'বর্তমান ক্যাশ দিয়ে কত দিন চলবে (রানওয়ে)?', query: 'আমাদের বর্তমান নগদ তহবিল দিয়ে কত দিন ব্যবসা নির্বিঘ্নে চলবে (ক্যাশ রানওয়ে ও সমাপনী ব্যালেন্স)?' },
        { category: 'dues', label: 'বাকির খাতায় মেয়াদোত্তীর্ণ বকেয়া কত?', query: 'বাকির খাতায় মোট পাওনা ও মেয়াদোত্তীর্ণ বকেয়া কত? কাদের কাছে টাকা আটকে আছে?' },
        { category: 'payables', label: 'মহাজনদের কত দেনা এবং ক্যাশ কভারেজ কত?', query: 'মহাজন ও সরবরাহকারীদের কাছে আমাদের মোট কত দেনা এবং বর্তমান ক্যাশ দিয়ে কীভাবে শোধ করব?' },
        { category: 'expenses', label: 'শীর্ষ খরচের খাত ও বাজেট কেমন চলছে?', query: 'বিগত ৩০ দিনে আমাদের শীর্ষ খরচের খাতগুলো কী এবং বাজেটের কত শতাংশ খরচ হয়েছে?' },
        { category: 'loan', label: '৫ লাখ টাকার ব্যাংক ঋণ কি আমরা নিতে পারি?', query: 'আমরা কি ৫,০০,০০০ টাকার এসএমই ব্যাংক ঋণ নিতে পারি? মাসিক কিস্তি (EMI) ও ডেট সার্ভিস কভারেজ (DSCR) কত হবে?' },
      ],
    },

    // KPI Bar Labels
    kpi: {
      cashInHand: 'হাতে নগদ ও MFS ব্যালেন্স',
      cashInHandSub: 'নগদ, বিকাশ ও ব্যাংক জমা',
      monthlySales: 'চলতি মাসের মোট বিক্রি',
      salesTarget: 'টার্গেট পূরণ',
      netProfit: 'নিট লাভ ও মার্জিন',
      cogsRatio: 'মালের ক্রয়মূল্য বাদে',
      customerDues: 'বাকির খাতা (মোট পাওনা)',
      overdueDues: 'মেয়াদোত্তীর্ণ বকেয়া',
      cashRunway: 'ক্যাশ ব্যাকআপ সক্ষমতা',
      runwaySafe: 'নিরাপদ ব্যাকআপ',
      runwayRisk: 'সতর্কতা! নগদ টানাটানি',
    },

    // Payment methods
    paymentMethods: {
      cash: 'নগদ টাকা (Cash)',
      bkash_personal: 'বিকাশ পার্সোনাল',
      bkash_merchant: 'বিকাশ মার্চেন্ট',
      nagad: 'নগদ (MFS)',
      rocket: 'রকেট / উপায়',
      bank: 'ব্যাংক একাউন্ট / চেক',
      pos_card: 'কার্ড / পিওএস',
    },

    // Common Buttons & Actions
    actions: {
      addSale: 'নতুন বিক্রি যুক্ত করুন',
      addExpense: 'খরচ রেকর্ড করুন',
      addDue: 'বাকির খাতায় লিখুন',
      recordPayment: 'টাকা জমা নিন',
      sendReminder: 'তাগাদা পাঠান',
      runAudit: 'এআই অডিট চালু করুন',
      exportData: 'রিপোর্ট ডাউনলোড',
      save: 'সংরক্ষণ করুন',
      cancel: 'বাতিল',
      close: 'বন্ধ করুন',
      calculate: 'হিসাব করুন',
      filterAll: 'সবগুলো',
      filterOverdue: 'বকেয়া বাকি',
      filterCleared: 'পরিশোধিত',
    },

    // Store selector
    store: {
      selectBusiness: 'ব্যবসা নির্বাচন করুন:',
      currency: 'মুদ্রা: টাকা (BDT ৳)',
      timezone: 'সময় অঞ্চল: ঢাকা (BST)',
    },

    // Risk levels
    risks: {
      high: 'উচ্চ ঝুঁকি (HIGH)',
      medium: 'মধ্যম সতর্কতা (MEDIUM)',
      low: 'নিরাপদ (LOW)',
    },

    // Customer dues specific
    duesModule: {
      title: 'ডিজিটাল বাকির খাতা ও কালেকশন ট্র্যাকার',
      subtitle: 'গ্রাহকদের বাকির হিসাব রাখুন, সময়মতো আদায়ের তাগাদা পাঠান এবং ক্যাশ ফ্লো সচল রাখুন।',
      totalDues: 'মোট বাকির পরিমাণ',
      overdueTotal: 'ঝুঁকিপূর্ণ মেয়াদোত্তীর্ণ বাকি',
      customerCount: 'মোট বাকিদার সংখ্যা',
      dsoLabel: 'গড় বাকি আদায়ের সময় (DSO)',
      customerName: 'গ্রাহকের নাম',
      phone: 'মোবাইল নম্বর',
      amount: 'বাকির পরিমাণ',
      dateGiven: 'বাকি নেওয়ার তারিখ',
      dueDate: 'পরিশোধের প্রতিশ্রুতি তারিখ',
      status: 'অবস্থা',
      notes: 'মালের বিবরণ ও নোট',
      action: 'পদক্ষেপ',
      whatsappBtn: 'WhatsApp তাগাদা',
      smsBtn: 'এসএমএস ড্রাফট',
      paidBtn: 'পরিশোধ হয়েছে',
    },

    // Loan Module
    loanModule: {
      title: 'বাংলাদেশী এসএমই ঋণ সাশ্রয়িতা ও প্রস্তুতি ক্যালকুলেটর',
      subtitle: 'ঋণ গ্রহণের আগে পরিশোধ সক্ষমতা, মাসিক কিস্তি (EMI), মোট সুদ এবং নগদ প্রবাহের চাপ মূল্যায়ন করুন।',
      loanAmount: 'কাঙ্ক্ষিত ঋণের আসল (Principal Amount)',
      interestRate: 'বার্ষিক সুদের হার (Annual Interest Rate %)',
      tenureMonths: 'ঋণের মেয়াদ (Loan Tenure in Months)',
      monthlySalesAvg: 'মাসিক গড় বিক্রি',
      monthlyProfitAvg: 'মাসিক নিট ক্যাশ সারপ্লাস',
      monthlyEmi: 'আনুমানিক মাসিক কিস্তি (Monthly Installment)',
      totalPayable: 'মোট পরিশোধযোগ্য টাকা (Total Repayment)',
      totalInterest: 'মোট সুদের পরিমাণ (Total Interest)',
      dscrLabel: 'ঋণ পরিশোধ ক্ষমতা (DSCR অনুপাত)',
      dscrSafe: 'নিরাপদ (DSCR > 1.5x)',
      dscrCaution: 'সতর্কতামূলক (DSCR 1.1x - 1.4x)',
      dscrRisky: 'বিপজ্জনক! নগদ ঘাটতির ঝুঁকি (DSCR < 1.0x)',
      aiVerdict: 'এআই ভার্চুয়াল সিএফও পরামর্শ',
      existingDebt: 'বিদ্যমান অন্যান্য মাসিক কিস্তি (টাকা)',
      freeCashFlow: 'আনুমানিক মাসিক উদ্বৃত্ত ক্যাশ ফ্লো (Free Cash Flow)',
      fees: 'ঐচ্ছিক প্রসেসিং ও অন্যান্য ফি (টাকা)',
      gracePeriod: 'গ্রেস পিরিয়ড / কিস্তির অবকাশ (মাস)',
      repaymentBurden: 'মাসিক ঋণভার (Debt Burden Ratio)',
      totalMonthlyBurden: 'সর্বমোট মাসিক কিস্তির দায় (Total Debt Service)',
      cushionRemaining: 'কিস্তি বাদে অবশিষ্ট ক্যাশ কুশন',
      readinessTitle: 'এসএমই ঋণ প্রস্তুতি সূচক (Loan Readiness Indicator)',
      scheduleTitle: 'মাসিক কিস্তি ও পরিশোধ তালিকা (Repayment Schedule)',
      scenariosTitle: 'বিভিন্ন ঋণ পরিস্থিতি ও তুলনামূলক দৃশ্যপট (Adjustable Scenarios)',
      disclaimerNotice: 'বিধিবদ্ধ সতর্কবার্তা: এটি অফিসিয়াল সিআইবি (CIB) ক্রেডিট স্কোর বা ব্যাংক ঋণ অনুমোদনের নিশ্চয়তা নয়।',
    },
  },

  en: {
    appName: 'SME Finance Copilot',
    tagline: 'Know Your Numbers. Protect Your Cash Flow. Grow Smarter.',
    taglineSubtitle: 'AI-Powered Financial Intelligence Platform for Small Businesses in Bangladesh',
    switchLanguage: 'বাংলা',

    tabs: {
      dashboard: 'Dashboard',
      transactions: 'Transactions',
      cashflow: 'Cash Flow Forecast',
      analytics: 'Analytics & Margins',
      receivables: 'Customers & Receivables',
      payables: 'Suppliers & Payables',
      budgets: 'Budgets & Limits',
      loan: 'Loan Readiness',
      copilot: 'SME Finance Copilot (AI)',
      reports: 'Reports & Statements',
      notifications: 'Notifications & Alerts',
      settings: 'Business Settings',
      // Backward compatibility aliases
      overview: 'Dashboard',
      dues: 'Customers & Receivables',
      pnl: 'Analytics & Margins',
    },

    // SME Finance Copilot AI
    copilot: {
      assistantName: 'SME Finance Copilot',
      subtitle: 'Gemini-Powered AI Financial Assistant & Virtual CFO',
      badge: 'Gemini 2.5 Flash • Deterministic Math Grounded',
      welcomeTitle: 'Good day! I am SME Finance Copilot',
      welcomeIntro: 'Your 24/7 Virtual CFO. I evaluate authorized business transactions, profitability, cash flow, customer dues, supplier payments, expenses, and loan affordability with deterministic precision.',
      suggestedQuestionsTitle: 'Suggested Financial Inquiries (Click to run):',
      inputPlaceholder: "Ask SME Finance Copilot any financial question (e.g. 'What is our net margin?', 'How to recover customer dues?')...",
      exportBrief: 'Export Audit Brief',
      copy: 'Copy',
      copied: 'Copied',
      groundedNote: 'Grounded in active ledger & verified transaction records',
      typingIndicator: 'SME Finance Copilot is deliberating and cross-checking records...',
      retryButton: 'Retry Query',
      clearHistory: 'Clear History',
      disclaimerNotice: 'Regulatory Notice: SME Finance Copilot is an advisory copilot; it does not execute automated banking wire transfers, and its assessments do not represent an official CIB credit score.',
      sections: {
        conciseAnswer: '1. Concise Executive Answer',
        figures: '2. Relevant Figures & Metrics',
        reportingPeriod: '3. Reporting Period & Scope',
        calculationExplanation: '4. Calculation Methodology & Formulas',
        practicalNextSteps: '5. Practical Next Steps (Action Plan)',
        importantLimitations: '6. Important Limitations & Disclaimers',
      },
      categories: {
        profitability: 'Profitability & Margins',
        cashflow: 'Cash Flow & Runway',
        dues: 'Bakir Khata Receivables',
        payables: 'Supplier Payables',
        expenses: 'OpEx & Budgets',
        loan: 'Loan Affordability & EMI',
        transactions: 'Transactions',
      },
      suggestedQuestions: [
        { category: 'profitability', label: 'What is our monthly net profit & margin?', query: 'What are our monthly gross revenue, operating burn, and net profit margins?' },
        { category: 'cashflow', label: 'How long can we survive on cash (runway)?', query: 'What is our cash runway and 30-day projected closing cash balance?' },
        { category: 'dues', label: 'What are our overdue customer receivables?', query: 'What is our total outstanding customer dues and which accounts are delinquent?' },
        { category: 'payables', label: 'How much do we owe wholesalers & suppliers?', query: 'What are our total supplier payables and how does our liquid cash cover them?' },
        { category: 'expenses', label: 'What are our top expense drivers vs budget?', query: 'What are our largest spending categories over the past 30 days and budget utilization?' },
        { category: 'loan', label: 'Can we comfortably afford a 500k SME loan?', query: 'Can we afford a ৳500,000 SME bank loan? What will be our monthly installment (EMI) and DSCR ratio?' },
      ],
    },

    kpi: {
      cashInHand: 'Cash in Hand & MFS Balance',
      cashInHandSub: 'Cash, bKash & Bank',
      monthlySales: 'Monthly Gross Sales',
      salesTarget: 'Target Progress',
      netProfit: 'Net Profit & Margin',
      cogsRatio: 'After COGS Deduction',
      customerDues: 'Bakir Khata (Total Dues)',
      overdueDues: 'Overdue Receivables',
      cashRunway: 'Cash Runway Capability',
      runwaySafe: 'Safe Runway Buffer',
      runwayRisk: 'Warning: Cash Squeeze',
    },

    paymentMethods: {
      cash: 'Cash in Hand',
      bkash_personal: 'bKash (Personal)',
      bkash_merchant: 'bKash (Merchant)',
      nagad: 'Nagad (MFS)',
      rocket: 'Rocket / Upay',
      bank: 'Bank Transfer / Cheque',
      pos_card: 'POS Card',
    },

    actions: {
      addSale: 'Record Sale',
      addExpense: 'Record Expense',
      addDue: 'Record Customer Due',
      recordPayment: 'Record Collection',
      sendReminder: 'Send Payment Reminder',
      runAudit: 'Run AI Audit',
      exportData: 'Export Data',
      save: 'Save Entry',
      cancel: 'Cancel',
      close: 'Close',
      calculate: 'Calculate',
      filterAll: 'All Entries',
      filterOverdue: 'Overdue Only',
      filterCleared: 'Cleared',
    },

    store: {
      selectBusiness: 'Select Business Preset:',
      currency: 'Currency: Taka (BDT ৳)',
      timezone: 'Timezone: Dhaka (BST)',
    },

    risks: {
      high: 'HIGH RISK',
      medium: 'MEDIUM WARNING',
      low: 'SAFE',
    },

    duesModule: {
      title: 'Digital Bakir Khata & Credit Recovery Matrix',
      subtitle: 'Monitor customer credit lines, send timely polite collection reminders, and safeguard working capital.',
      totalDues: 'Total Outstanding Dues',
      overdueTotal: 'Critical Overdue Dues',
      customerCount: 'Total Credit Debtors',
      dsoLabel: 'Days Sales Outstanding (DSO)',
      customerName: 'Customer Name',
      phone: 'Phone Number',
      amount: 'Due Amount',
      dateGiven: 'Credit Date',
      dueDate: 'Promised Payment Date',
      status: 'Status',
      notes: 'Item Notes',
      action: 'Actions',
      whatsappBtn: 'WhatsApp Reminder',
      smsBtn: 'SMS Draft',
      paidBtn: 'Mark Paid',
    },

    loanModule: {
      title: 'Bangladeshi SME Loan Affordability & Readiness Calculator',
      subtitle: 'Stress-test loan viability before borrowing. Assess monthly installments, reducing-balance interest, repayment burden, and lender readiness.',
      loanAmount: 'Principal Amount (BDT ৳)',
      interestRate: 'Annual Interest Rate (%)',
      tenureMonths: 'Loan Tenure (Months)',
      monthlySalesAvg: 'Monthly Average Sales',
      monthlyProfitAvg: 'Monthly Net Cash Surplus',
      monthlyEmi: 'Estimated Monthly Installment (EMI)',
      totalPayable: 'Total Repayment Amount',
      totalInterest: 'Total Interest Charge',
      dscrLabel: 'Debt Service Coverage Ratio (DSCR)',
      dscrSafe: 'Safe Coverage (DSCR > 1.5x)',
      dscrCaution: 'Moderate Caution (DSCR 1.1x - 1.4x)',
      dscrRisky: 'High Risk! Default Threat (DSCR < 1.0x)',
      aiVerdict: 'Virtual CFO Loan Advisory',
      existingDebt: 'Existing Monthly Debt Payments (BDT)',
      freeCashFlow: 'Estimated Monthly Free Cash Flow (BDT)',
      fees: 'Optional Processing & Bank Fees (BDT)',
      gracePeriod: 'Grace Period / Moratorium (Months)',
      repaymentBurden: 'Estimated Repayment Burden (DBR %)',
      totalMonthlyBurden: 'Total Monthly Debt Service',
      cushionRemaining: 'Remaining Free Cash Cushion',
      readinessTitle: 'SME Loan Readiness Indicator',
      scheduleTitle: 'Monthly Repayment & Amortization Schedule',
      scenariosTitle: 'Adjustable Loan Scenarios & Comparison',
      disclaimerNotice: 'Regulatory Notice: Not an official CIB score or loan approval guarantee.',
    },
  },
};
