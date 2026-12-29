'use client';

import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { PRESETS } from '@/lib/presets';
import {
  AppSettings,
  BusinessProfile,
  Transaction,
  CustomerDue,
  SupplierPayable,
  PaymentMethod,
} from '@/lib/types';
import { calculateFinancialHealth } from '@/lib/finance-engine';
import { Language, DICTIONARY, setDisplayPreferences, getCurrencyMeta } from '@/lib/i18n';
import { downloadTransactionsCSV } from '@/lib/csv-engine';
import {
  StorageService,
  AppStateData,
  DEFAULT_BUDGET_LIMITS,
  DEFAULT_APP_SETTINGS,
} from '@/services/storage-service';
import { Sidebar } from '@/components/Sidebar';
import { TopNavbar } from '@/components/TopNavbar';
import { ExecutiveKpiBar } from '@/components/ExecutiveKpiBar';
import { OverviewDashboard } from '@/components/OverviewDashboard';
import { BakirKhataView } from '@/components/BakirKhataView';
import { CashflowLedgerView } from '@/components/CashflowLedgerView';
import { CashflowForecastView } from '@/components/CashflowForecastView';
import { ProfitMarginsView } from '@/components/ProfitMarginsView';
import { SuppliersPayablesView } from '@/components/SuppliersPayablesView';
import { BudgetsView } from '@/components/BudgetsView';
import { LoanAffordabilityView } from '@/components/LoanAffordabilityView';
import { CFOCopilotView } from '@/components/CFOCopilotView';
import { ReportsView } from '@/components/ReportsView';
import { NotificationsView } from '@/components/NotificationsView';
import { BusinessSettingsView } from '@/components/BusinessSettingsView';
import { OnboardingWizard } from '@/components/OnboardingWizard';
import { MobileBottomNav } from '@/components/MobileBottomNav';
import { ModalPaymentReminder } from '@/components/ModalPaymentReminder';
import { ModalAddDue } from '@/components/ModalAddDue';
import { ModalAddTransaction } from '@/components/ModalAddTransaction';
import { DatabaseStatusModal } from '@/components/DatabaseStatusModal';
import LegalDisclaimer from '@/components/LegalDisclaimer';
import { getWorkspaceDataModeMeta } from '@/lib/db/auth-helper';
import { Building2, Plus, BookOpen, FlaskConical, RotateCcw, CheckCircle2, Database } from 'lucide-react';

const VALID_TABS = [
  'dashboard',
  'transactions',
  'cashflow',
  'analytics',
  'receivables',
  'payables',
  'budgets',
  'loan',
  'copilot',
  'reports',
  'notifications',
  'settings',
  // Backward compatibility aliases
  'overview',
  'dues',
  'pnl',
];

export default function Home() {
  // Deterministic initial state for 100% matching SSR and initial hydration
  const defaultData = useMemo(() => StorageService.getDefaultState(), []);

  const [language, setLanguage] = useState<Language>('bn');
  const t = DICTIONARY[language];
  const isBangla = language === 'bn';

  const [selectedPresetKey, setSelectedPresetKey] = useState<string>('shobuj_mart');
  const [profile, setProfile] = useState<BusinessProfile>(defaultData.profile);
  const [customerDues, setCustomerDues] = useState<CustomerDue[]>(defaultData.customerDues);
  const [supplierPayables, setSupplierPayables] = useState<SupplierPayable[]>(defaultData.supplierPayables);
  const [transactions, setTransactions] = useState<Transaction[]>(defaultData.transactions);
  const [budgetLimits, setBudgetLimits] = useState<Record<string, number>>(
    () => defaultData.budgetLimits || DEFAULT_BUDGET_LIMITS
  );
  const [recommendationStatuses, setRecommendationStatuses] = useState<
    Record<string, 'active' | 'completed' | 'dismissed'>
  >(() => defaultData.recommendationStatuses || {});
  const [anomalies, setAnomalies] = useState(
    () => (PRESETS.shobuj_mart || PRESETS.bhai_bhai_store).anomaliesSummary
  );
  const [resetToast, setResetToast] = useState<string | null>(null);

  // Active navigation tab (defaults deterministically to overview)
  const [activeTab, setActiveTab] = useState<string>('overview');

  const [customBusinesses, setCustomBusinesses] = useState<BusinessProfile[]>([]);
  const [settingsInitialMode, setSettingsInitialMode] = useState<'edit' | 'create'>('edit');
  const [appSettings, setAppSettings] = useState<AppSettings>(DEFAULT_APP_SETTINGS);
  const [systemPrefersLight, setSystemPrefersLight] = useState<boolean>(false);

  // Modals state
  const [isAddDueModalOpen, setIsAddDueModalOpen] = useState(false);
  const [isAddTxModalOpen, setIsAddTxModalOpen] = useState(false);
  const [selectedCustomerForReminder, setSelectedCustomerForReminder] = useState<CustomerDue | null>(null);
  const [isOnboardingOpen, setIsOnboardingOpen] = useState(false);
  const [isDbModalOpen, setIsDbModalOpen] = useState(false);

  const applyWorkspaceState = useCallback((ws: AppStateData, isPresetWorkspace: boolean) => {
    setSelectedPresetKey(ws.presetKey);
    setProfile(ws.profile);
    setCustomerDues(ws.customerDues);
    setSupplierPayables(ws.supplierPayables);
    setTransactions(ws.transactions);
    setBudgetLimits(ws.budgetLimits || { ...DEFAULT_BUDGET_LIMITS });
    setRecommendationStatuses(ws.recommendationStatuses || {});
    setAnomalies(isPresetWorkspace ? PRESETS[ws.presetKey]?.anomaliesSummary || [] : []);
    setCustomBusinesses(StorageService.listCustomProfiles());
    const wsCurrency = getCurrencyMeta(
      ws.profile?.currency,
      ws.profile?.currency,
      ws.profile?.currencySymbol
    );
    const syncedSettings = StorageService.saveAppSettings({
      currency: wsCurrency.code,
      customCurrencyCode: wsCurrency.code,
      customCurrencySymbol: ws.profile?.currencySymbol || wsCurrency.symbol,
    });
    setAppSettings(syncedSettings);
  }, []);

  const handleCreateBusiness = useCallback(
    (newProfile: BusinessProfile, langOverride?: Language) => {
      const targetLang = langOverride || language;
      const ws = StorageService.createBusinessWorkspace(newProfile, { language: targetLang });
      if (langOverride) setLanguage(langOverride);
      applyWorkspaceState(ws, false);
      setResetToast(
        targetLang === 'bn'
          ? `নতুন ব্যবসা "${ws.profile.nameBn}" তৈরি ও সক্রিয় করা হয়েছে।`
          : `New business "${ws.profile.name}" created and activated.`
      );
      setTimeout(() => setResetToast(null), 4000);
    },
    [language, applyWorkspaceState]
  );

  const handleCompleteOnboarding = (data: {
    profile: BusinessProfile;
    language: Language;
    isDemo: boolean;
    presetKey?: string;
  }) => {
    setLanguage(data.language);
    if (data.isDemo && data.presetKey) {
      const reset = StorageService.resetToPreset(data.presetKey);
      applyWorkspaceState(reset, true);
    } else {
      handleCreateBusiness(data.profile, data.language);
    }
    setIsOnboardingOpen(false);
  };

  // Cross-component copilot prompt state
  const [copilotInitialPrompt, setCopilotInitialPrompt] = useState<string | undefined>();
  const [copilotInitialType, setCopilotInitialType] = useState<string | undefined>();
  const [isAuditing, setIsAuditing] = useState(false);

  // Restore client-persisted storage & location hash cleanly after hydration
  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        const saved = StorageService.loadState();
        const loadedSettings = StorageService.loadAppSettings();
        setAppSettings(loadedSettings);
        if (loadedSettings.language) setLanguage(loadedSettings.language);
        else if (saved.language) setLanguage(saved.language);

        if (typeof window !== 'undefined' && window.matchMedia) {
          setSystemPrefersLight(!window.matchMedia('(prefers-color-scheme: dark)').matches);
        }

        if (saved.presetKey && PRESETS[saved.presetKey]) {
          setSelectedPresetKey(saved.presetKey);
          setAnomalies(PRESETS[saved.presetKey].anomaliesSummary);
        } else if (saved.presetKey) {
          setSelectedPresetKey(saved.presetKey);
          setAnomalies([]);
        }
        if (saved.profile) setProfile(saved.profile);
        if (saved.customerDues) setCustomerDues(saved.customerDues);
        if (saved.supplierPayables) setSupplierPayables(saved.supplierPayables);
        if (saved.transactions) setTransactions(saved.transactions);
        if (saved.budgetLimits) setBudgetLimits(saved.budgetLimits);
        if (saved.recommendationStatuses) setRecommendationStatuses(saved.recommendationStatuses);
        setCustomBusinesses(StorageService.listCustomProfiles());

        const hash = window.location.hash.replace('#', '');
        if (VALID_TABS.includes(hash)) {
          setActiveTab(hash);
        }
      } catch {
        // Storage access gracefully handled
      }
    }, 0);

    const mediaQuery =
      typeof window !== 'undefined' && window.matchMedia
        ? window.matchMedia('(prefers-color-scheme: dark)')
        : null;
    const onMediaChange = (e: MediaQueryListEvent) => {
      setSystemPrefersLight(!e.matches);
    };
    mediaQuery?.addEventListener('change', onMediaChange);

    const onHashChange = () => {
      const currentHash = window.location.hash.replace('#', '');
      if (VALID_TABS.includes(currentHash)) {
        setActiveTab(currentHash);
      }
    };

    window.addEventListener('hashchange', onHashChange);
    return () => {
      clearTimeout(timer);
      mediaQuery?.removeEventListener('change', onMediaChange);
      window.removeEventListener('hashchange', onHashChange);
    };
  }, []);

  const resolvedTheme: 'dark' | 'light' =
    appSettings.theme === 'light' || (appSettings.theme === 'system' && systemPrefersLight)
      ? 'light'
      : 'dark';

  // Apply Light/Dark mode, custom accent color, font scale, UI density, currency, and display preferences
  useEffect(() => {
    const activeCode =
      appSettings.currency === 'CUSTOM'
        ? 'CUSTOM'
        : profile.currency || appSettings.currency;
    const currencyMeta = getCurrencyMeta(
      activeCode,
      appSettings.customCurrencyCode,
      appSettings.currency === 'CUSTOM'
        ? appSettings.customCurrencySymbol
        : appSettings.customCurrencySymbol || profile.currencySymbol
    );
    setDisplayPreferences({
      numeralPreference: appSettings.numeralPreference,
      dateFormat: appSettings.dateFormat,
      currencyCode: currencyMeta.code,
      currencySymbol: currencyMeta.symbol,
      currencyGrouping: appSettings.currencyGrouping,
      decimalPlaces: appSettings.decimalPlaces,
    });
    if (typeof document !== 'undefined') {
      const root = document.documentElement;
      root.classList.toggle('theme-light', resolvedTheme === 'light');
      root.classList.toggle('ui-compact', appSettings.uiDensity === 'compact');
      root.classList.toggle('ui-spacious', appSettings.uiDensity === 'spacious');
      root.setAttribute('data-theme', resolvedTheme);
      const accent = appSettings.accentColor || '#14b8a6';
      root.style.setProperty('--app-accent', accent);
      if (accent.toLowerCase() !== '#14b8a6') {
        root.setAttribute('data-custom-accent', 'true');
      } else {
        root.removeAttribute('data-custom-accent');
      }
      const scale = Math.max(85, Math.min(115, appSettings.fontScalePercent || 100));
      root.style.fontSize = `${(16 * scale) / 100}px`;
    }
  }, [
    resolvedTheme,
    appSettings.uiDensity,
    appSettings.numeralPreference,
    appSettings.dateFormat,
    appSettings.currency,
    appSettings.customCurrencyCode,
    appSettings.customCurrencySymbol,
    appSettings.currencyGrouping,
    appSettings.decimalPlaces,
    appSettings.accentColor,
    appSettings.fontScalePercent,
    profile.currency,
    profile.currencySymbol,
  ]);

  // Sync tab changes to URL hash
  const handleTabChange = useCallback((tab: string) => {
    setActiveTab(tab);
    if (typeof window !== 'undefined') {
      window.location.hash = tab;
    }
  }, []);

  // Switch preset OR custom workspace handler
  const handleSelectPreset = (key: string) => {
    if (PRESETS[key]) {
      const reset = StorageService.resetToPreset(key);
      applyWorkspaceState(reset, true);
      setResetToast(
        language === 'bn'
          ? `"${reset.profile.nameBn}"-এর কাল্পনিক ডেমো হিসাব সফলভাবে রিসেট করা হয়েছে।`
          : `"${reset.profile.name}" demo workspace reset successfully.`
      );
      setTimeout(() => setResetToast(null), 4000);
      return;
    }

    const ws = StorageService.switchWorkspace(key);
    const isPreset = Boolean(PRESETS[ws.presetKey]);
    applyWorkspaceState(ws, isPreset);
    setResetToast(
      language === 'bn'
        ? `"${ws.profile.nameBn}" ব্যবসায় স্যুইচ করা হয়েছে।`
        : `Switched to "${ws.profile.name}".`
    );
    setTimeout(() => setResetToast(null), 3500);
  };

  const handleDeleteCustomBusiness = (businessId: string) => {
    const nextWs = StorageService.deleteCustomWorkspace(businessId);
    if (nextWs) {
      applyWorkspaceState(nextWs, Boolean(PRESETS[nextWs.presetKey]));
    } else {
      setCustomBusinesses(StorageService.listCustomProfiles());
    }
    setResetToast(
      language === 'bn' ? 'সংরক্ষিত ব্যবসার প্রোফাইল মুছে ফেলা হয়েছে।' : 'Custom business profile deleted.'
    );
    setTimeout(() => setResetToast(null), 3500);
  };

  const handleOpenAddBusinessSettings = useCallback(() => {
    setSettingsInitialMode('create');
    handleTabChange('settings');
  }, [handleTabChange]);

  // Update budget limits with persistence
  const handleUpdateBudgetLimits = (newLimits: Record<string, number>) => {
    setBudgetLimits(newLimits);
    StorageService.saveState({ budgetLimits: newLimits });
  };

  // Update cost saving recommendation status with persistence
  const handleUpdateRecommendationStatus = (
    recId: string,
    status: 'active' | 'completed' | 'dismissed'
  ) => {
    setRecommendationStatuses((prev) => {
      const next = { ...prev, [recId]: status };
      StorageService.saveState({ recommendationStatuses: next });
      return next;
    });
  };

  // Toggle language and persist
  const handleToggleLanguage = () => {
    const newLang: Language = language === 'bn' ? 'en' : 'bn';
    setLanguage(newLang);
    StorageService.saveState({ language: newLang });
    const nextSettings = StorageService.saveAppSettings({ language: newLang });
    setAppSettings(nextSettings);
  };

  // Update application settings & persist
  const handleUpdateAppSettings = (updated: Partial<AppSettings>) => {
    const currencyChanged =
      updated.currency !== undefined ||
      updated.customCurrencyCode !== undefined ||
      updated.customCurrencySymbol !== undefined;

    const targetCurrency = updated.currency ?? appSettings.currency;
    const targetCustomCode = updated.customCurrencyCode ?? appSettings.customCurrencyCode;
    const targetCustomSymbol =
      updated.currency !== undefined && updated.currency !== 'CUSTOM' && updated.customCurrencySymbol === undefined
        ? getCurrencyMeta(updated.currency).symbol
        : updated.customCurrencySymbol ?? appSettings.customCurrencySymbol;

    const resolvedMeta = getCurrencyMeta(targetCurrency, targetCustomCode, targetCustomSymbol);

    const payload: Partial<AppSettings> = currencyChanged
      ? {
          ...updated,
          currency: targetCurrency === 'CUSTOM' ? 'CUSTOM' : resolvedMeta.code,
          customCurrencyCode: resolvedMeta.code,
          customCurrencySymbol: resolvedMeta.symbol,
        }
      : updated;

    const next = StorageService.saveAppSettings(payload);
    setAppSettings(next);
    if (updated.language && updated.language !== language) {
      setLanguage(updated.language);
      StorageService.saveState({ language: updated.language });
    }
    if (currencyChanged) {
      setProfile((prev) => {
        const nextProfile = {
          ...prev,
          currency: resolvedMeta.code,
          currencySymbol: resolvedMeta.symbol,
        };
        StorageService.saveState({ profile: nextProfile });
        return nextProfile;
      });
      setCustomBusinesses(StorageService.listCustomProfiles());
    }
  };

  const handleResetAppSettings = () => {
    const defaults = StorageService.resetAppSettings();
    setAppSettings(defaults);
    setLanguage(defaults.language);
    StorageService.saveState({ language: defaults.language });
    const defaultCurrency = getCurrencyMeta(defaults.currency);
    setProfile((prev) => {
      const nextProfile = {
        ...prev,
        currency: defaultCurrency.code,
        currencySymbol: defaultCurrency.symbol,
      };
      StorageService.saveState({ profile: nextProfile });
      return nextProfile;
    });
  };

  const handleToggleTheme = () => {
    const nextTheme = resolvedTheme === 'light' ? 'dark' : 'light';
    const next = StorageService.saveAppSettings({ theme: nextTheme });
    setAppSettings(next);
  };

  // Recompute deterministic metrics
  const metrics = useMemo(() => {
    return calculateFinancialHealth(profile, transactions, customerDues, supplierPayables);
  }, [profile, transactions, customerDues, supplierPayables]);

  // Handle adding a new customer due
  const handleAddDue = (newDue: CustomerDue) => {
    setCustomerDues((prev) => {
      const next = [newDue, ...prev];
      StorageService.saveState({ customerDues: next });
      return next;
    });

    if (appSettings.enableAutoDbSync) {
      fetch('/api/db/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'add_invoice',
          businessId: selectedPresetKey,
          payload: {
            ...newDue,
            businessId: selectedPresetKey,
          },
        }),
      }).catch(() => {});
    }
  };

  // Handle adding transaction
  const handleAddTransaction = useCallback((newTx: Transaction) => {
    setTransactions((prev) => {
      const next = [newTx, ...prev];
      StorageService.saveState({ transactions: next });
      return next;
    });

    setProfile((prev) => {
      const delta = newTx.type === 'inflow' ? newTx.amount : -newTx.amount;
      let newCash = prev.cashInHand;
      let newBkash = prev.bkashBalance;
      let newNagad = prev.nagadBalance;
      let newBank = prev.bankBalance;

      if (newTx.paymentMethod === 'cash') newCash += delta;
      else if (newTx.paymentMethod.startsWith('bkash')) newBkash += delta;
      else if (newTx.paymentMethod === 'nagad') newNagad += delta;
      else newBank += delta;

      const next = {
        ...prev,
        cashInHand: Math.max(0, newCash),
        bkashBalance: Math.max(0, newBkash),
        nagadBalance: Math.max(0, newNagad),
        bankBalance: Math.max(0, newBank),
        currentCashBalance: Math.max(0, prev.currentCashBalance + delta),
      };
      StorageService.saveState({ profile: next });
      return next;
    });

    if (appSettings.enableAutoDbSync) {
      fetch('/api/db/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'add_transaction',
          businessId: selectedPresetKey,
          payload: {
            ...newTx,
            businessId: selectedPresetKey,
          },
        }),
      }).catch(() => {});
    }
  }, [selectedPresetKey, appSettings.enableAutoDbSync]);

  // Handle recording payment on a customer due
  const handleRecordDuePayment = useCallback(
    (
      dueId: string,
      amountPaid: number,
      paymentMethod: PaymentMethod = 'cash',
      notes?: string
    ) => {
      const target = customerDues.find((d) => d.id === dueId);
      if (!target) return;

      const timestamp = new Date().getTime();
      const receiptNum = `MR-${timestamp.toString().slice(-6)}`;
      const todayStr = new Date(timestamp).toISOString().split('T')[0];

      const newPaymentRecord = {
        id: `pay-${timestamp}`,
        date: todayStr,
        amount: amountPaid,
        paymentMethod,
        receiptNumber: receiptNum,
        notes: notes || undefined,
      };

      setCustomerDues((prev) => {
        const next = prev.map((d) => {
          if (d.id !== dueId) return d;
          const totalPaid = (d.paidAmount || 0) + amountPaid;
          const isFullyPaid = totalPaid >= d.amountDue;
          const status: 'paid' | 'partial' = isFullyPaid ? 'paid' : 'partial';
          return {
            ...d,
            paidAmount: totalPaid,
            status,
            daysOverdue: isFullyPaid ? 0 : d.daysOverdue,
            paymentHistory: [newPaymentRecord, ...(d.paymentHistory || [])],
          };
        });
        StorageService.saveState({ customerDues: next });
        return next;
      });

      // Record inflow transaction with category 'গ্রাহকের বাকি আদায় (Receivable Collection)'
      // This PREVENTS DUPLICATE REVENUE RECOGNITION (collection of debt does not inflate sales)
      const newTx: Transaction = {
        id: `tx-coll-${timestamp}`,
        date: todayStr,
        description: isBangla
          ? `বাকি আদায় - ${target.customerName}`
          : `Due collection - ${target.customerName}`,
        amount: amountPaid,
        type: 'inflow',
        category: 'গ্রাহকের বাকি আদায় (Receivable Collection)',
        paymentMethod,
        status: 'cleared',
        receiptNumber: receiptNum,
        customerName: target.customerName,
      };

      handleAddTransaction(newTx);
    },
    [customerDues, isBangla, handleAddTransaction]
  );

  const handleEditTransaction = (updatedTx: Transaction) => {
    const oldTx = transactions.find((t) => t.id === updatedTx.id);

    setTransactions((prev) => {
      const next = prev.map((t) => (t.id === updatedTx.id ? updatedTx : t));
      StorageService.saveState({ transactions: next });
      return next;
    });

    setProfile((prev) => {
      let newCash = prev.cashInHand;
      let newBkash = prev.bkashBalance;
      let newNagad = prev.nagadBalance;
      let newBank = prev.bankBalance;

      if (oldTx) {
        const oldDelta = oldTx.type === 'inflow' ? -oldTx.amount : oldTx.amount;
        if (oldTx.paymentMethod === 'cash') newCash += oldDelta;
        else if (oldTx.paymentMethod.startsWith('bkash')) newBkash += oldDelta;
        else if (oldTx.paymentMethod === 'nagad') newNagad += oldDelta;
        else newBank += oldDelta;
      }

      const newDelta = updatedTx.type === 'inflow' ? updatedTx.amount : -updatedTx.amount;
      if (updatedTx.paymentMethod === 'cash') newCash += newDelta;
      else if (updatedTx.paymentMethod.startsWith('bkash')) newBkash += newDelta;
      else if (updatedTx.paymentMethod === 'nagad') newNagad += newDelta;
      else newBank += newDelta;

      const totalCash = newCash + newBkash + newNagad + newBank;
      const next = {
        ...prev,
        cashInHand: Math.max(0, newCash),
        bkashBalance: Math.max(0, newBkash),
        nagadBalance: Math.max(0, newNagad),
        bankBalance: Math.max(0, newBank),
        currentCashBalance: totalCash,
      };
      StorageService.saveState({ profile: next });
      return next;
    });
  };

  const handleDeleteTransaction = (txId: string) => {
    const target = transactions.find((t) => t.id === txId);
    setTransactions((prev) => {
      const next = prev.filter((t) => t.id !== txId);
      StorageService.saveState({ transactions: next });
      return next;
    });

    if (target) {
      setProfile((prev) => {
        const reverseDelta = target.type === 'inflow' ? -target.amount : target.amount;
        let newCash = prev.cashInHand;
        let newBkash = prev.bkashBalance;
        let newNagad = prev.nagadBalance;
        let newBank = prev.bankBalance;

        if (target.paymentMethod === 'cash') newCash += reverseDelta;
        else if (target.paymentMethod.startsWith('bkash')) newBkash += reverseDelta;
        else if (target.paymentMethod === 'nagad') newNagad += reverseDelta;
        else newBank += reverseDelta;

        const totalCash = newCash + newBkash + newNagad + newBank;
        const next = {
          ...prev,
          cashInHand: Math.max(0, newCash),
          bkashBalance: Math.max(0, newBkash),
          nagadBalance: Math.max(0, newNagad),
          bankBalance: Math.max(0, newBank),
          currentCashBalance: totalCash,
        };
        StorageService.saveState({ profile: next });
        return next;
      });
    }
  };

  // Quick navigation into Copilot with prompt
  const handleOpenCopilotWithPrompt = (prompt: string, analysisType: string = 'full_audit') => {
    setCopilotInitialPrompt(prompt);
    setCopilotInitialType(analysisType);
    handleTabChange('copilot');
  };

  // Calculate overdue dues count and liquid cash for TopNavbar and Sidebar
  const overdueCount = useMemo(
    () => customerDues.filter((d) => d.status !== 'paid' && d.daysOverdue > 0).length,
    [customerDues]
  );

  const liquidCash = useMemo(
    () =>
      profile.cashInHand +
      profile.bkashBalance +
      profile.nagadBalance +
      profile.bankBalance,
    [profile]
  );

  // Handle statement CSV download from profile menu with formula injection protection & UTF-8 BOM
  const handleExportCSV = useCallback(() => {
    downloadTransactionsCSV(transactions, `SME-Finance-Copilot-Ledger-${profile.id}.csv`);
  }, [transactions, profile.id]);

  // Handle batch import of verified transactions from CSV
  const handleBatchImportTransactions = useCallback((importedTxs: Transaction[]) => {
    if (!importedTxs || importedTxs.length === 0) return;

    setTransactions((prev) => {
      const next = [...importedTxs, ...prev];
      StorageService.saveState({ transactions: next });
      return next;
    });

    setProfile((prev) => {
      let deltaCash = 0;
      let deltaBkash = 0;
      let deltaNagad = 0;
      let deltaBank = 0;

      importedTxs.forEach((tx) => {
        const delta = tx.type === 'inflow' ? tx.amount : -tx.amount;
        if (tx.paymentMethod === 'cash') deltaCash += delta;
        else if (tx.paymentMethod.startsWith('bkash')) deltaBkash += delta;
        else if (tx.paymentMethod === 'nagad') deltaNagad += delta;
        else deltaBank += delta;
      });

      const newCash = Math.max(0, prev.cashInHand + deltaCash);
      const newBkash = Math.max(0, prev.bkashBalance + deltaBkash);
      const newNagad = Math.max(0, prev.nagadBalance + deltaNagad);
      const newBank = Math.max(0, prev.bankBalance + deltaBank);
      const newTotal = newCash + newBkash + newNagad + newBank;

      const next = {
        ...prev,
        cashInHand: newCash,
        bkashBalance: newBkash,
        nagadBalance: newNagad,
        bankBalance: newBank,
        currentCashBalance: newTotal,
      };
      StorageService.saveState({ profile: next });
      return next;
    });
  }, []);

  // Handle settling a supplier payable (full or partial)
  const handleSettlePayable = useCallback(
    (
      payableId: string,
      amount: number,
      method: PaymentMethod,
      notes?: string
    ) => {
      const target = supplierPayables.find((s) => s.id === payableId);
      if (!target) return;

      const timestamp = new Date().getTime();
      const todayStr = new Date(timestamp).toISOString().split('T')[0];
      const newPaymentRecord = {
        id: `sp-pay-${timestamp}`,
        date: todayStr,
        amount,
        paymentMethod: method,
        notes: notes || undefined,
      };

      setSupplierPayables((prev) => {
        const next = prev.map((s) => {
          if (s.id !== payableId) return s;
          const totalPaid = (s.paidAmount || 0) + amount;
          const isFullyPaid = totalPaid >= s.amount;
          return {
            ...s,
            paidAmount: totalPaid,
            status: isFullyPaid ? ('paid' as const) : ('partial' as const),
            paymentHistory: [newPaymentRecord, ...(s.paymentHistory || [])],
          };
        });
        StorageService.saveState({ supplierPayables: next });
        return next;
      });

      const newTx: Transaction = {
        id: `tx-sup-${timestamp}`,
        date: todayStr,
        description: isBangla
          ? `মহাজনের দেনা পরিশোধ - ${target.supplierName}`
          : `Supplier bill settlement - ${target.supplierName}`,
        amount,
        type: 'outflow',
        category: target.category || 'মালের ক্রয়মূল্য (COGS / Stock Purchase)',
        paymentMethod: method,
        status: 'cleared',
      };

      handleAddTransaction(newTx);
    },
    [supplierPayables, isBangla, handleAddTransaction]
  );

  // Handle adding a new supplier payable
  const handleAddPayable = (payable: SupplierPayable) => {
    setSupplierPayables((prev) => {
      const next = [payable, ...prev];
      StorageService.saveState({ supplierPayables: next });
      return next;
    });
  };

  // Handle updating business profile
  const handleUpdateProfile = (updated: Partial<BusinessProfile>) => {
    const currencyMeta = updated.currency ? getCurrencyMeta(updated.currency) : null;
    const normalizedUpdate: Partial<BusinessProfile> = currencyMeta
      ? {
          ...updated,
          currency: currencyMeta.code,
          currencySymbol: updated.currencySymbol || currencyMeta.symbol,
        }
      : updated;

    setProfile((prev) => {
      const next = { ...prev, ...normalizedUpdate };
      StorageService.saveState({ profile: next });
      return next;
    });
    if (currencyMeta) {
      const syncedSettings = StorageService.saveAppSettings({ currency: currencyMeta.code });
      setAppSettings(syncedSettings);
    }
    setCustomBusinesses(StorageService.listCustomProfiles());
  };

  // Top bar "Run AI Audit" primary action
  const handleRunTopAudit = () => {
    setIsAuditing(true);
    handleOpenCopilotWithPrompt(
      isBangla
        ? 'আমাদের ব্যবসার ক্যাশ ফ্লো, বাকির খাতা ও লাভ-ক্ষতির ওপর পূর্ণাঙ্গ অডিট ব্রিফিং দিন।'
        : 'Perform a comprehensive Financial Health Audit and cash flow briefing.',
      'full_audit'
    );
    setTimeout(() => setIsAuditing(false), 800);
  };

  const pendingSuppliersCount = useMemo(
    () => supplierPayables.filter((s) => s.status !== 'paid').length,
    [supplierPayables]
  );

  const urgentAlertsCount = useMemo(() => {
    const dueAlerts = appSettings.enableDueAlerts ? overdueCount : 0;
    const cashAlert =
      appSettings.enableCashRunwayAlerts &&
      (metrics.runwayMonths < (appSettings.minRunwayMonths || 2) ||
        liquidCash < appSettings.lowCashAlertThreshold)
        ? 1
        : 0;
    return dueAlerts + cashAlert;
  }, [overdueCount, metrics.runwayMonths, liquidCash, appSettings]);

  return (
    <div className="print-shell-reset min-h-screen flex bg-[#060B18] text-slate-100 font-sans">
      {/* 1. Desktop Sidebar */}
      <Sidebar
        activeTab={activeTab}
        setActiveTab={handleTabChange}
        profile={profile}
        selectedPresetKey={selectedPresetKey}
        onSelectPreset={handleSelectPreset}
        customBusinesses={customBusinesses}
        onAddNewBusiness={handleOpenAddBusinessSettings}
        overdueDuesCount={overdueCount}
        pendingSuppliersCount={pendingSuppliersCount}
        urgentAlertsCount={urgentAlertsCount}
        liquidCash={liquidCash}
        language={language}
      />

      {/* 2. Main Content Layout */}
      <div className="print-shell-reset flex-1 flex flex-col min-w-0 pb-20 lg:pb-6">
        {/* Top Navigation Bar with Notification Area, Profile Menu & Language Switcher */}
        <TopNavbar
          activeTab={activeTab}
          profile={profile}
          language={language}
          onToggleLanguage={handleToggleLanguage}
          resolvedTheme={resolvedTheme}
          onToggleTheme={handleToggleTheme}
          onOpenNewTxModal={() => setIsAddTxModalOpen(true)}
          onRunAudit={handleRunTopAudit}
          isAuditing={isAuditing}
          onResetPreset={() => handleSelectPreset(selectedPresetKey)}
          onExportLedger={handleExportCSV}
          overdueCount={overdueCount}
          onNavigateTab={handleTabChange}
          onOpenDbModal={() => setIsDbModalOpen(true)}
          selectedPresetKey={selectedPresetKey}
        />

        {/* Workspace Container */}
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-4 space-y-4">
          {/* Workspace Banner & Switcher Toolbar */}
          <div className="no-print rounded-xl bg-gradient-to-r from-[#0C1A30] via-[#0E2038] to-[#0A1526] border border-teal-500/30 p-3.5 sm:p-4 text-xs shadow-lg space-y-3">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <div className="p-2 rounded-lg bg-teal-500/20 text-teal-300 border border-teal-500/30 shrink-0 mt-0.5">
                  {PRESETS[selectedPresetKey] ? (
                    <FlaskConical className="w-4 h-4" />
                  ) : (
                    <Building2 className="w-4 h-4" />
                  )}
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    {(() => {
                      const modeMeta = getWorkspaceDataModeMeta(selectedPresetKey || profile.id);
                      return modeMeta.isSimulatedDemo || PRESETS[selectedPresetKey] ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-amber-500/20 text-amber-300 border border-amber-500/35">
                          <FlaskConical className="w-3 h-3 text-amber-400" aria-hidden="true" />
                          <span>{isBangla ? modeMeta.badgeLabelBn : modeMeta.badgeLabelEn}</span>
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                          {isBangla ? modeMeta.badgeLabelBn : modeMeta.badgeLabelEn}
                        </span>
                      );
                    })()}
                    <button
                      onClick={() => setIsDbModalOpen(true)}
                      className="px-2 py-0.5 rounded text-[10px] font-bold tracking-wider bg-teal-500/10 hover:bg-teal-500/25 text-teal-300 border border-teal-500/30 transition-colors flex items-center gap-1 cursor-pointer"
                      title={isBangla ? 'রিলেশনাল ডাটাবেজ স্ট্যাটাস দেখুন' : 'Inspect Relational Database Status'}
                    >
                      <Database className="w-3 h-3 text-amber-400" />
                      <span>{isBangla ? 'ডাটাবেজ (15 Tables)' : 'Database (15 Tables)'}</span>
                    </button>
                    <span className="font-bold text-white text-sm">
                      {isBangla ? profile.nameBn : profile.name}
                    </span>
                    <span className="text-slate-400 text-xs">
                      · {isBangla ? profile.industryBn : profile.industry}
                    </span>
                    <span className="text-[11px] text-slate-500">
                      ({profile.location})
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-300 mt-1 leading-relaxed">
                    {selectedPresetKey === 'shobuj_mart' ? (
                      isBangla ? (
                        <>
                          <strong className="text-teal-300">দৃশ্যপট:</strong> ব্যবসাটি লাভজনক (গড় মাসিক বিক্রি ৳৫,২০,০০০ ও সুস্থ মুনাফা), কিন্তু <strong className="text-rose-300">১,০৫,০০০+ টাকা মেয়াদোত্তীর্ণ গ্রাহক বাকি</strong> এবং আগামী ৬ দিনে <strong className="text-amber-300">১,২০,০০০ টাকার মহাজন বিল</strong> পরিশোধের কারণে সম্ভাব্য নগদ সংকট ঝুঁকি রয়েছে।
                        </>
                      ) : (
                        <>
                          <strong className="text-teal-300">Scenario:</strong> Profitable business (monthly rev. ৳520,000, positive net margins), facing an impending cash shortfall due to <strong className="text-rose-300">৳105,000+ in overdue customer receivables</strong> and <strong className="text-amber-300">৳120,000 in upcoming supplier bills</strong> due within 6 days against ৳92,500 liquid reserves.
                        </>
                      )
                    ) : !PRESETS[selectedPresetKey] ? (
                      isBangla
                        ? 'আপনার নিজস্ব ব্যবসার লাইভ প্রোফাইল সক্রিয় রয়েছে। লেনদেন, বাকি খাতা ও রিপোর্ট স্বয়ংক্রিয়ভাবে সংরক্ষিত হচ্ছে।'
                        : 'Your custom business workspace is active. Transactions, Bakir Khata, and reports are saved cleanly to this profile.'
                    ) : (
                      isBangla
                        ? 'বাস্তবসম্মত ডেমো ডেটা দিয়ে ক্যাশ ফ্লো, দেনা-পাওনা, বাজেট এবং ঋণ সক্ষমতা যাচাই করুন।'
                        : 'Explore real-world cash flow analytics, accounts receivable, budget control, and loan affordability.'
                    )}
                  </p>
                </div>
              </div>

              {/* Action buttons: Reset Demo (only presets), + Customer Due, + Transaction */}
              <div className="flex items-center gap-2 shrink-0 self-start lg:self-center flex-wrap">
                {PRESETS[selectedPresetKey] && (
                  <button
                    onClick={() => handleSelectPreset(selectedPresetKey)}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-900 bg-teal-400 hover:bg-teal-300 rounded-lg transition-colors whitespace-nowrap shadow-sm"
                    title={isBangla ? 'ডেমো হিসাব মূল অবস্থায় রিসেট করুন' : 'Reset workspace to original demo state'}
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>{isBangla ? 'হিসাব রিসেট' : 'Reset Demo'}</span>
                  </button>
                )}
                <button
                  onClick={() => setIsAddDueModalOpen(true)}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-200 bg-[#111D35] hover:bg-[#152542] border border-[#1E3A5F] rounded-lg transition-colors whitespace-nowrap"
                >
                  <BookOpen className="w-3.5 h-3.5 text-amber-400" />
                  <span>{isBangla ? '+ বাকি লিখুন' : '+ Customer Due'}</span>
                </button>
                <button
                  onClick={() => setIsAddTxModalOpen(true)}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-200 bg-[#111D35] hover:bg-[#152542] border border-[#1E3A5F] rounded-lg transition-colors whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5 text-teal-400" />
                  <span>{isBangla ? '+ লেনদেন যোগ' : '+ Transaction'}</span>
                </button>
              </div>
            </div>

            {/* Bottom Row: Preset & Custom Workspace Selector Pills + Quick Links */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2 border-t border-[#1E3A5F]/40">
              <div className="flex items-center gap-1.5 overflow-x-auto text-[11px] pb-1 sm:pb-0">
                <span className="text-slate-400 font-semibold shrink-0 mr-1">
                  {isBangla ? 'ব্যবসা নির্বাচন:' : 'Workspace:'}
                </span>
                {customBusinesses.map((biz) => {
                  const isActive = selectedPresetKey === biz.id || profile.id === biz.id;
                  return (
                    <button
                      key={biz.id}
                      onClick={() => handleSelectPreset(biz.id)}
                      className={`px-2.5 py-1 rounded-md transition-colors whitespace-nowrap font-medium flex items-center gap-1 ${
                        isActive
                          ? 'bg-emerald-500/25 text-emerald-300 font-bold border border-emerald-500/40 shadow-sm'
                          : 'bg-[#111D35] text-slate-300 hover:text-white'
                      }`}
                    >
                      <span>{isBangla ? biz.nameBn : biz.name}</span>
                    </button>
                  );
                })}
                <button
                  onClick={() => handleSelectPreset('shobuj_mart')}
                  className={`px-2.5 py-1 rounded-md transition-colors whitespace-nowrap font-medium flex items-center gap-1.5 ${
                    selectedPresetKey === 'shobuj_mart'
                      ? 'bg-teal-500/25 text-teal-300 font-bold border border-teal-500/40 shadow-sm'
                      : 'bg-[#111D35] text-slate-300 hover:text-white'
                  }`}
                >
                  <span>⭐ {isBangla ? 'সবুজ মার্ট (Shobuj Mart)' : 'Shobuj Mart'}</span>
                  <span className="px-1 py-0.5 rounded text-[9px] font-bold uppercase bg-amber-500/20 text-amber-300 border border-amber-500/30">
                    {isBangla ? 'ডেমো' : 'Simulated Demo Data'}
                  </span>
                </button>
                <button
                  onClick={() => handleSelectPreset('bhai_bhai_store')}
                  className={`px-2.5 py-1 rounded-md transition-colors whitespace-nowrap font-medium ${
                    selectedPresetKey === 'bhai_bhai_store'
                      ? 'bg-teal-500/25 text-teal-300 font-bold border border-teal-500/40 shadow-sm'
                      : 'bg-[#111D35] text-slate-300 hover:text-white'
                  }`}
                >
                  <span>{isBangla ? 'মুদি দোকান' : 'Bhai Bhai'}</span>
                </button>
                <button
                  onClick={() => handleSelectPreset('nokshi_fashion')}
                  className={`px-2.5 py-1 rounded-md transition-colors whitespace-nowrap font-medium ${
                    selectedPresetKey === 'nokshi_fashion'
                      ? 'bg-teal-500/25 text-teal-300 font-bold border border-teal-500/40 shadow-sm'
                      : 'bg-[#111D35] text-slate-300 hover:text-white'
                  }`}
                >
                  <span>{isBangla ? 'নকশী ফ্যাশন' : 'Fashion'}</span>
                </button>
                <button
                  onClick={() => handleSelectPreset('dhanmondi_cafe')}
                  className={`px-2.5 py-1 rounded-md transition-colors whitespace-nowrap font-medium ${
                    selectedPresetKey === 'dhanmondi_cafe'
                      ? 'bg-teal-500/25 text-teal-300 font-bold border border-teal-500/40 shadow-sm'
                      : 'bg-[#111D35] text-slate-300 hover:text-white'
                  }`}
                >
                  <span>{isBangla ? 'ক্যাফে' : 'Cafe'}</span>
                </button>
                <button
                  onClick={handleOpenAddBusinessSettings}
                  className="px-2.5 py-1 rounded-md transition-colors whitespace-nowrap font-semibold bg-teal-500/15 text-teal-300 hover:bg-teal-500/25 border border-teal-500/30 flex items-center gap-1"
                >
                  <Plus className="w-3 h-3" />
                  <span>{isBangla ? 'নতুন ব্যবসা' : 'Add Business'}</span>
                </button>
              </div>

              {/* Quick Feature Deep-links */}
              <div className="flex items-center gap-3 text-[11px] text-slate-400">
                <button
                  onClick={() => handleTabChange('cashflow')}
                  className="hover:text-teal-300 transition-colors underline decoration-slate-600 underline-offset-2"
                >
                  {isBangla ? 'ক্যাশ ফ্লো পূর্বাভাস →' : 'Cashflow Forecast →'}
                </button>
                <button
                  onClick={() => handleTabChange('budgets')}
                  className="hover:text-amber-300 transition-colors underline decoration-slate-600 underline-offset-2"
                >
                  {isBangla ? 'বাজেট সতর্কতা →' : 'Budget Alerts →'}
                </button>
                <button
                  onClick={() => handleTabChange('loan')}
                  className="hover:text-emerald-300 transition-colors underline decoration-slate-600 underline-offset-2"
                >
                  {isBangla ? 'ঋণ যাচাই →' : 'Loan Calculator →'}
                </button>
              </div>
            </div>
          </div>

          {/* Reset Toast Feedback */}
          {resetToast && (
            <div className="no-print p-3 rounded-lg bg-teal-950/80 border border-teal-500/50 text-teal-200 text-xs flex items-center justify-between gap-2 shadow-lg animate-fade-in">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-teal-400 shrink-0" />
                <span>{resetToast}</span>
              </div>
              <button
                onClick={() => setResetToast(null)}
                className="text-slate-400 hover:text-white text-xs px-1.5 py-0.5 rounded"
              >
                ✕
              </button>
            </div>
          )}

          {/* Executive KPI Bar */}
          <div className="no-print">
            <ExecutiveKpiBar profile={profile} metrics={metrics} language={language} />
          </div>

        {/* Tab View Content - All 12 Requested Pages */}
        {(activeTab === 'dashboard' || activeTab === 'overview') && (
          <OverviewDashboard
            profile={profile}
            metrics={metrics}
            customerDues={customerDues}
            supplierPayables={supplierPayables}
            transactions={transactions}
            language={language}
            onOpenCopilotWithPrompt={handleOpenCopilotWithPrompt}
            onNavigateTab={handleTabChange}
            onSelectCustomerForReminder={(cust) => setSelectedCustomerForReminder(cust)}
          />
        )}

        {activeTab === 'transactions' && (
          <CashflowLedgerView
            transactions={transactions}
            profile={profile}
            language={language}
            onOpenAddTransactionModal={() => setIsAddTxModalOpen(true)}
            onEditTransaction={handleEditTransaction}
            onDeleteTransaction={handleDeleteTransaction}
            onImportTransactions={handleBatchImportTransactions}
          />
        )}

        {activeTab === 'cashflow' && (
          <CashflowForecastView
            profile={profile}
            metrics={metrics}
            customerDues={customerDues}
            supplierPayables={supplierPayables}
            transactions={transactions}
            language={language}
            onOpenCopilotWithPrompt={handleOpenCopilotWithPrompt}
          />
        )}

        {(activeTab === 'analytics' || activeTab === 'pnl') && (
          <ProfitMarginsView
            profile={profile}
            metrics={metrics}
            transactions={transactions}
            language={language}
            onOpenCopilotWithPrompt={handleOpenCopilotWithPrompt}
          />
        )}

        {(activeTab === 'receivables' || activeTab === 'dues') && (
          <BakirKhataView
            customerDues={customerDues}
            metrics={metrics}
            profile={profile}
            language={language}
            onOpenAddDueModal={() => setIsAddDueModalOpen(true)}
            onSelectCustomerForReminder={(cust) => setSelectedCustomerForReminder(cust)}
            onRecordDuePayment={handleRecordDuePayment}
            onOpenCopilotWithPrompt={handleOpenCopilotWithPrompt}
          />
        )}

        {activeTab === 'payables' && (
          <SuppliersPayablesView
            supplierPayables={supplierPayables}
            profile={profile}
            metrics={metrics}
            language={language}
            onSettlePayable={handleSettlePayable}
            onAddPayable={handleAddPayable}
            onOpenCopilotWithPrompt={handleOpenCopilotWithPrompt}
          />
        )}

        {activeTab === 'budgets' && (
          <BudgetsView
            transactions={transactions}
            profile={profile}
            metrics={metrics}
            language={language}
            budgetLimits={budgetLimits}
            onUpdateBudgetLimits={handleUpdateBudgetLimits}
            recommendationStatuses={recommendationStatuses}
            onUpdateRecommendationStatus={handleUpdateRecommendationStatus}
            onOpenCopilotWithPrompt={handleOpenCopilotWithPrompt}
          />
        )}

        {activeTab === 'loan' && (
          <LoanAffordabilityView
            profile={profile}
            metrics={metrics}
            language={language}
            transactions={transactions}
            customerDues={customerDues}
            supplierPayables={supplierPayables}
          />
        )}

        {activeTab === 'copilot' && (
          <CFOCopilotView
            profile={profile}
            metrics={metrics}
            customerDues={customerDues}
            supplierPayables={supplierPayables}
            transactions={transactions}
            budgetLimits={budgetLimits}
            anomalies={anomalies}
            language={language}
            initialPrompt={copilotInitialPrompt}
            initialAnalysisType={copilotInitialType}
          />
        )}

        {activeTab === 'reports' && (
          <ReportsView
            key={`reports-${appSettings.defaultReportPeriod}-${appSettings.customReportStartDate}-${appSettings.customReportEndDate}`}
            profile={profile}
            metrics={metrics}
            customerDues={customerDues}
            supplierPayables={supplierPayables}
            transactions={transactions}
            budgetLimits={budgetLimits}
            language={language}
            defaultPeriodKey={appSettings.defaultReportPeriod}
            defaultCustomStartDate={appSettings.customReportStartDate}
            defaultCustomEndDate={appSettings.customReportEndDate}
            onOpenCopilotWithPrompt={handleOpenCopilotWithPrompt}
          />
        )}

        {activeTab === 'notifications' && (
          <NotificationsView
            customerDues={customerDues}
            supplierPayables={supplierPayables}
            transactions={transactions}
            budgetLimits={budgetLimits}
            metrics={metrics}
            profile={profile}
            language={language}
            onNavigateTab={handleTabChange}
            onSelectCustomerForReminder={(cust) => setSelectedCustomerForReminder(cust)}
            onOpenNewTxModal={() => setIsAddTxModalOpen(true)}
          />
        )}

        {activeTab === 'settings' && (
          <BusinessSettingsView
            key={`${profile.id}-${settingsInitialMode}`}
            profile={profile}
            language={language}
            appSettings={appSettings}
            onUpdateAppSettings={handleUpdateAppSettings}
            onResetAppSettings={handleResetAppSettings}
            onUpdateProfile={handleUpdateProfile}
            onCreateBusiness={(newProf) => handleCreateBusiness(newProf)}
            onSelectWorkspace={handleSelectPreset}
            onDeleteCustomBusiness={handleDeleteCustomBusiness}
            customBusinesses={customBusinesses}
            onToggleLanguage={handleToggleLanguage}
            onResetPreset={handleSelectPreset}
            selectedPresetKey={selectedPresetKey}
            onOpenOnboarding={() => setIsOnboardingOpen(true)}
            initialMode={settingsInitialMode}
            onClearInitialMode={() => setSettingsInitialMode('edit')}
          />
        )}
      </main>

      {/* Desktop Footer */}
      <footer className="mt-auto border-t border-slate-900 bg-slate-950 py-4 px-6 text-center text-xs text-slate-500">
        <div className="max-w-7xl mx-auto space-y-3">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-slate-400">SME Finance Copilot</span>
              <span>·</span>
              <span>{t.tagline}</span>
            </div>
            <span className="text-slate-600">
              {isBangla ? 'বাংলাদেশের ক্ষুদ্র ও মাঝারি ব্যবসার আর্থিক সহায়তায় নির্মিত' : 'Built for Micro, Small & Medium Enterprises in Bangladesh'}
            </span>
          </div>
          <LegalDisclaimer language={language} variant="footer" showBothLanguages />
        </div>
      </footer>
      </div>

      {/* Mobile Bottom Navigation (Android & Mobile devices) */}
      <MobileBottomNav
        activeTab={activeTab}
        setActiveTab={handleTabChange}
        language={language}
      />

      {/* Modals & Onboarding Wizard */}
      {isOnboardingOpen && (
        <OnboardingWizard
          isOpen={isOnboardingOpen}
          onComplete={handleCompleteOnboarding}
          onClose={() => setIsOnboardingOpen(false)}
          initialLanguage={language}
        />
      )}

      <ModalPaymentReminder
        customer={selectedCustomerForReminder}
        profile={profile}
        language={language}
        isOpen={!!selectedCustomerForReminder}
        onClose={() => setSelectedCustomerForReminder(null)}
      />

      <ModalAddDue
        key={isAddDueModalOpen ? `due-open-${profile.defaultCreditTermsDays || 14}` : 'due-closed'}
        isOpen={isAddDueModalOpen}
        language={language}
        defaultCreditTermsDays={profile.defaultCreditTermsDays || 14}
        onClose={() => setIsAddDueModalOpen(false)}
        onAddDue={handleAddDue}
      />

      <ModalAddTransaction
        isOpen={isAddTxModalOpen}
        language={language}
        onClose={() => setIsAddTxModalOpen(false)}
        onAddTransaction={handleAddTransaction}
      />

      <DatabaseStatusModal
        isOpen={isDbModalOpen}
        onClose={() => setIsDbModalOpen(false)}
        isBangla={language === 'bn'}
      />
    </div>
  );
}
