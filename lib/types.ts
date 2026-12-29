export type Language = 'bn' | 'en';
export type RiskLevel = 'HIGH' | 'MEDIUM' | 'LOW';


export type PaymentMethod =
  | 'cash'
  | 'bkash_personal'
  | 'bkash_merchant'
  | 'nagad'
  | 'rocket'
  | 'bank'
  | 'pos_card';

export type ThemeMode = 'dark' | 'light' | 'system';
export type NumeralPreference = 'auto' | 'bn' | 'en';
export type DateFormatPreference = 'BD' | 'ISO' | 'DMY' | 'MDY';
export type UiDensity = 'comfortable' | 'compact' | 'spacious';
export type CurrencyGroupingPreference = 'auto' | 'south_asian' | 'international';
export type DefaultReportPeriodPreference =
  | 'this_month'
  | 'last_30_days'
  | 'last_month'
  | 'quarter_to_date'
  | 'year_to_date'
  | 'all_time'
  | 'custom';

export interface AppSettings {
  theme: ThemeMode;
  accentColor: string;
  fontScalePercent: number;
  language: Language;
  currency: string;
  customCurrencyCode: string;
  customCurrencySymbol: string;
  currencyGrouping: CurrencyGroupingPreference;
  decimalPlaces: number;
  numeralPreference: NumeralPreference;
  dateFormat: DateFormatPreference;
  uiDensity: UiDensity;
  defaultReportPeriod: DefaultReportPeriodPreference;
  customReportStartDate: string;
  customReportEndDate: string;
  lowCashAlertThreshold: number;
  minRunwayMonths: number;
  budgetThresholdPercent: number;
  overdueGraceDays: number;
  supplierAdvanceNoticeDays: number;
  enableDueAlerts: boolean;
  enableBudgetAlerts: boolean;
  enableCashRunwayAlerts: boolean;
  enableAutoDbSync: boolean;
}

export interface BusinessProfile {
  id: string;
  name: string;
  nameBn: string;
  industry: string;
  industryBn: string;
  location: string;
  currency: string;
  currencySymbol: string;
  currentCashBalance: number;
  cashInHand: number;
  bkashBalance: number;
  nagadBalance: number;
  bankBalance: number;
  monthlyRevenueAverage: number;
  monthlyBurnRate: number;
  targetReserveMonths: number;
  dailySalesAverage: number;
  // Extended Bangladesh SME operational, contact, MFS, tax & invoice settings
  ownerName?: string;
  phone?: string;
  email?: string;
  binOrTin?: string;
  bkashNumber?: string;
  nagadNumber?: string;
  vatPercent?: number;
  mfsFeePercent?: number;
  defaultCreditTermsDays?: number;
  fiscalYearStartMonth?: 'july' | 'january';
  invoiceFooterNote?: string;
}

export type TransactionType = 'inflow' | 'outflow';

export type ExpenseCategory =
  | 'বিক্রি (Sales / Revenue)'
  | 'মালের ক্রয়মূল্য (COGS / Stock Purchase)'
  | 'কর্মচারীর বেতন (Staff Salary)'
  | 'দোকান ভাড়া ও বিদ্যুৎ (Shop Rent & Electricity)'
  | 'কুরিয়ার ও ডেলিভারি (Courier & Delivery)'
  | 'বিকাশ/নগদ ক্যাশআউট চার্জ (MFS Fees)'
  | 'প্যাকেজিং খরচ (Packaging)'
  | 'ফেসবুক বুস্টিং ও বিজ্ঞাপন (Marketing & Ads)'
  | 'মহাজন/সাপ্লায়ারের দেনা (Supplier Repayment)'
  | 'অন্যান্য খরচ (Miscellaneous)'
  | 'মালিকের মূলধন বিনিয়োগ (Owner Contribution)'
  | 'মালিকের নগদ উত্তোলন (Owner Withdrawal)'
  | 'ঋণ গ্রহণ (Loan Disbursement)'
  | 'ঋণ পরিশোধ (Loan Repayment)'
  | 'অ্যাকাউন্ট ট্রান্সফার (Account Transfer)'
  | 'সমন্বয় (Adjustment)'
  | 'গ্রাহকের বাকি আদায় (Receivable Collection)';

export interface PaymentRecord {
  id: string;
  date: string;
  amount: number;
  paymentMethod: PaymentMethod;
  receiptNumber?: string;
  notes?: string;
  collectedBy?: string;
}

export interface InvoiceLineItem {
  id: string;
  description: string;
  quantity: number;
  unitPrice: number;
  total: number;
}

export interface Transaction {
  id: string;
  date: string;
  description: string;
  category: ExpenseCategory;
  type: TransactionType;
  amount: number;
  paymentMethod: PaymentMethod;
  status: 'cleared' | 'pending';
  receiptNumber?: string;
  customerName?: string;
  referenceNumber?: string;
  account?: string;
}

export interface CustomerDue {
  id: string;
  invoiceNumber?: string;
  customerName: string;
  phone: string;
  customerAddress?: string;
  amountDue: number;
  paidAmount: number;
  dateGiven: string;
  dueDate: string;
  daysOverdue: number;
  status: 'unpaid' | 'partial' | 'paid';
  itemsDescription: string;
  items?: InvoiceLineItem[];
  notes?: string;
  reminderSentCount: number;
  riskRating: RiskLevel;
  paymentHistory?: PaymentRecord[];
}

export interface SupplierScheduleItem {
  id: string;
  dueDate: string;
  amount: number;
  status: 'pending' | 'paid';
}

export interface SupplierPayable {
  id: string;
  billNumber?: string;
  supplierName: string;
  phone?: string;
  address?: string;
  billDate?: string;
  dueDate: string;
  amount: number;
  paidAmount?: number;
  category: ExpenseCategory;
  status: 'unpaid' | 'partial' | 'paid';
  terms: string;
  itemsDescription?: string;
  notes?: string;
  paymentHistory?: PaymentRecord[];
  paymentSchedule?: SupplierScheduleItem[];
}

export interface CustomerSummaryProfile {
  name: string;
  phone: string;
  address?: string;
  totalInvoiced: number;
  totalPaid: number;
  outstandingBalance: number;
  invoiceCount: number;
  latestInvoiceDate?: string;
  riskRating: RiskLevel;
}

export interface SupplierSummaryProfile {
  name: string;
  phone?: string;
  address?: string;
  category: ExpenseCategory;
  totalBilled: number;
  totalPaid: number;
  outstandingBalance: number;
  billCount: number;
  latestDueDate?: string;
  terms: string;
}

export interface FinancialHealthMetrics {
  currentCash: number;
  cashInHand: number;
  bkashBalance: number;
  nagadBalance: number;
  bankBalance: number;
  monthlyRevenue: number;
  monthlyBurn: number;
  netMonthlyCashflow: number;
  grossProfit: number;
  grossMarginPercent: number;
  netProfit: number;
  netMarginPercent: number;
  runwayMonths: number;
  runwayDays?: number;
  runwayRisk: RiskLevel;
  totalCustomerDues: number;
  overdueCustomerDues: number;
  totalSupplierPayables: number;
  dso: number;
  workingCapitalRatio: number;
  // Enriched accounting engine properties
  totalRevenue?: number;
  cogs?: number;
  operatingExpenses?: number;
  operatingProfit?: number;
  accountsReceivable?: number;
  accountsPayable?: number;
  budgetUtilizationPercent?: number;
}

export interface LoanAmortizationRow {
  month: number;
  beginningBalance: number;
  emi: number;
  principalPayment: number;
  interestPayment: number;
  endingBalance: number;
  isGracePeriod?: boolean;
}

export interface LoanReadinessFactor {
  factor: string;
  factorBn: string;
  status: 'SAFE' | 'CAUTION' | 'RISKY';
  detail: string;
  detailBn: string;
}

export interface LoanReadinessAssessment {
  readinessLevel: 'HIGH' | 'MODERATE' | 'LOW';
  score: number; // 0 to 100 indicative score
  dscr: number; // Debt Service Coverage Ratio
  debtBurdenRatioPercent: number; // Total monthly debt payments / free cash flow * 100
  monthlyTotalDebtService: number; // New monthly installment + existing debt payments
  monthlyFreeCashFlowRemaining: number; // Remaining free cash flow cushion
  maxSafeMonthlyInstallment: number;
  maxSafeBorrowingCapacity: number;
  factors: LoanReadinessFactor[];
  disclaimer: string;
  disclaimerBn: string;
}

export interface LoanScenarioComparison {
  id: string;
  name: string;
  nameBn: string;
  description: string;
  descriptionBn: string;
  principalAmount: number;
  annualInterestRate: number;
  loanTenureMonths: number;
  monthlyInstallment: number;
  totalInterest: number;
  totalRepayment: number;
  debtBurdenRatioPercent: number;
  dscr: number;
  readinessLevel: 'HIGH' | 'MODERATE' | 'LOW';
  savingsOrCostVsBase: number;
}

export interface LoanSimulation {
  loanAmount: number;
  interestRate: number;
  tenureMonths: number;
  monthlyEMI: number;
  totalPayable: number;
  totalInterest: number;
  dscr: number;
  affordabilityStatus: 'SAFE' | 'CAUTION' | 'RISKY';
  maxSafeEmi: number;
  maxSafeLoan: number;
  schedule?: LoanAmortizationRow[];
  // Extended affordability & compliance properties
  existingMonthlyDebt?: number;
  estimatedFreeCashFlow?: number;
  processingFee?: number;
  gracePeriodMonths?: number;
  totalRepaymentWithFees?: number;
  totalMonthlyDebtService?: number;
  debtBurdenRatioPercent?: number;
  freeCashFlowCushion?: number;
  readinessScore?: number;
  readinessLevel?: 'HIGH' | 'MODERATE' | 'LOW';
  readinessFactors?: LoanReadinessFactor[];
  scenarios?: LoanScenarioComparison[];
  disclaimerText?: string;
  disclaimerTextBn?: string;
}

export type ForecastHorizon = '7d' | '30d' | '90d';
export type ForecastScenario = 'base' | 'best' | 'downside';

export interface ForecastAssumptions {
  dailySalesEstimate: number;
  salesGrowthRatePercent: number; // e.g. 0% base, +15% best, -20% downside
  receivableCollectionRatePercent: number; // e.g. 70% base, 90% best, 40% downside
  supplierPaymentDisciplinePercent: number; // e.g. 100% on due, 100% full, etc.
  recurringMonthlyBurn: number; // fixed operational recurring burn (rent, salaries, utilities)
  loanMonthlyEMI: number; // planned loan installments
  loanInstallmentDayOfMonth: number; // day of month loan installment is deducted (e.g. 10th)
  safetyBufferMinimum: number; // minimum desired liquid threshold
}

export interface ForecastDayItem {
  date: string;
  dayIndex: number;
  dayLabel: string;
  isHistorical: boolean;
  actualClosingCash?: number;
  projectedInflow: number;
  projectedOutflow: number;
  inflowBreakdown: {
    organicSales: number;
    customerCollection: number;
    otherInflow: number;
  };
  outflowBreakdown: {
    supplierBills: number;
    recurringOpEx: number;
    loanInstallment: number;
    otherOutflow: number;
  };
  netFlow: number;
  openingCash: number;
  closingCash: number;
  isShortfall: boolean;
  shortfallAmount: number;
  isBelowSafetyBuffer: boolean;
}

export interface DataCoverageAnalysis {
  transactionCount: number;
  historicalDaysCount: number;
  oldestTransactionDate?: string;
  newestTransactionDate?: string;
  isHistoricalSufficient: boolean;
  missingDataNotes: string[];
  missingDataNotesBn: string[];
  limitations: string[];
  limitationsBn: string[];
}

export interface CashflowForecastResult {
  horizon: ForecastHorizon;
  scenario: ForecastScenario;
  daysCount: number;
  openingCash: number;
  totalProjectedInflow: number;
  totalProjectedOutflow: number;
  netProjectedCashflow: number;
  closingCash: number;
  minimumProjectedBalance: number;
  minimumBalanceDate: string;
  shortfallDates: string[];
  hasCashShortfall: boolean;
  assumptions: ForecastAssumptions;
  dataCoverage: DataCoverageAnalysis;
  dailyPoints: ForecastDayItem[];
}

export type BudgetAlertLevel = 'none' | 'caution_70' | 'warning_90' | 'breached_100';

export interface BudgetAlertItem {
  category: string;
  threshold: 70 | 90 | 100;
  level: 'caution' | 'warning' | 'breached';
  message: string;
  messageBn: string;
  spent: number;
  limit: number;
  utilizationPercent: number;
}

export interface CategoryBudgetStatus {
  limit: number;
  spent: number;
  remaining: number;
  utilizationPercent: number;
  status: 'under_budget' | 'warning' | 'over_budget';
  alertLevel?: BudgetAlertLevel;
  momChangeAmount?: number;
  momChangePercent?: number;
  prevMonthSpent?: number;
}

export interface BudgetUtilizationSummary {
  totalBudget: number;
  totalSpent: number;
  remainingBudget: number;
  overallUtilizationPercent: number;
  categoryBreakdown: Record<string, CategoryBudgetStatus>;
  alerts?: BudgetAlertItem[];
}

export interface ExpenseAnomaly {
  id: string;
  transactionId: string;
  date: string;
  description: string;
  category: ExpenseCategory | string;
  amount: number;
  averageAmount: number;
  ratio: number;
  budgetLimit?: number;
  reason: string;
  reasonBn: string;
}

export interface CostSavingRecommendation {
  id: string;
  category: string;
  title: string;
  titleBn: string;
  description: string;
  descriptionBn: string;
  potentialMonthlySavings: number;
  impactLevel: 'HIGH' | 'MEDIUM' | 'LOW';
  status: 'active' | 'completed' | 'dismissed';
  actionableStep: string;
  actionableStepBn: string;
}

export interface CopilotResponseFigure {
  label: string;
  labelBn?: string;
  value: string;
  nature: 'ACTUAL' | 'ASSUMPTION' | 'FORECAST' | 'RECOMMENDATION';
  note?: string;
  noteBn?: string;
}

export interface CopilotStructuredAnswer {
  conciseAnswer: string;
  conciseAnswerBn?: string;
  figures: CopilotResponseFigure[];
  reportingPeriod: string;
  reportingPeriodBn?: string;
  calculationExplanation: string;
  calculationExplanationBn?: string;
  practicalNextSteps: string[];
  practicalNextStepsBn?: string[];
  importantLimitations: string[];
  importantLimitationsBn?: string[];
  dataCoverage: {
    actualRecordsCount: number;
    authorizedEntity: string;
    asOfDate: string;
    scope: string;
  };
  category?: 'profitability' | 'cashflow' | 'dues' | 'payables' | 'expenses' | 'budgets' | 'loan' | 'transactions' | 'general';
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  structuredData?: CopilotStructuredAnswer;
}

export interface BudgetCategory {
  id: string;
  category: ExpenseCategory;
  monthlyLimit: number;
  spentSoFar: number;
  period: string;
}

export type NotificationCategory =
  | 'overdue_invoice'
  | 'upcoming_payable'
  | 'budget_breach'
  | 'cash_shortage'
  | 'missing_record'
  | 'loan_installment';

export interface AppNotification {
  id: string;
  category?: NotificationCategory;
  type?: string;
  title: string;
  titleBn: string;
  message: string;
  messageBn: string;
  severity: 'HIGH' | 'MEDIUM' | 'LOW';
  date: string;
  read: boolean;
  dismissed?: boolean;
  linkTab?: string;
  actionLabel?: string;
  actionLabelBn?: string;
  amountBDT?: number;
  entityId?: string;
  entityName?: string;
  daysDiff?: number;
  unresolvedEventKey?: string;
}


