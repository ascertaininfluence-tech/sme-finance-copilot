import { describe, it, expect, beforeEach } from 'vitest';
import { StorageService, DEFAULT_APP_SETTINGS } from '../services/storage-service';
import { buildPdfFromJpegDataUrls } from './pdf-export';
import { generateProfileAndSettingsCSV } from './csv-engine';
import { BusinessProfile } from './types';
import {
  formatTaka,
  formatDateBD,
  setDisplayPreferences,
  SUPPORTED_CURRENCIES,
  getCurrencyMeta,
} from './i18n';
import {
  getLegalDisclaimerText,
  LEGAL_DISCLAIMER_BN,
  LEGAL_DISCLAIMER_EN,
} from './legal-disclaimer';

function createMemoryStorage(): Storage {
  let store: Record<string, string> = {};
  return {
    get length() {
      return Object.keys(store).length;
    },
    clear() {
      store = {};
    },
    getItem(key: string) {
      return Object.prototype.hasOwnProperty.call(store, key) ? store[key] : null;
    },
    key(index: number) {
      return Object.keys(store)[index] ?? null;
    },
    removeItem(key: string) {
      delete store[key];
    },
    setItem(key: string, value: string) {
      store[key] = String(value);
    },
  };
}

describe('Multi-Business Workspace Isolation (StorageService)', () => {
  beforeEach(() => {
    const mem = createMemoryStorage();
    (globalThis as unknown as { window: unknown; localStorage: Storage }).window = {
      localStorage: mem,
    };
    (globalThis as unknown as { localStorage: Storage }).localStorage = mem;
  });

  it('creates an isolated custom business workspace without leaking Shobuj Mart demo records', () => {
    // Load default preset first
    const demo = StorageService.resetToPreset('shobuj_mart');
    expect(demo.customerDues.length).toBeGreaterThan(0);
    expect(demo.transactions.length).toBeGreaterThan(0);

    const newBiz: BusinessProfile = {
      id: '',
      name: 'Padma Traders',
      nameBn: 'পদ্মা ট্রেডার্স',
      industry: 'Wholesale & Trade',
      industryBn: 'পাইকারি ও ট্রেডিং',
      location: 'Rajshahi',
      currency: 'BDT',
      currencySymbol: '৳',
      cashInHand: 40000,
      bkashBalance: 15000,
      nagadBalance: 5000,
      bankBalance: 100000,
      currentCashBalance: 0,
      monthlyRevenueAverage: 450000,
      monthlyBurnRate: 320000,
      targetReserveMonths: 2,
      dailySalesAverage: 15000,
    };

    const created = StorageService.createBusinessWorkspace(newBiz, { language: 'bn' });
    expect(created.presetKey).toMatch(/^biz_/);
    expect(created.profile.id).toBe(created.presetKey);
    expect(created.profile.currentCashBalance).toBe(160000);
    expect(created.customerDues).toEqual([]);
    expect(created.supplierPayables).toEqual([]);
    expect(created.transactions).toEqual([]);

    // Reloading from storage restores custom workspace cleanly
    const reloaded = StorageService.loadState();
    expect(reloaded.presetKey).toBe(created.presetKey);
    expect(reloaded.profile.name).toBe('Padma Traders');
    expect(reloaded.customerDues).toEqual([]);
  });

  it('preserves custom business ledger when switching between demo preset and custom workspace', () => {
    const biz = StorageService.createBusinessWorkspace({
      id: '',
      name: 'Surma Pharmacy',
      nameBn: 'সুরমা ফার্মেসি',
      industry: 'Pharmacy',
      industryBn: 'ফার্মেসি',
      location: 'Sylhet',
      currency: 'BDT',
      currencySymbol: '৳',
      cashInHand: 20000,
      bkashBalance: 5000,
      nagadBalance: 0,
      bankBalance: 25000,
      currentCashBalance: 50000,
      monthlyRevenueAverage: 250000,
      monthlyBurnRate: 180000,
      targetReserveMonths: 2,
      dailySalesAverage: 8300,
    });

    StorageService.saveState({
      transactions: [
        {
          id: 'tx-custom-1',
          date: '2026-10-12',
          description: 'Medicine Sale',
          amount: 12000,
          type: 'inflow',
          category: 'বিক্রি (Sales / Revenue)',
          paymentMethod: 'cash',
          status: 'cleared',
        },
      ],
    });

    // Switch to demo preset
    const demoState = StorageService.switchWorkspace('bhai_bhai_store');
    expect(demoState.presetKey).toBe('bhai_bhai_store');
    expect(demoState.transactions.length).toBeGreaterThan(1);

    // Switch back to custom business
    const restoredCustom = StorageService.switchWorkspace(biz.presetKey);
    expect(restoredCustom.presetKey).toBe(biz.presetKey);
    expect(restoredCustom.profile.nameBn).toBe('সুরমা ফার্মেসি');
    expect(restoredCustom.transactions).toHaveLength(1);
    expect(restoredCustom.transactions[0].id).toBe('tx-custom-1');

    // Delete custom workspace removes it cleanly and falls back safely
    const afterDelete = StorageService.deleteCustomWorkspace(biz.presetKey);
    expect(afterDelete?.presetKey).toBe('shobuj_mart');
    expect(StorageService.listCustomProfiles()).toHaveLength(0);
  });
});

describe('Unicode A4 PDF Binary Builder', () => {
  it('builds a valid multi-page PDF-1.4 document with JPEG XObjects and xref table', () => {
    const dummyJpegBase64 = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0xff, 0xd9]).toString('base64');
    const dataUrl = `data:image/jpeg;base64,${dummyJpegBase64}`;

    const pdfBytes = buildPdfFromJpegDataUrls([
      { dataUrl, widthPx: 1240, heightPx: 1754 },
      { dataUrl, widthPx: 1240, heightPx: 1754 },
    ]);

    const text = Buffer.from(pdfBytes).toString('latin1');
    expect(text.startsWith('%PDF-1.4')).toBe(true);
    expect(text).toContain('/Type /Catalog');
    expect(text).toContain('/Count 2');
    expect(text).toContain('/Filter /DCTDecode');
    expect(text).toContain('xref');
    expect(text.trimEnd().endsWith('%%EOF')).toBe(true);
  });
});

describe('Business Profile Extended Fields & Application Settings', () => {
  beforeEach(() => {
    const mem = createMemoryStorage();
    (globalThis as unknown as { window: unknown; localStorage: Storage }).window = {
      localStorage: mem,
    };
    (globalThis as unknown as { localStorage: Storage }).localStorage = mem;
    setDisplayPreferences({
      numeralPreference: 'auto',
      dateFormat: 'BD',
      currencyCode: 'BDT',
      currencySymbol: '৳',
      currencyGrouping: 'auto',
      decimalPlaces: 0,
    });
  });

  it('persists AppSettings including Light/Dark/System theme, formatting, density, and alert thresholds', () => {
    const initial = StorageService.loadAppSettings();
    expect(initial).toEqual(DEFAULT_APP_SETTINGS);

    const updated = StorageService.saveAppSettings({
      theme: 'light',
      language: 'en',
      numeralPreference: 'en',
      dateFormat: 'ISO',
      uiDensity: 'compact',
      defaultReportPeriod: 'last_30_days',
      lowCashAlertThreshold: 40000,
      enableDueAlerts: false,
      enableAutoDbSync: false,
    });

    expect(updated.theme).toBe('light');
    expect(updated.uiDensity).toBe('compact');
    expect(updated.lowCashAlertThreshold).toBe(40000);

    const reloaded = StorageService.loadAppSettings();
    expect(reloaded.theme).toBe('light');
    expect(reloaded.language).toBe('en');
    expect(reloaded.numeralPreference).toBe('en');
    expect(reloaded.dateFormat).toBe('ISO');
    expect(reloaded.defaultReportPeriod).toBe('last_30_days');
    expect(reloaded.enableDueAlerts).toBe(false);
    expect(reloaded.enableAutoDbSync).toBe(false);

    const reset = StorageService.resetAppSettings();
    expect(reset).toEqual(DEFAULT_APP_SETTINGS);
  });

  it('preserves extended BusinessProfile fields (owner, phone, MFS, BIN/TIN, VAT, credit terms, invoice footer)', () => {
    const created = StorageService.createBusinessWorkspace({
      id: '',
      name: 'Jamuna Hardware',
      nameBn: 'যমুনা হার্ডওয়্যার',
      industry: 'Hardware & Tools',
      industryBn: 'হার্ডওয়্যার ও যন্ত্রপাতি',
      location: 'Nawabpur, Dhaka',
      currency: 'BDT',
      currencySymbol: '৳',
      cashInHand: 35000,
      bkashBalance: 12000,
      nagadBalance: 8000,
      bankBalance: 65000,
      currentCashBalance: 120000,
      monthlyRevenueAverage: 500000,
      monthlyBurnRate: 350000,
      targetReserveMonths: 2,
      dailySalesAverage: 16500,
      ownerName: 'Md. Karim Uddin',
      phone: '01711-223344',
      email: 'sales@jamunahardware.bd',
      binOrTin: 'BIN-00491234-0102',
      bkashNumber: '01711-998877',
      nagadNumber: '01811-556677',
      vatPercent: 7.5,
      mfsFeePercent: 1.85,
      defaultCreditTermsDays: 30,
      fiscalYearStartMonth: 'july',
      invoiceFooterNote: 'Goods returnable within 7 days with original receipt.',
    });

    expect(created.profile.ownerName).toBe('Md. Karim Uddin');
    expect(created.profile.bkashNumber).toBe('01711-998877');
    expect(created.profile.vatPercent).toBe(7.5);
    expect(created.profile.defaultCreditTermsDays).toBe(30);

    const reloaded = StorageService.loadState();
    expect(reloaded.profile.binOrTin).toBe('BIN-00491234-0102');
    expect(reloaded.profile.invoiceFooterNote).toBe(
      'Goods returnable within 7 days with original receipt.'
    );
  });

  it('formats currency digits and dates according to numeralPreference and dateFormat', () => {
    setDisplayPreferences({ numeralPreference: 'en', dateFormat: 'ISO' });
    expect(formatTaka(12500, 'bn')).toBe('৳12,500');
    expect(formatDateBD('2026-10-12', 'bn')).toBe('2026-10-12');

    setDisplayPreferences({ numeralPreference: 'bn', dateFormat: 'BD' });
    expect(formatTaka(12500, 'en')).toBe('৳১২,৫০০');
    expect(formatDateBD('2026-10-12', 'en')).toBe('১২ Oct, ২০২৬');
  });

  it('supports selectable currencies in AppSettings, BusinessProfile creation, and formatting', () => {
    expect(SUPPORTED_CURRENCIES.some((c) => c.code === 'USD' && c.symbol === '$')).toBe(true);
    expect(getCurrencyMeta('EUR').symbol).toBe('€');
    expect(getCurrencyMeta('unknown').code).toBe('BDT');

    // International 3-digit grouping for USD / EUR vs South Asian grouping for BDT / INR
    setDisplayPreferences({ numeralPreference: 'en', currencyCode: 'USD' });
    expect(formatTaka(1500000, 'en')).toBe('$1,500,000');

    setDisplayPreferences({ numeralPreference: 'bn', currencyCode: 'EUR' });
    expect(formatTaka(150000, 'bn')).toBe('€১৫০,০০০');

    setDisplayPreferences({ numeralPreference: 'en', currencyCode: 'INR' });
    expect(formatTaka(150000, 'en')).toBe('₹1,50,000');

    // AppSettings persists chosen currency
    const savedSettings = StorageService.saveAppSettings({ currency: 'USD' });
    expect(savedSettings.currency).toBe('USD');
    expect(StorageService.loadAppSettings().currency).toBe('USD');

    // Creating a business workspace derives matching currencySymbol automatically
    const eurBiz = StorageService.createBusinessWorkspace({
      id: '',
      name: 'Dhaka Export EU',
      nameBn: 'ঢাকা এক্সপোর্ট ইইউ',
      industry: 'Export',
      industryBn: 'রপ্তানি',
      location: 'Uttara, Dhaka',
      currency: 'EUR',
      currencySymbol: '',
      cashInHand: 1000,
      bkashBalance: 0,
      nagadBalance: 0,
      bankBalance: 5000,
      currentCashBalance: 6000,
      monthlyRevenueAverage: 12000,
      monthlyBurnRate: 7000,
      targetReserveMonths: 2,
      dailySalesAverage: 400,
    });
    expect(eurBiz.profile.currency).toBe('EUR');
    expect(eurBiz.profile.currencySymbol).toBe('€');
  });

  it('supports custom AppSettings options, custom currency/decimals/date formats, and CSV backup export', () => {
    const customSettings = StorageService.saveAppSettings({
      theme: 'system',
      accentColor: '#3b82f6',
      fontScalePercent: 110,
      currency: 'CUSTOM',
      customCurrencyCode: 'CAD',
      customCurrencySymbol: 'C$',
      currencyGrouping: 'international',
      decimalPlaces: 2,
      dateFormat: 'DMY',
      uiDensity: 'spacious',
      defaultReportPeriod: 'custom',
      customReportStartDate: '2026-09-01',
      customReportEndDate: '2026-09-30',
      lowCashAlertThreshold: 55000,
      minRunwayMonths: 3.5,
      budgetThresholdPercent: 75,
      overdueGraceDays: 5,
      supplierAdvanceNoticeDays: 10,
    });

    const reloaded = StorageService.loadAppSettings();
    expect(reloaded.accentColor).toBe('#3b82f6');
    expect(reloaded.fontScalePercent).toBe(110);
    expect(reloaded.currency).toBe('CUSTOM');
    expect(reloaded.customCurrencyCode).toBe('CAD');
    expect(reloaded.customCurrencySymbol).toBe('C$');
    expect(reloaded.decimalPlaces).toBe(2);
    expect(reloaded.dateFormat).toBe('DMY');
    expect(reloaded.uiDensity).toBe('spacious');
    expect(reloaded.defaultReportPeriod).toBe('custom');
    expect(reloaded.minRunwayMonths).toBe(3.5);
    expect(reloaded.budgetThresholdPercent).toBe(75);
    expect(reloaded.overdueGraceDays).toBe(5);
    expect(reloaded.supplierAdvanceNoticeDays).toBe(10);

    const meta = getCurrencyMeta('CUSTOM', 'CAD', 'C$');
    expect(meta.code).toBe('CAD');
    expect(meta.symbol).toBe('C$');

    setDisplayPreferences({
      numeralPreference: 'en',
      currencyCode: meta.code,
      currencySymbol: meta.symbol,
      currencyGrouping: 'international',
      decimalPlaces: 2,
      dateFormat: 'DMY',
    });
    expect(formatTaka(125000.5, 'en')).toBe('C$125,000.50');
    expect(formatDateBD('2026-10-05', 'en')).toBe('05/10/2026');

    setDisplayPreferences({ dateFormat: 'MDY', numeralPreference: 'en' });
    expect(formatDateBD('2026-10-05', 'en')).toBe('10/05/2026');

    const demo = StorageService.resetToPreset('shobuj_mart');
    const csv = generateProfileAndSettingsCSV(demo.profile, customSettings, 'en');
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain('Business Profile');
    expect(csv).toContain('Application Settings');
    expect(csv).toContain('#3b82f6');
    expect(csv).toContain('C$');
    expect(csv).toContain('2026-09-01 -> 2026-09-30');
    expect(csv).toContain(LEGAL_DISCLAIMER_EN);
    expect(csv).toContain(LEGAL_DISCLAIMER_BN);
    expect(getLegalDisclaimerText('en')).toBe(
      'Legal & Trademark Disclaimer: bKash, Nagad, and Rocket are registered trademarks of their respective owners. SME Finance Copilot is an independent financial analytics tool and is not officially affiliated with or endorsed by these providers. Financial outputs are informational only and not certified accounting or legal advice. Preset profiles (e.g., Shobuj Mart) represent simulated demo data.'
    );
    expect(getLegalDisclaimerText('bn')).toBe(LEGAL_DISCLAIMER_BN);
  });
});
