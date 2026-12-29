import { AppSettings, BusinessProfile, Transaction, PaymentMethod, ExpenseCategory } from './types';
import { Language } from './i18n';
import { LEGAL_DISCLAIMER_BN, LEGAL_DISCLAIMER_EN } from './legal-disclaimer';

// ============================================================================
// 1. SPREADSHEET FORMULA INJECTION SANITIZATION (OWASP CSV ESCAPING)
// ============================================================================

/**
 * Characters that spreadsheet programs (Excel, LibreOffice, Google Sheets)
 * interpret as formula triggers or command invocations.
 */
const FORMULA_TRIGGERS = ['=', '+', '-', '@', '\t', '\r', '|', '%'];

/**
 * Sanitizes a field string against CSV / spreadsheet formula injection.
 * If a string begins with any trigger character, it is safely prefixed with a single quote (').
 */
export function sanitizeCSVField(value: unknown): string {
  if (value === null || value === undefined) {
    return '';
  }

  let str = String(value);

  // Check if string starts with formula trigger characters (including leading whitespace/tabs)
  const startsWithTrigger = FORMULA_TRIGGERS.some((char) => str.startsWith(char));
  const trimmed = str.trimStart();
  const trimmedStartsWithTrigger =
    trimmed.length > 0 && FORMULA_TRIGGERS.some((char) => trimmed.startsWith(char));

  if (startsWithTrigger || trimmedStartsWithTrigger) {
    // Prefix with single quote so spreadsheet engines interpret it strictly as plain text
    str = `'${str}`;
  }

  // Escape double quotes by doubling them
  const escaped = str.replace(/"/g, '""');

  // Wrap in double quotes if contains commas, quotes, or newlines
  if (escaped.includes(',') || escaped.includes('"') || escaped.includes('\n') || escaped.includes('\r')) {
    return `"${escaped}"`;
  }

  return `"${escaped}"`;
}

// ============================================================================
// 2. CSV EXPORT ENGINE
// ============================================================================

export interface CSVExportOptions {
  filename?: string;
  businessName?: string;
}

/**
 * Generates an audit-ready, sanitized CSV string from an array of transactions.
 * Includes UTF-8 BOM (\uFEFF) for native Excel UTF-8 support (rendering Bangla text correctly).
 */
export function generateTransactionsCSV(transactions: Transaction[]): string {
  const BOM = '\uFEFF';
  const headers = [
    'Transaction ID',
    'Date (YYYY-MM-DD)',
    'Description',
    'Category',
    'Type',
    'Payment Method',
    'Amount (BDT)',
    'Reference / Voucher',
    'Receipt Number',
    'Status',
  ];

  const headerLine = headers.map(sanitizeCSVField).join(',');

  const dataLines = transactions.map((tx) => {
    return [
      sanitizeCSVField(tx.id),
      sanitizeCSVField(tx.date),
      sanitizeCSVField(tx.description),
      sanitizeCSVField(tx.category),
      sanitizeCSVField(tx.type),
      sanitizeCSVField(tx.paymentMethod),
      Number(tx.amount.toFixed(2)).toString(), // Raw numeric amount for math compatibility
      sanitizeCSVField(tx.referenceNumber || ''),
      sanitizeCSVField(tx.receiptNumber || ''),
      sanitizeCSVField(tx.status || 'cleared'),
    ].join(',');
  });

  const disclaimerEnRow = [
    sanitizeCSVField('DISCLAIMER (EN)'),
    sanitizeCSVField(LEGAL_DISCLAIMER_EN),
    ...Array(Math.max(0, headers.length - 2)).fill('""'),
  ].join(',');

  const disclaimerBnRow = [
    sanitizeCSVField('DISCLAIMER (BN)'),
    sanitizeCSVField(LEGAL_DISCLAIMER_BN),
    ...Array(Math.max(0, headers.length - 2)).fill('""'),
  ].join(',');

  return BOM + [headerLine, ...dataLines, disclaimerEnRow, disclaimerBnRow].join('\r\n');
}

/**
 * Builds a strictly rectangular, RFC-4180 + OWASP-sanitized CSV string with UTF-8 BOM and CRLF.
 * Numbers remain unquoted numeric literals for Excel/Sheets formula compatibility, while strings
 * and booleans are sanitized per cell so every field maps 1-to-1 to its own spreadsheet cell.
 */
export function buildStructuredCsv(
  headers: string[],
  rows: (string | number | boolean | null | undefined)[][],
  options: { includeDisclaimer?: boolean } = {}
): string {
  const { includeDisclaimer = true } = options;
  const BOM = '\uFEFF';
  const colCount = headers.length;
  const headerLine = headers.map(sanitizeCSVField).join(',');

  const formatCell = (val: string | number | boolean | null | undefined): string => {
    if (val === null || val === undefined) return '""';
    if (typeof val === 'number') {
      return Number.isFinite(val) ? String(Number(val.toFixed(2))) : '0';
    }
    if (typeof val === 'boolean') {
      return val ? '"Yes"' : '"No"';
    }
    return sanitizeCSVField(val);
  };

  const rowsWithFooter = includeDisclaimer && colCount >= 2
    ? [
        ...rows,
        ['DISCLAIMER (EN)', LEGAL_DISCLAIMER_EN],
        ['DISCLAIMER (BN)', LEGAL_DISCLAIMER_BN],
      ]
    : includeDisclaimer && colCount === 1
      ? [
          ...rows,
          [LEGAL_DISCLAIMER_EN],
          [LEGAL_DISCLAIMER_BN],
        ]
      : rows;

  const dataLines = rowsWithFooter.map((row) => {
    const normalized: string[] = [];
    for (let i = 0; i < colCount; i++) {
      normalized.push(formatCell(row[i]));
    }
    return normalized.join(',');
  });

  return BOM + [headerLine, ...dataLines].join('\r\n');
}

/**
 * Initiates browser file download for a transaction CSV.
 */
export function downloadTransactionsCSV(
  transactions: Transaction[],
  filename: string = 'SME-Finance-Copilot-Transactions.csv'
): void {
  if (typeof window === 'undefined') return;

  const csvContent = generateTransactionsCSV(transactions);
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

// ============================================================================
// 3. SAMPLE CSV TEMPLATE GENERATOR
// ============================================================================

/**
 * Generates a downloadable sample CSV template for SME users with realistic Bangla and English data.
 */
export function generateSampleCSVTemplate(): string {
  const BOM = '\uFEFF';
  const headers = [
    'Date',
    'Description',
    'Amount',
    'Type',
    'Category',
    'Payment Method',
    'Reference',
    'Receipt Number',
  ];

  const sampleRows = [
    [
      '2026-10-14',
      'দৈনিক মুদি ও পাইকারি পণ্য বিক্রয় (Daily Store Sales)',
      '18500',
      'inflow',
      'বিক্রি (Sales / Revenue)',
      'cash',
      'SALE-2026-101',
      'REC-001',
    ],
    [
      '2026-10-14',
      'বিকাশ মার্চেন্ট কালেকশন (bKash QR Payments)',
      '6200',
      'inflow',
      'বিক্রি (Sales / Revenue)',
      'bkash_merchant',
      'TXN9817264',
      'REC-002',
    ],
    [
      '2026-10-13',
      'মেসার্স হাজী রাইস এজেন্সি - বস্তা চাল ক্রয় (Stock Purchase)',
      '24000',
      'outflow',
      'মালের ক্রয়মূল্য (COGS / Stock Purchase)',
      'bank',
      'PO-8812',
      'VOUCH-771',
    ],
    [
      '2026-10-12',
      'দোকান কর্মচারী মাসিক বেতন (Staff Salary)',
      '12000',
      'outflow',
      'কর্মচারীর বেতন (Staff Salary)',
      'cash',
      'SAL-OCT-01',
      'VOUCH-772',
    ],
    [
      '2026-10-11',
      'রেডেক্স পার্সেল হোম ডেলিভারি ফি (Courier Charges)',
      '1450',
      'outflow',
      'কুরিয়ার ও ডেলিভারি (Courier & Delivery)',
      'nagad',
      'RDX-55102',
      'VOUCH-773',
    ],
    [
      '2026-10-10',
      'দোকান বিদ্যুৎ বিল ও জেনারেটর সার্ভিস (Shop Electricity)',
      '3800',
      'outflow',
      'দোকান ভাড়া ও বিদ্যুৎ (Shop Rent & Electricity)',
      'bkash_personal',
      'DESCO-OCT-44',
      'VOUCH-774',
    ],
  ];

  const headerLine = headers.map(sanitizeCSVField).join(',');
  const rowLines = sampleRows.map((r) => r.map(sanitizeCSVField).join(','));

  return BOM + [headerLine, ...rowLines].join('\r\n');
}

/**
 * Downloads the sample template directly to the user's computer.
 */
export function downloadSampleCSVTemplate(
  filename: string = 'SME-Transaction-Import-Template.csv'
): void {
  if (typeof window === 'undefined') return;

  const content = generateSampleCSVTemplate();
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

// ============================================================================
// 4. ROBUST CSV PARSER
// ============================================================================

export interface ParsedCSVData {
  headers: string[];
  rows: Record<string, string>[];
  rawRows: string[][];
  errors: string[];
}

/**
 * Parses a raw CSV string adhering to RFC 4180 rules.
 * Correctly handles quotes, newlines in quotes, commas, and strips UTF-8 BOM.
 */
export function parseCSVString(csvText: string): ParsedCSVData {
  const errors: string[] = [];
  if (!csvText || !csvText.trim()) {
    return { headers: [], rows: [], rawRows: [], errors: ['CSV content is empty.'] };
  }

  // Strip BOM if present
  let cleanText = csvText;
  if (cleanText.charCodeAt(0) === 0xfeff) {
    cleanText = cleanText.slice(1);
  }

  const rawRows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = '';
  let insideQuote = false;
  let i = 0;

  while (i < cleanText.length) {
    const char = cleanText[i];
    const nextChar = cleanText[i + 1];

    if (char === '"') {
      if (insideQuote && nextChar === '"') {
        // Escaped double quote
        currentField += '"';
        i += 2;
        continue;
      }
      insideQuote = !insideQuote;
      i++;
      continue;
    }

    if (char === ',' && !insideQuote) {
      currentRow.push(currentField.trim());
      currentField = '';
      i++;
      continue;
    }

    if ((char === '\r' || char === '\n') && !insideQuote) {
      if (char === '\r' && nextChar === '\n') {
        i++; // skip \n
      }
      currentRow.push(currentField.trim());
      // Only push non-empty row
      if (currentRow.some((field) => field.length > 0)) {
        rawRows.push(currentRow);
      }
      currentRow = [];
      currentField = '';
      i++;
      continue;
    }

    currentField += char;
    i++;
  }

  // Push final field if remaining
  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField.trim());
    if (currentRow.some((field) => field.length > 0)) {
      rawRows.push(currentRow);
    }
  }

  if (rawRows.length === 0) {
    return { headers: [], rows: [], rawRows: [], errors: ['No data rows found in CSV.'] };
  }

  const headers = rawRows[0].map((h) => h.replace(/^['"]|['"]$/g, '').trim());
  const rows: Record<string, string>[] = [];

  for (let r = 1; r < rawRows.length; r++) {
    const rowObj: Record<string, string> = {};
    const cols = rawRows[r];
    headers.forEach((h, idx) => {
      rowObj[h] = cols[idx] !== undefined ? cols[idx] : '';
    });
    rows.push(rowObj);
  }

  return { headers, rows, rawRows, errors };
}

// ============================================================================
// 5. COLUMN MAPPING & AUTO-INFERENCE
// ============================================================================

export type TargetField =
  | 'date'
  | 'description'
  | 'amount'
  | 'type'
  | 'category'
  | 'paymentMethod'
  | 'referenceNumber'
  | 'receiptNumber';

export interface ColumnMappingConfig {
  date: string;
  description: string;
  amount: string;
  type?: string;
  category?: string;
  paymentMethod?: string;
  referenceNumber?: string;
  receiptNumber?: string;
  defaultType?: 'inflow' | 'outflow';
  defaultCategory?: string;
  defaultPaymentMethod?: PaymentMethod;
}

/**
 * Heuristically auto-detects column mappings based on common SME accounting header names in Bangla and English.
 */
export function autoDetectColumnMappings(headers: string[]): Partial<ColumnMappingConfig> {
  const mapping: Partial<ColumnMappingConfig> = {};

  const normalize = (s: string) => s.toLowerCase().replace(/[^a-z0-9\u0980-\u09FF]/g, '');

  headers.forEach((h) => {
    const norm = normalize(h);

    // Date
    if (!mapping.date && (norm.includes('date') || norm.includes('tarikh') || norm.includes('তারিখ'))) {
      mapping.date = h;
    }

    // Description / Particulars
    if (
      !mapping.description &&
      (norm.includes('desc') ||
        norm.includes('particular') ||
        norm.includes('detail') ||
        norm.includes('biboron') ||
        norm.includes('বিবরণ') ||
        norm.includes('karon') ||
        norm.includes('কারণ') ||
        norm.includes('memo') ||
        norm.includes('note'))
    ) {
      mapping.description = h;
    }

    // Amount
    if (
      !mapping.amount &&
      (norm.includes('amount') ||
        norm.includes('taka') ||
        norm.includes('টাকা') ||
        norm.includes('poriman') ||
        norm.includes('পরিমাণ') ||
        norm.includes('total') ||
        norm.includes('value'))
    ) {
      mapping.amount = h;
    }

    // Type (Inflow / Outflow / Credit / Debit)
    if (
      !mapping.type &&
      (norm.includes('type') ||
        norm.includes('dhoron') ||
        norm.includes('ধরন') ||
        norm.includes('flow') ||
        norm.includes('inout') ||
        norm.includes('debit') ||
        norm.includes('credit'))
    ) {
      mapping.type = h;
    }

    // Category (Account Head, Expense Category, Khat)
    if (
      !mapping.category &&
      (norm.includes('cat') ||
        norm.includes('khat') ||
        norm.includes('খাত') ||
        norm.includes('head') ||
        norm.includes('accounthead') ||
        norm.includes('expensehead'))
    ) {
      mapping.category = h;
    }

    // Payment Method (Mode, Wallet, Channel, Payment Method)
    if (
      !mapping.paymentMethod &&
      (norm.includes('method') ||
        norm.includes('mode') ||
        norm.includes('channel') ||
        norm.includes('maddhom') ||
        norm.includes('মাধ্যম') ||
        norm.includes('wallet') ||
        norm.includes('paytype') ||
        (norm.includes('account') && !norm.includes('head')))
    ) {
      mapping.paymentMethod = h;
    }

    // Reference
    if (
      !mapping.referenceNumber &&
      (norm.includes('ref') ||
        norm.includes('voucher') ||
        norm.includes('ভাউচার') ||
        norm.includes('chalan') ||
        norm.includes('চালান') ||
        norm.includes('trxid'))
    ) {
      mapping.referenceNumber = h;
    }

    // Receipt Number
    if (
      !mapping.receiptNumber &&
      (norm.includes('receipt') || norm.includes('roshid') || norm.includes('রসিদ') || norm.includes('invoice'))
    ) {
      mapping.receiptNumber = h;
    }
  });

  return mapping;
}

// ============================================================================
// 6. VALIDATION & RECORD PARSING
// ============================================================================

export interface RowValidationError {
  field: string;
  message: string;
  messageBn: string;
}

export interface CandidateTransactionRecord {
  rowIndex: number;
  raw: Record<string, string>;
  parsed?: Transaction;
  isValid: boolean;
  errors: RowValidationError[];
  isPotentialDuplicate: boolean;
  duplicateReason?: string;
  duplicateReasonBn?: string;
  matchedExistingTx?: Transaction;
  selectedForImport: boolean;
}

export interface ValidationSummary {
  totalRows: number;
  validCount: number;
  invalidCount: number;
  duplicateCount: number;
  records: CandidateTransactionRecord[];
}

/**
 * Normalizes date strings to canonical YYYY-MM-DD.
 * Supports: YYYY-MM-DD, DD/MM/YYYY, MM/DD/YYYY, DD-MM-YYYY, YYYY/MM/DD.
 */
export function normalizeDate(rawDate: string): { dateStr: string | null; error?: string } {
  if (!rawDate || !rawDate.trim()) {
    return { dateStr: null, error: 'Date is empty.' };
  }

  const clean = rawDate.trim().replace(/^['"]|['"]$/g, '');

  // 1. Check YYYY-MM-DD or YYYY/MM/DD
  const isoMatch = clean.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
  if (isoMatch) {
    const y = parseInt(isoMatch[1], 10);
    const m = parseInt(isoMatch[2], 10);
    const d = parseInt(isoMatch[3], 10);
    if (isValidCalendarDate(y, m, d)) {
      return { dateStr: `${y}-${pad2(m)}-${pad2(d)}` };
    }
    return {
      dateStr: null,
      error: `Invalid calendar date "${clean}". Month ${m} does not have ${d} days.`,
    };
  }

  // 2. Check DD/MM/YYYY or DD-MM-YYYY (Bangladeshi standard)
  const dmyMatch = clean.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
  if (dmyMatch) {
    const d = parseInt(dmyMatch[1], 10);
    const m = parseInt(dmyMatch[2], 10);
    const y = parseInt(dmyMatch[3], 10);
    if (isValidCalendarDate(y, m, d)) {
      return { dateStr: `${y}-${pad2(m)}-${pad2(d)}` };
    }
    // Try MM/DD/YYYY if DD > 12 failed
    if (isValidCalendarDate(y, d, m)) {
      return { dateStr: `${y}-${pad2(d)}-${pad2(m)}` };
    }
    return {
      dateStr: null,
      error: `Invalid calendar date "${clean}".`,
    };
  }

  // 3. Fallback to strict Date parsing
  const parsed = new Date(clean);
  if (!isNaN(parsed.getTime())) {
    const y = parsed.getFullYear();
    const m = parsed.getMonth() + 1;
    const d = parsed.getDate();
    if (isValidCalendarDate(y, m, d)) {
      return { dateStr: `${y}-${pad2(m)}-${pad2(d)}` };
    }
  }

  return {
    dateStr: null,
    error: `Invalid date "${clean}". Expected format YYYY-MM-DD or DD/MM/YYYY.`,
  };
}

function pad2(n: number): string {
  return n < 10 ? `0${n}` : `${n}`;
}

function isValidCalendarDate(year: number, month: number, day: number): boolean {
  if (year < 2000 || year > 2100) return false;
  if (month < 1 || month > 12) return false;
  if (day < 1 || day > 31) return false;
  const d = new Date(year, month - 1, day);
  return d.getFullYear() === year && d.getMonth() === month - 1 && d.getDate() === day;
}

/**
 * Parses and sanitizes monetary amount.
 * Strips BDT symbol '৳', commas, spaces.
 */
export function normalizeAmount(rawAmount: string): { amount: number | null; error?: string } {
  if (!rawAmount || !rawAmount.trim()) {
    return { amount: null, error: 'Amount is empty.' };
  }

  // Remove BDT symbols, commas, spaces
  const cleaned = rawAmount
    .replace(/[৳$,\s]/g, '')
    .replace(/[^\d.-]/g, '')
    .trim();

  const num = parseFloat(cleaned);
  if (isNaN(num)) {
    return { amount: null, error: `Invalid amount "${rawAmount}". Must be a valid number.` };
  }

  if (num <= 0) {
    return { amount: null, error: `Amount must be greater than zero (found: ${num}).` };
  }

  return { amount: Math.round(num * 100) / 100 };
}

/**
 * Normalizes transaction type (inflow or outflow).
 */
export function normalizeType(
  rawType?: string,
  defaultType: 'inflow' | 'outflow' = 'outflow'
): 'inflow' | 'outflow' {
  if (!rawType || !rawType.trim()) return defaultType;
  const lower = rawType.toLowerCase().trim();

  if (
    lower.includes('in') ||
    lower.includes('credit') ||
    lower.includes('cr') ||
    lower.includes('income') ||
    lower.includes('revenue') ||
    lower.includes('sale') ||
    lower.includes('জমা') ||
    lower.includes('আয়') ||
    lower.includes('বিক্রি')
  ) {
    return 'inflow';
  }

  if (
    lower.includes('out') ||
    lower.includes('debit') ||
    lower.includes('dr') ||
    lower.includes('expense') ||
    lower.includes('cost') ||
    lower.includes('খরচ') ||
    lower.includes('ব্যয়')
  ) {
    return 'outflow';
  }

  return defaultType;
}

/**
 * Normalizes payment method.
 */
export function normalizePaymentMethod(
  rawMethod?: string,
  defaultMethod: PaymentMethod = 'cash'
): PaymentMethod {
  if (!rawMethod || !rawMethod.trim()) return defaultMethod;
  const lower = rawMethod.toLowerCase().trim();

  if (lower.includes('bkash') || lower.includes('বিকাশ')) {
    return lower.includes('merchant') ? 'bkash_merchant' : 'bkash_personal';
  }
  if (lower.includes('nagad') || lower.includes('নগদ')) return 'nagad';
  if (lower.includes('bank') || lower.includes('ব্যাংক') || lower.includes('cheque') || lower.includes('check')) {
    return 'bank';
  }
  if (lower.includes('rocket') || lower.includes('রকেট')) return 'rocket';
  if (lower.includes('card') || lower.includes('কার্ড') || lower.includes('pos')) return 'pos_card';

  return 'cash';
}

/**
 * Normalizes expense category.
 */
export function normalizeCategory(
  rawCat: string | undefined,
  type: 'inflow' | 'outflow',
  defaultCategory?: string
): ExpenseCategory {
  if (rawCat && rawCat.trim()) {
    const trimmed = rawCat.trim();
    const clean = trimmed.startsWith("'") ? trimmed.slice(1) : trimmed;
    const lower = clean.toLowerCase();

    if (lower.includes('বিক্রি') || lower.includes('sale') || lower.includes('revenue') || lower.includes('income')) {
      return 'বিক্রি (Sales / Revenue)';
    }
    if (lower.includes('মাল') || lower.includes('stock') || lower.includes('cogs') || lower.includes('purchase') || lower.includes('ক্রয়')) {
      return 'মালের ক্রয়মূল্য (COGS / Stock Purchase)';
    }
    if (lower.includes('বেতন') || lower.includes('salary') || lower.includes('staff') || lower.includes('কর্মচারী')) {
      return 'কর্মচারীর বেতন (Staff Salary)';
    }
    if (lower.includes('ভাড়া') || lower.includes('বিদ্যুৎ') || lower.includes('rent') || lower.includes('electricity') || lower.includes('utility')) {
      return 'দোকান ভাড়া ও বিদ্যুৎ (Shop Rent & Electricity)';
    }
    if (lower.includes('কুরিয়ার') || lower.includes('ডেলিভারি') || lower.includes('courier') || lower.includes('delivery')) {
      return 'কুরিয়ার ও ডেলিভারি (Courier & Delivery)';
    }
    if (lower.includes('ক্যাশআউট') || lower.includes('charge') || lower.includes('fee') || lower.includes('mfs')) {
      return 'বিকাশ/নগদ ক্যাশআউট চার্জ (MFS Fees)';
    }
    if (lower.includes('প্যাকেজিং') || lower.includes('packaging')) {
      return 'প্যাকেজিং খরচ (Packaging)';
    }
    if (lower.includes('বিজ্ঞাপন') || lower.includes('বুস্টিং') || lower.includes('marketing') || lower.includes('ad')) {
      return 'ফেসবুক বুস্টিং ও বিজ্ঞাপন (Marketing & Ads)';
    }
    if (lower.includes('মহাজন') || lower.includes('সাপ্লায়ার') || lower.includes('supplier')) {
      return 'মহাজন/সাপ্লায়ারের দেনা (Supplier Repayment)';
    }
    if (lower.includes('মূলধন') || lower.includes('capital') || lower.includes('contribution')) {
      return 'মালিকের মূলধন বিনিয়োগ (Owner Contribution)';
    }
    if (lower.includes('উত্তোলন') || lower.includes('withdrawal') || lower.includes('drawing')) {
      return 'মালিকের নগদ উত্তোলন (Owner Withdrawal)';
    }
    if (lower.includes('ঋণ গ্রহণ') || lower.includes('loan disburse')) {
      return 'ঋণ গ্রহণ (Loan Disbursement)';
    }
    if (lower.includes('ঋণ পরিশোধ') || lower.includes('loan repay') || lower.includes('emi')) {
      return 'ঋণ পরিশোধ (Loan Repayment)';
    }
    if (lower.includes('ট্রান্সফার') || lower.includes('transfer')) {
      return 'অ্যাকাউন্ট ট্রান্সফার (Account Transfer)';
    }
    if (lower.includes('বাকি আদায়') || lower.includes('collection')) {
      return 'গ্রাহকের বাকি আদায় (Receivable Collection)';
    }
    if (lower.includes('সমন্বয়') || lower.includes('adjustment')) {
      return 'সমন্বয় (Adjustment)';
    }

    const allCategories: ExpenseCategory[] = [
      'বিক্রি (Sales / Revenue)',
      'মালের ক্রয়মূল্য (COGS / Stock Purchase)',
      'কর্মচারীর বেতন (Staff Salary)',
      'দোকান ভাড়া ও বিদ্যুৎ (Shop Rent & Electricity)',
      'কুরিয়ার ও ডেলিভারি (Courier & Delivery)',
      'বিকাশ/নগদ ক্যাশআউট চার্জ (MFS Fees)',
      'প্যাকেজিং খরচ (Packaging)',
      'ফেসবুক বুস্টিং ও বিজ্ঞাপন (Marketing & Ads)',
      'মহাজন/সাপ্লায়ারের দেনা (Supplier Repayment)',
      'অন্যান্য খরচ (Miscellaneous)',
      'মালিকের মূলধন বিনিয়োগ (Owner Contribution)',
      'মালিকের নগদ উত্তোলন (Owner Withdrawal)',
      'ঋণ গ্রহণ (Loan Disbursement)',
      'ঋণ পরিশোধ (Loan Repayment)',
      'অ্যাকাউন্ট ট্রান্সফার (Account Transfer)',
      'সমন্বয় (Adjustment)',
      'গ্রাহকের বাকি আদায় (Receivable Collection)',
    ];
    const match = allCategories.find((c) => c === clean);
    if (match) return match;
  }

  if (defaultCategory) return defaultCategory as ExpenseCategory;
  return type === 'inflow' ? 'বিক্রি (Sales / Revenue)' : 'অন্যান্য খরচ (Miscellaneous)';
}

/**
 * Validates candidate CSV records against constraints and detects potential duplicates
 * against the existing transactions ledger.
 */
export function validateCSVRecords(
  rows: Record<string, string>[],
  mapping: ColumnMappingConfig,
  existingTransactions: Transaction[]
): ValidationSummary {
  const records: CandidateTransactionRecord[] = [];
  let validCount = 0;
  let invalidCount = 0;
  let duplicateCount = 0;

  // Track duplicates within the current CSV batch as well!
  const batchKeys = new Set<string>();

  rows.forEach((row, idx) => {
    const rowIndex = idx + 2; // Row 1 is header
    const errors: RowValidationError[] = [];

    // 1. Date
    const rawDate = row[mapping.date] || '';
    const dateRes = normalizeDate(rawDate);
    if (!dateRes.dateStr) {
      errors.push({
        field: 'date',
        message: dateRes.error || 'Date is invalid.',
        messageBn: 'তারিখের ফরম্যাট সঠিক নয়। (YYYY-MM-DD বা DD/MM/YYYY দিন)',
      });
    }

    // 2. Description
    const rawDesc = (row[mapping.description] || '').trim();
    const cleanDesc = rawDesc.startsWith("'") ? rawDesc.slice(1) : rawDesc;
    if (!cleanDesc) {
      errors.push({
        field: 'description',
        message: 'Description is required.',
        messageBn: 'লেনদেনের বিবরণ বা কারণ অবশ্যই দিতে হবে।',
      });
    }

    // 3. Amount
    const rawAmount = row[mapping.amount] || '';
    const amountRes = normalizeAmount(rawAmount);
    if (amountRes.amount === null) {
      errors.push({
        field: 'amount',
        message: amountRes.error || 'Amount is invalid.',
        messageBn: 'টাকার পরিমাণ অবশ্যই ধনাত্মক সংখ্যা হতে হবে।',
      });
    }

    // 4. Type
    const rawType = mapping.type ? row[mapping.type] : undefined;
    const type = normalizeType(rawType, mapping.defaultType || 'outflow');

    // 5. Category
    const rawCat = mapping.category ? row[mapping.category] : undefined;
    const category = normalizeCategory(rawCat, type, mapping.defaultCategory);

    // 6. Payment Method
    const rawMethod = mapping.paymentMethod ? row[mapping.paymentMethod] : undefined;
    const paymentMethod = normalizePaymentMethod(rawMethod, mapping.defaultPaymentMethod || 'cash');

    // 7. Reference & Receipt
    const referenceNumber = mapping.referenceNumber ? (row[mapping.referenceNumber] || '').trim() : undefined;
    const receiptNumber = mapping.receiptNumber ? (row[mapping.receiptNumber] || '').trim() : undefined;

    const isValid = errors.length === 0;

    let isPotentialDuplicate = false;
    let duplicateReason: string | undefined;
    let duplicateReasonBn: string | undefined;
    let matchedExistingTx: Transaction | undefined;

    let parsedTx: Transaction | undefined;

    if (isValid && dateRes.dateStr && amountRes.amount !== null) {
      const generatedId = `tx-import-${Date.now()}-${idx}`;
      parsedTx = {
        id: generatedId,
        date: dateRes.dateStr,
        description: cleanDesc,
        category,
        amount: amountRes.amount,
        type,
        paymentMethod,
        referenceNumber: referenceNumber || undefined,
        receiptNumber: receiptNumber || undefined,
        status: 'cleared',
      };

      // Check duplicates against existing transactions
      const existingMatch = existingTransactions.find((etx) => {
        const sameDate = etx.date === parsedTx?.date;
        const sameAmount = Math.abs(etx.amount - parsedTx!.amount) < 0.01;
        const sameType = etx.type === parsedTx?.type;
        const sameDesc = etx.description.toLowerCase().trim() === cleanDesc.toLowerCase().trim();
        return sameDate && sameAmount && sameType && sameDesc;
      });

      if (existingMatch) {
        isPotentialDuplicate = true;
        duplicateReason = `Matches existing record from ${existingMatch.date} (৳${existingMatch.amount.toLocaleString()} - ${existingMatch.description})`;
        duplicateReasonBn = `${existingMatch.date} তারিখের পূর্বের এন্ট্রির সাথে হুবহু মিল রয়েছে (৳${existingMatch.amount.toLocaleString()})।`;
        matchedExistingTx = existingMatch;
      }

      // Check duplicate within the same uploaded file
      const rowKey = `${parsedTx.date}_${parsedTx.amount}_${parsedTx.type}_${cleanDesc.toLowerCase()}`;
      if (batchKeys.has(rowKey)) {
        isPotentialDuplicate = true;
        duplicateReason = duplicateReason || 'Duplicate entry found multiple times in this uploaded file.';
        duplicateReasonBn = duplicateReasonBn || 'একই ফাইলে এই লেনদেনটি একাধিকবার রয়েছে।';
      }
      batchKeys.add(rowKey);
    }

    if (isValid) {
      validCount++;
      if (isPotentialDuplicate) {
        duplicateCount++;
      }
    } else {
      invalidCount++;
    }

    records.push({
      rowIndex,
      raw: row,
      parsed: parsedTx,
      isValid,
      errors,
      isPotentialDuplicate,
      duplicateReason,
      duplicateReasonBn,
      matchedExistingTx,
      // By default, select valid rows that are not duplicates. User can explicitly toggle them.
      selectedForImport: isValid && !isPotentialDuplicate,
    });
  });

  return {
    totalRows: rows.length,
    validCount,
    invalidCount,
    duplicateCount,
    records,
  };
}

// ============================================================================
// 5. FULL PROFILE & APPLICATION SETTINGS STRUCTURED CSV BACKUP
// ============================================================================

export function generateProfileAndSettingsCSV(
  profile: BusinessProfile,
  appSettings: AppSettings,
  language: Language = 'bn'
): string {
  const isBn = language === 'bn';
  const curCode = profile.currency || appSettings.currency || 'BDT';
  const curSym = profile.currencySymbol || appSettings.customCurrencySymbol || '৳';

  const headers = isBn
    ? ['বিভাগ (Section)', 'কী (Field Key)', 'বিবরণ (Setting / Field)', 'মান (Value)', 'একক / নোট (Unit / Info)']
    : ['Section', 'Field Key', 'Setting / Field Label', 'Value', 'Unit / Notes'];

  const boolLabel = (val: boolean) => (isBn ? (val ? 'সক্রিয় (Enabled)' : 'বন্ধ (Disabled)') : val ? 'Enabled' : 'Disabled');

  const rows: (string | number | boolean | null | undefined)[][] = [
    // Business Identity & Legal
    ['Business Profile', 'id', isBn ? 'ব্যবসা আইডি' : 'Workspace ID', profile.id, 'Identifier'],
    ['Business Profile', 'nameBn', isBn ? 'প্রতিষ্ঠানের নাম (বাংলা)' : 'Business Name (Bangla)', profile.nameBn, 'Text'],
    ['Business Profile', 'name', isBn ? 'প্রতিষ্ঠানের নাম (ইংরেজি)' : 'Business Name (English)', profile.name, 'Text'],
    ['Business Profile', 'ownerName', isBn ? 'স্বত্বাধিকারীর নাম' : 'Owner / Proprietor', profile.ownerName || '-', 'Contact'],
    ['Business Profile', 'industryBn', isBn ? 'ব্যবসার ধরন (বাংলা)' : 'Industry (Bangla)', profile.industryBn, 'Category'],
    ['Business Profile', 'industry', isBn ? 'ব্যবসার ধরন (ইংরেজি)' : 'Industry (English)', profile.industry, 'Category'],
    ['Business Profile', 'location', isBn ? 'ঠিকানা / এলাকা' : 'Location & Address', profile.location, 'Address'],
    ['Business Profile', 'phone', isBn ? 'ফোন / হেল্পলাইন' : 'Phone / Helpline', profile.phone || '-', 'Phone'],
    ['Business Profile', 'email', isBn ? 'ইমেইল' : 'Email Address', profile.email || '-', 'Email'],
    ['Business Profile', 'binOrTin', isBn ? 'ট্রেড লাইসেন্স / BIN / TIN' : 'Trade License / BIN / TIN', profile.binOrTin || '-', 'Tax ID'],
    ['Business Profile', 'currency', isBn ? 'ব্যবসার মুদ্রা' : 'Business Currency', `${curCode} (${curSym})`, 'Currency'],

    // Liquid Channels & Baselines
    ['Liquid Balances & MFS', 'cashInHand', isBn ? 'হাতে নগদ ড্রয়ার' : 'Cash in Hand', profile.cashInHand ?? 0, curCode],
    ['Liquid Balances & MFS', 'bkashBalance', isBn ? 'বিকাশ ব্যালেন্স' : 'bKash Balance', profile.bkashBalance ?? 0, curCode],
    ['Liquid Balances & MFS', 'nagadBalance', isBn ? 'নগদ ব্যালেন্স' : 'Nagad Balance', profile.nagadBalance ?? 0, curCode],
    ['Liquid Balances & MFS', 'bankBalance', isBn ? 'ব্যাংক ব্যালেন্স' : 'Bank Balance', profile.bankBalance ?? 0, curCode],
    ['Liquid Balances & MFS', 'currentCashBalance', isBn ? 'মোট নগদ তহবিল' : 'Total Liquid Cash', profile.currentCashBalance ?? 0, curCode],
    ['Liquid Balances & MFS', 'bkashNumber', isBn ? 'বিকাশ পেমেন্ট নম্বর' : 'bKash Payment Number', profile.bkashNumber || '-', 'MFS'],
    ['Liquid Balances & MFS', 'nagadNumber', isBn ? 'নগদ পেমেন্ট নম্বর' : 'Nagad Payment Number', profile.nagadNumber || '-', 'MFS'],
    ['Liquid Balances & MFS', 'mfsFeePercent', isBn ? 'MFS ক্যাশআউট চার্জ (%)' : 'MFS Cashout Fee', profile.mfsFeePercent ?? 1.85, '%'],

    // Financial Policies
    ['Financial Policies', 'monthlyRevenueAverage', isBn ? 'গড় মাসিক বিক্রি' : 'Avg Monthly Revenue', profile.monthlyRevenueAverage ?? 0, curCode],
    ['Financial Policies', 'monthlyBurnRate', isBn ? 'গড় মাসিক খরচ' : 'Avg Monthly Burn Rate', profile.monthlyBurnRate ?? 0, curCode],
    ['Financial Policies', 'dailySalesAverage', isBn ? 'দৈনিক বিক্রয় লক্ষ্য' : 'Target Daily Sales', profile.dailySalesAverage ?? 0, curCode],
    ['Financial Policies', 'targetReserveMonths', isBn ? 'টার্গেট ক্যাশ রিজার্ভ' : 'Target Cash Buffer', profile.targetReserveMonths ?? 2, 'Months'],
    ['Financial Policies', 'vatPercent', isBn ? 'ডিফল্ট ভ্যাট / ট্যাক্স' : 'Default VAT / Tax', profile.vatPercent ?? 0, '%'],
    ['Financial Policies', 'defaultCreditTermsDays', isBn ? 'গ্রাহক বাকির ডিফল্ট মেয়াদ' : 'Default Credit Terms', profile.defaultCreditTermsDays ?? 14, 'Days'],
    ['Financial Policies', 'fiscalYearStartMonth', isBn ? 'অর্থবছর শুরু' : 'Fiscal Year Cycle', profile.fiscalYearStartMonth || 'july', 'Calendar'],
    ['Financial Policies', 'invoiceFooterNote', isBn ? 'ইনভয়েস শর্তাবলী ফুটনোট' : 'Invoice Footer Note', profile.invoiceFooterNote || '-', 'Text'],

    // Application Settings
    ['Application Settings', 'theme', isBn ? 'থিম মোড' : 'Theme Mode', appSettings.theme, 'dark | light | system'],
    ['Application Settings', 'accentColor', isBn ? 'অ্যাক্সেন্ট কালার' : 'Accent Color', appSettings.accentColor, 'Hex Color'],
    ['Application Settings', 'fontScalePercent', isBn ? 'ফন্ট সাইজ স্কেল' : 'Font Size Scale', appSettings.fontScalePercent, '%'],
    ['Application Settings', 'language', isBn ? 'অ্যাপের ভাষা' : 'Interface Language', appSettings.language === 'bn' ? 'বাংলা (bn)' : 'English (en)', 'Locale'],
    ['Application Settings', 'currency', isBn ? 'মুদ্রা নির্বাচন' : 'Selected Currency', appSettings.currency, curSym],
    ['Application Settings', 'customCurrencyCode', isBn ? 'কাস্টম মুদ্রা কোড' : 'Custom Currency Code', appSettings.customCurrencyCode, 'Code'],
    ['Application Settings', 'customCurrencySymbol', isBn ? 'কাস্টম মুদ্রা প্রতীক' : 'Custom Currency Symbol', appSettings.customCurrencySymbol, 'Symbol'],
    ['Application Settings', 'currencyGrouping', isBn ? 'সংখ্যা গ্রুপিং স্টাইল' : 'Digit Grouping Style', appSettings.currencyGrouping, 'Format'],
    ['Application Settings', 'decimalPlaces', isBn ? 'দশমিক ঘর (Decimals)' : 'Decimal Places', appSettings.decimalPlaces, 'Digits'],
    ['Application Settings', 'numeralPreference', isBn ? 'টাকা ও সংখ্যার ধরন' : 'Numeral Digits', appSettings.numeralPreference, 'auto | bn | en'],
    ['Application Settings', 'dateFormat', isBn ? 'তারিখ ফরম্যাট' : 'Date Format', appSettings.dateFormat, 'Format'],
    ['Application Settings', 'uiDensity', isBn ? 'স্ক্রিন ঘনত্ব (UI Density)' : 'Interface Density', appSettings.uiDensity, 'Layout'],
    ['Application Settings', 'defaultReportPeriod', isBn ? 'ডিফল্ট রিপোর্ট সময়কাল' : 'Default Reports Period', appSettings.defaultReportPeriod, 'Period'],
    ['Application Settings', 'customReportRange', isBn ? 'কাস্টম রিপোর্ট রেঞ্জ' : 'Custom Report Date Range', `${appSettings.customReportStartDate} -> ${appSettings.customReportEndDate}`, 'YYYY-MM-DD'],
    ['Application Settings', 'lowCashAlertThreshold', isBn ? 'লো-ক্যাশ সতর্কতা সীমা' : 'Low Cash Alert Threshold', appSettings.lowCashAlertThreshold, curCode],
    ['Application Settings', 'minRunwayMonths', isBn ? 'ন্যূনতম ক্যাশ রানওয়ে' : 'Minimum Safe Runway', appSettings.minRunwayMonths, 'Months'],
    ['Application Settings', 'budgetThresholdPercent', isBn ? 'বাজেট সতর্কতা সীমা' : 'Budget Alert Threshold', appSettings.budgetThresholdPercent, '%'],
    ['Application Settings', 'overdueGraceDays', isBn ? 'বাকি মেয়াদোত্তীর্ণ গ্রেস দিন' : 'Overdue Grace Period', appSettings.overdueGraceDays, 'Days'],
    ['Application Settings', 'supplierAdvanceNoticeDays', isBn ? 'সাপ্লায়ার বিল আগাম নোটিশ' : 'Supplier Bill Notice', appSettings.supplierAdvanceNoticeDays, 'Days'],
    ['Application Settings', 'enableDueAlerts', isBn ? 'মেয়াদোত্তীর্ণ বাকি অ্যালার্ট' : 'Overdue Due Alerts', boolLabel(appSettings.enableDueAlerts), 'Toggle'],
    ['Application Settings', 'enableBudgetAlerts', isBn ? 'বাজেট সীমা সতর্কতা' : 'Budget Limit Alerts', boolLabel(appSettings.enableBudgetAlerts), 'Toggle'],
    ['Application Settings', 'enableCashRunwayAlerts', isBn ? 'নগদ ঘাটতি ও রানওয়ে অ্যালার্ট' : 'Cash Shortfall Alerts', boolLabel(appSettings.enableCashRunwayAlerts), 'Toggle'],
    ['Application Settings', 'enableAutoDbSync', isBn ? 'স্বয়ংক্রিয় ডাটাবেজ সিঙ্ক' : 'Auto Database Sync', boolLabel(appSettings.enableAutoDbSync), 'Toggle'],
  ];

  return buildStructuredCsv(headers, rows);
}

export function downloadProfileAndSettingsCSV(
  profile: BusinessProfile,
  appSettings: AppSettings,
  language: Language = 'bn',
  filename?: string
): string {
  const finalName = filename || `SME-Profile-Settings-Backup-${profile.id}.csv`;
  if (typeof window === 'undefined') return finalName;

  const csvContent = generateProfileAndSettingsCSV(profile, appSettings, language);
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', finalName);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return finalName;
}

