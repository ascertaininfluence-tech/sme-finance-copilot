import { describe, it, expect } from 'vitest';
import {
  sanitizeCSVField,
  generateTransactionsCSV,
  generateSampleCSVTemplate,
  parseCSVString,
  autoDetectColumnMappings,
  normalizeDate,
  normalizeAmount,
  validateCSVRecords,
  ColumnMappingConfig,
} from './csv-engine';
import { Transaction } from './types';
import { LEGAL_DISCLAIMER_BN, LEGAL_DISCLAIMER_EN } from './legal-disclaimer';

describe('CSV Engine - Import, Export, Sanitization & Duplicate Detection', () => {
  describe('Formula Injection Sanitization', () => {
    it('prepends single quote to values starting with =, +, -, @, |, % or tabs', () => {
      expect(sanitizeCSVField('=cmd|"/C calc"!A0')).toBe(`"'=cmd|""/C calc""!A0"`);
      expect(sanitizeCSVField('+12345')).toBe(`"'+12345"`);
      expect(sanitizeCSVField('-500')).toBe(`"'-500"`);
      expect(sanitizeCSVField('@SUM(A1:A10)')).toBe(`"'@SUM(A1:A10)"`);
      expect(sanitizeCSVField('\tmalicious')).toBe(`"'\tmalicious"`);
      expect(sanitizeCSVField('|cmd')).toBe(`"'|cmd"`);
    });

    it('handles benign normal text without formula prefix', () => {
      expect(sanitizeCSVField('Daily Sales Revenue')).toBe('"Daily Sales Revenue"');
      expect(sanitizeCSVField('নগদ ক্যাশ বিক্রয়')).toBe('"নগদ ক্যাশ বিক্রয়"');
      expect(sanitizeCSVField(12500)).toBe('"12500"');
    });

    it('escapes internal double quotes properly', () => {
      expect(sanitizeCSVField('He said "Hello"')).toBe('"He said ""Hello"""');
    });
  });

  describe('CSV Generation & Template', () => {
    const mockTxs: Transaction[] = [
      {
        id: 'tx-01',
        date: '2026-10-14',
        description: 'Customer Payment - Karim',
        category: 'বিক্রি (Sales / Revenue)',
        amount: 15000,
        type: 'inflow',
        paymentMethod: 'cash',
        referenceNumber: 'INV-101',
        status: 'cleared',
      },
      {
        id: 'tx-02',
        date: '2026-10-13',
        description: '=HYPERLINK("http://evil.com","Click")',
        category: 'অন্যান্য খরচ (Miscellaneous)',
        amount: 2500,
        type: 'outflow',
        paymentMethod: 'bkash_merchant',
        status: 'cleared',
      },
    ];

    it('generates CSV with UTF-8 BOM and sanitizes formula injection', () => {
      const csv = generateTransactionsCSV(mockTxs);
      expect(csv.charCodeAt(0)).toBe(0xfeff); // BOM
      expect(csv).toContain('"Transaction ID","Date (YYYY-MM-DD)"');
      expect(csv).toContain('15000');
      // The malicious description must be safely escaped with single quote
      expect(csv).toContain(`"'=HYPERLINK`);
      // Bilingual Legal & Trademark Disclaimer footer must be present and rectangular
      expect(csv).toContain(LEGAL_DISCLAIMER_EN);
      expect(csv).toContain(LEGAL_DISCLAIMER_BN);
      const parsed = parseCSVString(csv);
      expect(parsed.errors).toEqual([]);
      for (const row of parsed.rawRows) {
        expect(row.length).toBe(parsed.headers.length);
      }
    });

    it('generates downloadable sample CSV template', () => {
      const template = generateSampleCSVTemplate();
      expect(template.charCodeAt(0)).toBe(0xfeff);
      expect(template).toContain('Date');
      expect(template).toContain('Amount');
      expect(template).toContain('Type');
      expect(template).toContain('বিক্রি (Sales / Revenue)');
    });
  });

  describe('CSV Parser', () => {
    it('correctly parses standard and multiline CSV with quotes and commas', () => {
      const sample = `Date,Description,Amount,Type\r\n2026-10-14,"Eggs, Milk and Bread",550,outflow\r\n2026-10-15,"Rice ""Miniket""",2400,outflow`;
      const result = parseCSVString(sample);

      expect(result.errors.length).toBe(0);
      expect(result.headers).toEqual(['Date', 'Description', 'Amount', 'Type']);
      expect(result.rows.length).toBe(2);
      expect(result.rows[0]['Description']).toBe('Eggs, Milk and Bread');
      expect(result.rows[1]['Description']).toBe('Rice "Miniket"');
    });

    it('strips UTF-8 BOM cleanly', () => {
      const sample = `\uFEFFDate,Amount\r\n2026-10-14,1000`;
      const result = parseCSVString(sample);
      expect(result.headers[0]).toBe('Date');
    });
  });

  describe('Auto-detection & Date / Amount Normalization', () => {
    it('detects Bangla and English column headers accurately', () => {
      const headersEn = ['TxDate', 'Particulars', 'Total Amount', 'Debit/Credit', 'Account Head', 'Payment Mode'];
      const mappedEn = autoDetectColumnMappings(headersEn);
      expect(mappedEn.date).toBe('TxDate');
      expect(mappedEn.description).toBe('Particulars');
      expect(mappedEn.amount).toBe('Total Amount');
      expect(mappedEn.type).toBe('Debit/Credit');
      expect(mappedEn.category).toBe('Account Head');
      expect(mappedEn.paymentMethod).toBe('Payment Mode');

      const headersBn = ['তারিখ', 'বিবরণ', 'টাকা', 'ধরন', 'খাত', 'মাধ্যম'];
      const mappedBn = autoDetectColumnMappings(headersBn);
      expect(mappedBn.date).toBe('তারিখ');
      expect(mappedBn.description).toBe('বিবরণ');
      expect(mappedBn.amount).toBe('টাকা');
      expect(mappedBn.type).toBe('ধরন');
      expect(mappedBn.category).toBe('খাত');
      expect(mappedBn.paymentMethod).toBe('মাধ্যম');
    });

    it('normalizes dates from multiple formats and rejects invalid dates', () => {
      expect(normalizeDate('2026-10-14').dateStr).toBe('2026-10-14');
      expect(normalizeDate('14/10/2026').dateStr).toBe('2026-10-14');
      expect(normalizeDate('14-10-2026').dateStr).toBe('2026-10-14');

      // Invalid calendar date
      expect(normalizeDate('2026-02-31').dateStr).toBeNull();
      expect(normalizeDate('invalid-date').dateStr).toBeNull();
    });

    it('normalizes amount by stripping BDT ৳ symbols, commas and whitespace', () => {
      expect(normalizeAmount('৳ 15,000.50').amount).toBe(15000.5);
      expect(normalizeAmount('24000').amount).toBe(24000);
      expect(normalizeAmount('0').amount).toBeNull();
      expect(normalizeAmount('-500').amount).toBeNull();
      expect(normalizeAmount('not-a-number').amount).toBeNull();
    });
  });

  describe('Validation & Duplicate Detection', () => {
    const existingTransactions: Transaction[] = [
      {
        id: 'tx-existing-1',
        date: '2026-10-10',
        description: 'Monthly Shop Rent',
        category: 'দোকান ভাড়া ও বিদ্যুৎ (Shop Rent & Electricity)',
        amount: 25000,
        type: 'outflow',
        paymentMethod: 'bank',
        status: 'cleared',
      },
    ];

    const mapping: ColumnMappingConfig = {
      date: 'Date',
      description: 'Description',
      amount: 'Amount',
      type: 'Type',
      category: 'Category',
      paymentMethod: 'Method',
    };

    it('detects duplicates matching existing ledger records', () => {
      const candidateRows = [
        {
          Date: '2026-10-10',
          Description: 'Monthly Shop Rent',
          Amount: '25000',
          Type: 'outflow',
          Category: 'দোকান ভাড়া',
          Method: 'bank',
        },
        {
          Date: '2026-10-12',
          Description: 'Fresh Stock Wholesale',
          Amount: '18000',
          Type: 'outflow',
          Category: 'মালের ক্রয়মূল্য',
          Method: 'cash',
        },
      ];

      const summary = validateCSVRecords(candidateRows, mapping, existingTransactions);

      expect(summary.totalRows).toBe(2);
      expect(summary.validCount).toBe(2);
      expect(summary.duplicateCount).toBe(1);

      const dupRow = summary.records.find((r) => r.isPotentialDuplicate);
      expect(dupRow).toBeDefined();
      expect(dupRow?.duplicateReason).toContain('Matches existing record');
      // By default duplicates should not be selected silently
      expect(dupRow?.selectedForImport).toBe(false);

      const freshRow = summary.records.find((r) => !r.isPotentialDuplicate);
      expect(freshRow?.selectedForImport).toBe(true);
    });

    it('rejects invalid rows and never allows them to be selected for import', () => {
      const candidateRows = [
        {
          Date: 'invalid-date',
          Description: '',
          Amount: '-500',
          Type: 'outflow',
        },
      ];

      const summary = validateCSVRecords(candidateRows, mapping, existingTransactions);
      expect(summary.invalidCount).toBe(1);
      expect(summary.records[0].isValid).toBe(false);
      expect(summary.records[0].selectedForImport).toBe(false);
      expect(summary.records[0].errors.length).toBeGreaterThanOrEqual(2);
    });

    it('detects duplicates within the same uploaded file batch', () => {
      const candidateRows = [
        {
          Date: '2026-10-14',
          Description: 'Identical Entry',
          Amount: '5000',
          Type: 'inflow',
        },
        {
          Date: '2026-10-14',
          Description: 'Identical Entry',
          Amount: '5000',
          Type: 'inflow',
        },
      ];

      const summary = validateCSVRecords(candidateRows, mapping, []);
      expect(summary.duplicateCount).toBe(1);
      expect(summary.records[1].isPotentialDuplicate).toBe(true);
    });
  });
});
