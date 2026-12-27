import {
  AppSettings,
  BusinessProfile,
  CustomerDue,
  SupplierPayable,
  Transaction,
} from '../lib/types';
import { PRESETS } from '../lib/presets';
import { Language, getCurrencyMeta } from '../lib/i18n';

const STORAGE_KEYS = {
  PROFILE: 'sme_copilot_profile_v1',
  DUES: 'sme_copilot_dues_v1',
  PAYABLES: 'sme_copilot_payables_v1',
  TRANSACTIONS: 'sme_copilot_transactions_v1',
  LANGUAGE: 'sme_copilot_lang_v1',
  PRESET_KEY: 'sme_copilot_preset_key_v1',
  BUDGET_LIMITS: 'sme_copilot_budget_limits_v1',
  REC_STATUSES: 'sme_copilot_rec_statuses_v1',
  CUSTOM_WORKSPACES: 'sme_copilot_custom_workspaces_v1',
  NOTIF_READ_IDS: 'sme_copilot_notif_read_ids_v1',
  NOTIF_DISMISSED_IDS: 'sme_copilot_notif_dismissed_ids_v1',
  NOTIF_PREFERENCES: 'sme_copilot_notif_prefs_v1',
  APP_SETTINGS: 'sme_copilot_app_settings_v1',
};

export const DEFAULT_APP_SETTINGS: AppSettings = {
  theme: 'dark',
  accentColor: '#14b8a6',
  fontScalePercent: 100,
  language: 'bn',
  currency: 'BDT',
  customCurrencyCode: 'BDT',
  customCurrencySymbol: '৳',
  currencyGrouping: 'auto',
  decimalPlaces: 0,
  numeralPreference: 'auto',
  dateFormat: 'BD',
  uiDensity: 'comfortable',
  defaultReportPeriod: 'this_month',
  customReportStartDate: '2026-10-01',
  customReportEndDate: '2026-10-31',
  lowCashAlertThreshold: 25000,
  minRunwayMonths: 2,
  budgetThresholdPercent: 80,
  overdueGraceDays: 0,
  supplierAdvanceNoticeDays: 7,
  enableDueAlerts: true,
  enableBudgetAlerts: true,
  enableCashRunwayAlerts: true,
  enableAutoDbSync: true,
};

export const DEFAULT_BUDGET_LIMITS: Record<string, number> = {
  'মালের ক্রয়মূল্য (COGS / Stock Purchase)': 240000,
  'কর্মচারীর বেতন (Staff Salary)': 45000,
  'দোকান ভাড়া ও বিদ্যুৎ (Shop Rent & Electricity)': 35000,
  'কুরিয়ার ও ডেলিভারি (Courier & Delivery)': 18000,
  'বিকাশ/নগদ ক্যাশআউট চার্জ (MFS Fees)': 6000,
  'প্যাকেজিং খরচ (Packaging)': 8000,
  'ফেসবুক বুস্টিং ও বিজ্ঞাপন (Marketing & Ads)': 15000,
  'অন্যান্য খরচ (Miscellaneous)': 12000,
};

export interface AppStateData {
  presetKey: string;
  profile: BusinessProfile;
  customerDues: CustomerDue[];
  supplierPayables: SupplierPayable[];
  transactions: Transaction[];
  language: Language;
  budgetLimits?: Record<string, number>;
  recommendationStatuses?: Record<string, 'active' | 'completed' | 'dismissed'>;
}

function readCustomWorkspacesMap(): Record<string, AppStateData> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.CUSTOM_WORKSPACES);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeCustomWorkspacesMap(map: Record<string, AppStateData>): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEYS.CUSTOM_WORKSPACES, JSON.stringify(map));
  } catch (e) {
    console.warn('StorageService: failed to save custom workspaces', e);
  }
}

export const StorageService = {
  getDefaultState(): AppStateData {
    const defaultData = PRESETS.shobuj_mart || PRESETS.bhai_bhai_store;
    return {
      presetKey: 'shobuj_mart',
      profile: defaultData.profile,
      customerDues: defaultData.customerDues,
      supplierPayables: defaultData.supplierPayables,
      transactions: defaultData.transactions,
      language: 'bn',
      budgetLimits: defaultData.budgetLimits ? { ...defaultData.budgetLimits } : { ...DEFAULT_BUDGET_LIMITS },
      recommendationStatuses: {},
    };
  },

  loadCustomWorkspaces(): Record<string, AppStateData> {
    return readCustomWorkspacesMap();
  },

  listCustomProfiles(): BusinessProfile[] {
    const map = readCustomWorkspacesMap();
    return Object.values(map)
      .map((ws) => ws?.profile)
      .filter((p): p is BusinessProfile => Boolean(p && p.id));
  },

  loadState(): AppStateData {
    if (typeof window === 'undefined') {
      return this.getDefaultState();
    }

    try {
      const savedPresetKey = localStorage.getItem(STORAGE_KEYS.PRESET_KEY) || 'shobuj_mart';
      const customMap = readCustomWorkspacesMap();
      const customWorkspace = !PRESETS[savedPresetKey] ? customMap[savedPresetKey] : undefined;
      const defaultData = PRESETS[savedPresetKey] || PRESETS.shobuj_mart;

      const savedProfile = localStorage.getItem(STORAGE_KEYS.PROFILE);
      const savedDues = localStorage.getItem(STORAGE_KEYS.DUES);
      const savedPayables = localStorage.getItem(STORAGE_KEYS.PAYABLES);
      const savedTransactions = localStorage.getItem(STORAGE_KEYS.TRANSACTIONS);
      const savedLang = localStorage.getItem(STORAGE_KEYS.LANGUAGE) as Language | null;
      const savedBudgets = localStorage.getItem(STORAGE_KEYS.BUDGET_LIMITS);
      const savedRecStatuses = localStorage.getItem(STORAGE_KEYS.REC_STATUSES);

      if (customWorkspace) {
        return {
          presetKey: savedPresetKey,
          profile: savedProfile ? JSON.parse(savedProfile) : customWorkspace.profile,
          customerDues: savedDues ? JSON.parse(savedDues) : customWorkspace.customerDues || [],
          supplierPayables: savedPayables ? JSON.parse(savedPayables) : customWorkspace.supplierPayables || [],
          transactions: savedTransactions ? JSON.parse(savedTransactions) : customWorkspace.transactions || [],
          language: savedLang === 'en' ? 'en' : savedLang === 'bn' ? 'bn' : customWorkspace.language || 'bn',
          budgetLimits: savedBudgets
            ? JSON.parse(savedBudgets)
            : customWorkspace.budgetLimits || { ...DEFAULT_BUDGET_LIMITS },
          recommendationStatuses: savedRecStatuses
            ? JSON.parse(savedRecStatuses)
            : customWorkspace.recommendationStatuses || {},
        };
      }

      const parsedProfile = savedProfile ? JSON.parse(savedProfile) : defaultData.profile;
      const effectiveKey =
        PRESETS[savedPresetKey] || (parsedProfile?.id && customMap[parsedProfile.id])
          ? savedPresetKey
          : parsedProfile?.id && !PRESETS[parsedProfile.id]
          ? parsedProfile.id
          : 'shobuj_mart';

      return {
        presetKey: effectiveKey,
        profile: parsedProfile,
        customerDues: savedDues ? JSON.parse(savedDues) : defaultData.customerDues,
        supplierPayables: savedPayables ? JSON.parse(savedPayables) : defaultData.supplierPayables,
        transactions: savedTransactions ? JSON.parse(savedTransactions) : defaultData.transactions,
        language: savedLang === 'en' ? 'en' : 'bn',
        budgetLimits: savedBudgets ? JSON.parse(savedBudgets) : (defaultData.budgetLimits ? { ...defaultData.budgetLimits } : { ...DEFAULT_BUDGET_LIMITS }),
        recommendationStatuses: savedRecStatuses ? JSON.parse(savedRecStatuses) : {},
      };
    } catch (e) {
      console.warn('StorageService: error reading localStorage, falling back to default preset', e);
      const defaultData = PRESETS.shobuj_mart;
      return {
        presetKey: 'shobuj_mart',
        profile: defaultData.profile,
        customerDues: defaultData.customerDues,
        supplierPayables: defaultData.supplierPayables,
        transactions: defaultData.transactions,
        language: 'bn',
        budgetLimits: defaultData.budgetLimits ? { ...defaultData.budgetLimits } : { ...DEFAULT_BUDGET_LIMITS },
        recommendationStatuses: {},
      };
    }
  },

  saveState(state: Partial<AppStateData>) {
    if (typeof window === 'undefined') return;
    try {
      if (state.presetKey) localStorage.setItem(STORAGE_KEYS.PRESET_KEY, state.presetKey);
      if (state.profile) localStorage.setItem(STORAGE_KEYS.PROFILE, JSON.stringify(state.profile));
      if (state.customerDues) localStorage.setItem(STORAGE_KEYS.DUES, JSON.stringify(state.customerDues));
      if (state.supplierPayables) localStorage.setItem(STORAGE_KEYS.PAYABLES, JSON.stringify(state.supplierPayables));
      if (state.transactions) localStorage.setItem(STORAGE_KEYS.TRANSACTIONS, JSON.stringify(state.transactions));
      if (state.language) localStorage.setItem(STORAGE_KEYS.LANGUAGE, state.language);
      if (state.budgetLimits) localStorage.setItem(STORAGE_KEYS.BUDGET_LIMITS, JSON.stringify(state.budgetLimits));
      if (state.recommendationStatuses) localStorage.setItem(STORAGE_KEYS.REC_STATUSES, JSON.stringify(state.recommendationStatuses));

      // Mirror updates into custom workspace if the active business is user-created
      const activeKey = state.presetKey || localStorage.getItem(STORAGE_KEYS.PRESET_KEY) || '';
      const activeProfileId = state.profile?.id || activeKey;
      const targetId = !PRESETS[activeKey] ? activeKey : !PRESETS[activeProfileId] ? activeProfileId : '';
      if (targetId) {
        const customMap = readCustomWorkspacesMap();
        if (customMap[targetId] || state.profile) {
          const existing = customMap[targetId] || {
            presetKey: targetId,
            profile: state.profile!,
            customerDues: [],
            supplierPayables: [],
            transactions: [],
            language: 'bn' as Language,
            budgetLimits: { ...DEFAULT_BUDGET_LIMITS },
            recommendationStatuses: {},
          };
          customMap[targetId] = {
            ...existing,
            ...state,
            presetKey: targetId,
            profile: state.profile || existing.profile,
          };
          writeCustomWorkspacesMap(customMap);
        }
      }
    } catch (e) {
      console.warn('StorageService: failed to write to localStorage', e);
    }
  },

  createBusinessWorkspace(
    rawProfile: BusinessProfile,
    options?: { language?: Language }
  ): AppStateData {
    const uniqueId =
      rawProfile.id && !PRESETS[rawProfile.id]
        ? rawProfile.id
        : `biz_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

    const cashInHand = Math.max(0, Number(rawProfile.cashInHand) || 0);
    const bkashBalance = Math.max(0, Number(rawProfile.bkashBalance) || 0);
    const nagadBalance = Math.max(0, Number(rawProfile.nagadBalance) || 0);
    const bankBalance = Math.max(0, Number(rawProfile.bankBalance) || 0);
    const totalCash = cashInHand + bkashBalance + nagadBalance + bankBalance;

    const cleanName = (rawProfile.name || rawProfile.nameBn || 'My SME Business').trim();
    const cleanNameBn = (rawProfile.nameBn || rawProfile.name || 'আমার ব্যবসা প্রতিষ্ঠান').trim();
    const currencyMeta = getCurrencyMeta(rawProfile.currency);

    const cleanProfile: BusinessProfile = {
      ...rawProfile,
      id: uniqueId,
      name: cleanName,
      nameBn: cleanNameBn,
      industry: (rawProfile.industry || 'Retail & Trade').trim(),
      industryBn: (rawProfile.industryBn || rawProfile.industry || 'খুচরা ও ট্রেডিং').trim(),
      location: (rawProfile.location || 'Dhaka, Bangladesh').trim(),
      currency: currencyMeta.code,
      currencySymbol: rawProfile.currencySymbol || currencyMeta.symbol,
      cashInHand,
      bkashBalance,
      nagadBalance,
      bankBalance,
      currentCashBalance: totalCash,
      monthlyRevenueAverage: Math.max(0, Number(rawProfile.monthlyRevenueAverage) || 0),
      monthlyBurnRate: Math.max(0, Number(rawProfile.monthlyBurnRate) || 0),
      targetReserveMonths: Math.max(1, Number(rawProfile.targetReserveMonths) || 2),
      dailySalesAverage: Math.max(0, Number(rawProfile.dailySalesAverage) || 0),
      ownerName: rawProfile.ownerName?.trim() || undefined,
      phone: rawProfile.phone?.trim() || undefined,
      email: rawProfile.email?.trim() || undefined,
      binOrTin: rawProfile.binOrTin?.trim() || undefined,
      bkashNumber: rawProfile.bkashNumber?.trim() || undefined,
      nagadNumber: rawProfile.nagadNumber?.trim() || undefined,
      vatPercent:
        rawProfile.vatPercent !== undefined
          ? Math.max(0, Math.min(100, Number(rawProfile.vatPercent) || 0))
          : 0,
      mfsFeePercent:
        rawProfile.mfsFeePercent !== undefined
          ? Math.max(0, Math.min(10, Number(rawProfile.mfsFeePercent) || 1.85))
          : 1.85,
      defaultCreditTermsDays:
        rawProfile.defaultCreditTermsDays !== undefined
          ? Math.max(1, Math.min(365, Math.round(Number(rawProfile.defaultCreditTermsDays) || 14)))
          : 14,
      fiscalYearStartMonth: rawProfile.fiscalYearStartMonth === 'january' ? 'january' : 'july',
      invoiceFooterNote: rawProfile.invoiceFooterNote?.trim() || undefined,
    };

    const lang: Language =
      options?.language ||
      (typeof window !== 'undefined' && localStorage.getItem(STORAGE_KEYS.LANGUAGE) === 'en' ? 'en' : 'bn');

    const newWorkspace: AppStateData = {
      presetKey: uniqueId,
      profile: cleanProfile,
      customerDues: [],
      supplierPayables: [],
      transactions: [],
      language: lang,
      budgetLimits: { ...DEFAULT_BUDGET_LIMITS },
      recommendationStatuses: {},
    };

    if (typeof window !== 'undefined') {
      const customMap = readCustomWorkspacesMap();
      customMap[uniqueId] = newWorkspace;
      writeCustomWorkspacesMap(customMap);

      try {
        localStorage.setItem(STORAGE_KEYS.PRESET_KEY, uniqueId);
        localStorage.setItem(STORAGE_KEYS.PROFILE, JSON.stringify(cleanProfile));
        localStorage.setItem(STORAGE_KEYS.DUES, JSON.stringify([]));
        localStorage.setItem(STORAGE_KEYS.PAYABLES, JSON.stringify([]));
        localStorage.setItem(STORAGE_KEYS.TRANSACTIONS, JSON.stringify([]));
        localStorage.setItem(STORAGE_KEYS.BUDGET_LIMITS, JSON.stringify(newWorkspace.budgetLimits));
        localStorage.removeItem(STORAGE_KEYS.REC_STATUSES);
      } catch (e) {
        console.warn('StorageService: failed to persist new business workspace', e);
      }
    }

    return newWorkspace;
  },

  switchWorkspace(businessId: string): AppStateData {
    if (PRESETS[businessId]) {
      return this.resetToPreset(businessId);
    }

    const customMap = readCustomWorkspacesMap();
    const target = customMap[businessId];
    if (!target) {
      return this.resetToPreset('shobuj_mart');
    }

    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(STORAGE_KEYS.PRESET_KEY, businessId);
        localStorage.setItem(STORAGE_KEYS.PROFILE, JSON.stringify(target.profile));
        localStorage.setItem(STORAGE_KEYS.DUES, JSON.stringify(target.customerDues || []));
        localStorage.setItem(STORAGE_KEYS.PAYABLES, JSON.stringify(target.supplierPayables || []));
        localStorage.setItem(STORAGE_KEYS.TRANSACTIONS, JSON.stringify(target.transactions || []));
        localStorage.setItem(
          STORAGE_KEYS.BUDGET_LIMITS,
          JSON.stringify(target.budgetLimits || { ...DEFAULT_BUDGET_LIMITS })
        );
        localStorage.setItem(
          STORAGE_KEYS.REC_STATUSES,
          JSON.stringify(target.recommendationStatuses || {})
        );
      } catch (e) {
        console.warn('StorageService: failed to switch workspace', e);
      }
    }

    return {
      ...target,
      presetKey: businessId,
      budgetLimits: target.budgetLimits || { ...DEFAULT_BUDGET_LIMITS },
      recommendationStatuses: target.recommendationStatuses || {},
    };
  },

  deleteCustomWorkspace(businessId: string): AppStateData | null {
    const customMap = readCustomWorkspacesMap();
    if (!customMap[businessId]) return null;
    delete customMap[businessId];
    writeCustomWorkspacesMap(customMap);

    if (typeof window !== 'undefined') {
      const activeKey = localStorage.getItem(STORAGE_KEYS.PRESET_KEY);
      if (activeKey === businessId) {
        const remaining = Object.keys(customMap);
        if (remaining.length > 0) {
          return this.switchWorkspace(remaining[0]);
        }
        return this.resetToPreset('shobuj_mart');
      }
    }
    return null;
  },

  resetToPreset(presetKey: string): AppStateData {
    const data = PRESETS[presetKey] || PRESETS.shobuj_mart;
    let currentLang: Language = 'bn';
    if (typeof window !== 'undefined') {
      try {
        if (localStorage.getItem(STORAGE_KEYS.LANGUAGE) === 'en') currentLang = 'en';
        localStorage.setItem(STORAGE_KEYS.PRESET_KEY, presetKey);
        localStorage.setItem(STORAGE_KEYS.PROFILE, JSON.stringify(data.profile));
        localStorage.setItem(STORAGE_KEYS.DUES, JSON.stringify(data.customerDues));
        localStorage.setItem(STORAGE_KEYS.PAYABLES, JSON.stringify(data.supplierPayables));
        localStorage.setItem(STORAGE_KEYS.TRANSACTIONS, JSON.stringify(data.transactions));
        const presetBudgets = data.budgetLimits ? { ...data.budgetLimits } : { ...DEFAULT_BUDGET_LIMITS };
        localStorage.setItem(STORAGE_KEYS.BUDGET_LIMITS, JSON.stringify(presetBudgets));
        localStorage.removeItem(STORAGE_KEYS.REC_STATUSES);
      } catch (e) {
        console.warn('StorageService: reset failed', e);
      }
    }
    return {
      presetKey,
      profile: data.profile,
      customerDues: data.customerDues,
      supplierPayables: data.supplierPayables,
      transactions: data.transactions,
      language: currentLang,
      budgetLimits: data.budgetLimits ? { ...data.budgetLimits } : { ...DEFAULT_BUDGET_LIMITS },
      recommendationStatuses: {},
    };
  },

  loadNotificationPreferences(): Record<string, any> | null {
    if (typeof window === 'undefined') return null;
    try {
      const data = localStorage.getItem(STORAGE_KEYS.NOTIF_PREFERENCES);
      return data ? JSON.parse(data) : null;
    } catch {
      return null;
    }
  },

  saveNotificationPreferences(prefs: Record<string, any>) {
    if (typeof window === 'undefined') return;
    try {
      localStorage.setItem(STORAGE_KEYS.NOTIF_PREFERENCES, JSON.stringify(prefs));
    } catch (e) {
      console.warn('StorageService: failed to save notification preferences', e);
    }
  },

  loadNotificationReadIds(): string[] {
    if (typeof window === 'undefined') return [];
    try {
      const data = localStorage.getItem(STORAGE_KEYS.NOTIF_READ_IDS);
      return data ? JSON.parse(data) : [];
    } catch {
      return [];
    }
  },

  saveNotificationReadIds(ids: string[]) {
    if (typeof window === 'undefined') return;
    try {
      localStorage.setItem(STORAGE_KEYS.NOTIF_READ_IDS, JSON.stringify(ids));
    } catch (e) {
      console.warn('StorageService: failed to save read notification IDs', e);
    }
  },

  loadNotificationDismissedIds(): string[] {
    if (typeof window === 'undefined') return [];
    try {
      const data = localStorage.getItem(STORAGE_KEYS.NOTIF_DISMISSED_IDS);
      return data ? JSON.parse(data) : [];
    } catch {
      return [];
    }
  },

  saveNotificationDismissedIds(ids: string[]) {
    if (typeof window === 'undefined') return;
    try {
      localStorage.setItem(STORAGE_KEYS.NOTIF_DISMISSED_IDS, JSON.stringify(ids));
    } catch (e) {
      console.warn('StorageService: failed to save dismissed notification IDs', e);
    }
  },

  loadAppSettings(): AppSettings {
    if (typeof window === 'undefined') {
      return { ...DEFAULT_APP_SETTINGS };
    }
    try {
      const savedLang = localStorage.getItem(STORAGE_KEYS.LANGUAGE);
      const raw = localStorage.getItem(STORAGE_KEYS.APP_SETTINGS);
      const parsed = raw ? (JSON.parse(raw) as Partial<AppSettings>) : {};
      const lang: Language =
        parsed.language === 'en' || parsed.language === 'bn'
          ? parsed.language
          : savedLang === 'en'
          ? 'en'
          : 'bn';

      const parsedCurrency =
        parsed.currency === 'CUSTOM'
          ? 'CUSTOM'
          : getCurrencyMeta(parsed.currency || DEFAULT_APP_SETTINGS.currency).code;
      const accentHex =
        typeof parsed.accentColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(parsed.accentColor.trim())
          ? parsed.accentColor.trim()
          : DEFAULT_APP_SETTINGS.accentColor;

      return {
        ...DEFAULT_APP_SETTINGS,
        ...parsed,
        language: lang,
        currency: parsedCurrency,
        customCurrencyCode:
          (parsed.customCurrencyCode || (parsedCurrency === 'CUSTOM' ? 'CUR' : parsedCurrency))
            .trim()
            .toUpperCase(),
        customCurrencySymbol:
          parsed.customCurrencySymbol !== undefined
            ? parsed.customCurrencySymbol
            : getCurrencyMeta(parsedCurrency).symbol,
        currencyGrouping:
          parsed.currencyGrouping === 'south_asian' || parsed.currencyGrouping === 'international'
            ? parsed.currencyGrouping
            : 'auto',
        decimalPlaces: Math.max(
          0,
          Math.min(4, Math.round(Number(parsed.decimalPlaces ?? DEFAULT_APP_SETTINGS.decimalPlaces)))
        ),
        accentColor: accentHex,
        fontScalePercent: Math.max(
          85,
          Math.min(115, Math.round(Number(parsed.fontScalePercent ?? DEFAULT_APP_SETTINGS.fontScalePercent)))
        ),
        theme:
          parsed.theme === 'light' || parsed.theme === 'system' || parsed.theme === 'dark'
            ? parsed.theme
            : 'dark',
        numeralPreference:
          parsed.numeralPreference === 'bn' || parsed.numeralPreference === 'en'
            ? parsed.numeralPreference
            : 'auto',
        dateFormat:
          parsed.dateFormat === 'ISO' || parsed.dateFormat === 'DMY' || parsed.dateFormat === 'MDY'
            ? parsed.dateFormat
            : 'BD',
        uiDensity:
          parsed.uiDensity === 'compact' || parsed.uiDensity === 'spacious'
            ? parsed.uiDensity
            : 'comfortable',
        lowCashAlertThreshold: Math.max(
          0,
          Number(parsed.lowCashAlertThreshold ?? DEFAULT_APP_SETTINGS.lowCashAlertThreshold)
        ),
        minRunwayMonths: Math.max(
          0.5,
          Math.min(24, Number(parsed.minRunwayMonths ?? DEFAULT_APP_SETTINGS.minRunwayMonths))
        ),
        budgetThresholdPercent: Math.max(
          10,
          Math.min(100, Math.round(Number(parsed.budgetThresholdPercent ?? DEFAULT_APP_SETTINGS.budgetThresholdPercent)))
        ),
        overdueGraceDays: Math.max(
          0,
          Math.min(90, Math.round(Number(parsed.overdueGraceDays ?? DEFAULT_APP_SETTINGS.overdueGraceDays)))
        ),
        supplierAdvanceNoticeDays: Math.max(
          0,
          Math.min(60, Math.round(Number(parsed.supplierAdvanceNoticeDays ?? DEFAULT_APP_SETTINGS.supplierAdvanceNoticeDays)))
        ),
      };
    } catch {
      return { ...DEFAULT_APP_SETTINGS };
    }
  },

  saveAppSettings(partial: Partial<AppSettings>): AppSettings {
    const current = this.loadAppSettings();
    const merged: AppSettings = {
      ...current,
      ...partial,
    };

    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(STORAGE_KEYS.APP_SETTINGS, JSON.stringify(merged));
        if (partial.language) {
          localStorage.setItem(STORAGE_KEYS.LANGUAGE, partial.language);
        }
        // Keep notification engine category flags & thresholds aligned with AppSettings
        const existingNotifPrefs = this.loadNotificationPreferences() || {};
        this.saveNotificationPreferences({
          ...existingNotifPrefs,
          enableOverdueInvoices: merged.enableDueAlerts,
          enableBudgetBreaches: merged.enableBudgetAlerts,
          enableCashShortages: merged.enableCashRunwayAlerts,
          minRunwayMonths: merged.minRunwayMonths,
          budgetThresholdPercent: merged.budgetThresholdPercent,
          overdueGraceDays: merged.overdueGraceDays,
          supplierAdvanceNoticeDays: merged.supplierAdvanceNoticeDays,
        });
      } catch (e) {
        console.warn('StorageService: failed to save app settings', e);
      }
    }

    return merged;
  },

  resetAppSettings(): AppSettings {
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(STORAGE_KEYS.APP_SETTINGS, JSON.stringify(DEFAULT_APP_SETTINGS));
        localStorage.setItem(STORAGE_KEYS.LANGUAGE, DEFAULT_APP_SETTINGS.language);
      } catch (e) {
        console.warn('StorageService: failed to reset app settings', e);
      }
    }
    return { ...DEFAULT_APP_SETTINGS };
  },
};
