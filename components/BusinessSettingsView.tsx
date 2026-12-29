'use client';

import React, { useState } from 'react';
import {
  AppSettings,
  BusinessProfile,
  CurrencyGroupingPreference,
  DateFormatPreference,
  DefaultReportPeriodPreference,
  NumeralPreference,
  ThemeMode,
  UiDensity,
} from '@/lib/types';
import { Language, formatTaka, SUPPORTED_CURRENCIES, getCurrencyMeta } from '@/lib/i18n';
import { downloadProfileAndSettingsCSV } from '@/lib/csv-engine';
import { exportProfileAndSettingsToPDF } from '@/lib/pdf-export';
import {
  Settings,
  Building2,
  Wallet,
  Check,
  Shield,
  Save,
  Sparkles,
  Plus,
  Trash2,
  ArrowRightLeft,
  X,
  AlertCircle,
  Sun,
  Moon,
  Monitor,
  Sliders,
  FileText,
  FileSpreadsheet,
  Bell,
  RotateCcw,
  Phone,
  Database,
  LayoutGrid,
  Palette,
} from 'lucide-react';
import { PRESETS } from '@/lib/presets';
import { DEFAULT_APP_SETTINGS } from '@/services/storage-service';

interface BusinessSettingsViewProps {
  profile: BusinessProfile;
  language: Language;
  appSettings?: AppSettings;
  onUpdateAppSettings?: (updated: Partial<AppSettings>) => void;
  onResetAppSettings?: () => void;
  onUpdateProfile: (updated: Partial<BusinessProfile>) => void;
  onCreateBusiness?: (newProfile: BusinessProfile) => void;
  onSelectWorkspace?: (businessId: string) => void;
  onDeleteCustomBusiness?: (businessId: string) => void;
  customBusinesses?: BusinessProfile[];
  onToggleLanguage: () => void;
  onResetPreset: (presetKey: string) => void;
  selectedPresetKey: string;
  onOpenOnboarding?: () => void;
  initialMode?: 'edit' | 'create';
  onClearInitialMode?: () => void;
}

type SettingsSectionTab = 'all' | 'business' | 'application' | 'workspaces';

export function BusinessSettingsView({
  profile,
  language,
  appSettings = DEFAULT_APP_SETTINGS,
  onUpdateAppSettings,
  onResetAppSettings,
  onUpdateProfile,
  onCreateBusiness,
  onSelectWorkspace,
  onDeleteCustomBusiness,
  customBusinesses = [],
  onToggleLanguage,
  onResetPreset,
  selectedPresetKey,
  onOpenOnboarding,
  initialMode = 'edit',
  onClearInitialMode,
}: BusinessSettingsViewProps) {
  const isBangla = language === 'bn';

  const isCreateDefault = initialMode === 'create';
  const [formMode, setFormMode] = useState<'edit' | 'create'>(initialMode);
  const [activeSection, setActiveSection] = useState<SettingsSectionTab>('all');

  // Business Identity & Legal Contact state
  const [name, setName] = useState(isCreateDefault ? '' : profile.name);
  const [nameBn, setNameBn] = useState(isCreateDefault ? '' : profile.nameBn);
  const [industry, setIndustry] = useState(isCreateDefault ? 'Retail & Grocery' : profile.industry);
  const [industryBn, setIndustryBn] = useState(
    isCreateDefault ? 'মুদি ও খুচরা ব্যবসা' : profile.industryBn
  );
  const [location, setLocation] = useState(isCreateDefault ? 'Dhaka, Bangladesh' : profile.location);
  const [currency, setCurrency] = useState(
    isCreateDefault
      ? getCurrencyMeta(appSettings.currency).code
      : getCurrencyMeta(profile.currency || appSettings.currency).code
  );
  const [ownerName, setOwnerName] = useState(isCreateDefault ? '' : profile.ownerName || '');
  const [phone, setPhone] = useState(isCreateDefault ? '' : profile.phone || '');
  const [email, setEmail] = useState(isCreateDefault ? '' : profile.email || '');
  const [binOrTin, setBinOrTin] = useState(isCreateDefault ? '' : profile.binOrTin || '');

  // Liquid Drawers & MFS Channels state
  const [cashInHand, setCashInHand] = useState(isCreateDefault ? '25000' : String(profile.cashInHand ?? 0));
  const [bkashBalance, setBkashBalance] = useState(
    isCreateDefault ? '10000' : String(profile.bkashBalance ?? 0)
  );
  const [nagadBalance, setNagadBalance] = useState(
    isCreateDefault ? '5000' : String(profile.nagadBalance ?? 0)
  );
  const [bankBalance, setBankBalance] = useState(
    isCreateDefault ? '50000' : String(profile.bankBalance ?? 0)
  );
  const [bkashNumber, setBkashNumber] = useState(isCreateDefault ? '' : profile.bkashNumber || '');
  const [nagadNumber, setNagadNumber] = useState(isCreateDefault ? '' : profile.nagadNumber || '');
  const [mfsFeePercent, setMfsFeePercent] = useState(
    isCreateDefault ? '1.85' : String(profile.mfsFeePercent ?? 1.85)
  );

  // Financial Rules, Tax, Credit Terms & Invoice Footer state
  const [monthlyRevenueAverage, setMonthlyRevenueAverage] = useState(
    isCreateDefault ? '300000' : String(profile.monthlyRevenueAverage ?? 0)
  );
  const [monthlyBurnRate, setMonthlyBurnRate] = useState(
    isCreateDefault ? '240000' : String(profile.monthlyBurnRate ?? 0)
  );
  const [targetReserveMonths, setTargetReserveMonths] = useState(
    isCreateDefault ? 2 : profile.targetReserveMonths || 2
  );
  const [dailySalesAverage, setDailySalesAverage] = useState(
    isCreateDefault ? '10000' : String(profile.dailySalesAverage ?? 15000)
  );
  const [vatPercent, setVatPercent] = useState(isCreateDefault ? '0' : String(profile.vatPercent ?? 0));
  const [defaultCreditTermsDays, setDefaultCreditTermsDays] = useState(
    isCreateDefault ? '14' : String(profile.defaultCreditTermsDays ?? 14)
  );
  const [fiscalYearStartMonth, setFiscalYearStartMonth] = useState<'july' | 'january'>(
    isCreateDefault ? 'july' : profile.fiscalYearStartMonth || 'july'
  );
  const [invoiceFooterNote, setInvoiceFooterNote] = useState(
    isCreateDefault ? '' : profile.invoiceFooterNote || ''
  );

  const appCurrencyMeta = getCurrencyMeta(
    appSettings.currency || profile.currency,
    appSettings.customCurrencyCode,
    appSettings.customCurrencySymbol || profile.currencySymbol
  );
  const formCurrencyMeta = getCurrencyMeta(
    currency,
    appSettings.customCurrencyCode,
    currency === 'CUSTOM' ? appSettings.customCurrencySymbol : undefined
  );

  const [savedSuccess, setSavedSuccess] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [isExportingBackupPdf, setIsExportingBackupPdf] = useState(false);

  const showToast = (msg: string) => {
    setSavedSuccess(msg);
    setTimeout(() => setSavedSuccess(null), 3500);
  };

  const loadEditDefaults = (p: BusinessProfile) => {
    setName(p.name || '');
    setNameBn(p.nameBn || '');
    setIndustry(p.industry || 'Retail & Trade');
    setIndustryBn(p.industryBn || 'খুচরা ও ট্রেডিং');
    setLocation(p.location || 'Dhaka, Bangladesh');
    setCurrency(getCurrencyMeta(p.currency).code);
    setOwnerName(p.ownerName || '');
    setPhone(p.phone || '');
    setEmail(p.email || '');
    setBinOrTin(p.binOrTin || '');
    setCashInHand(String(p.cashInHand ?? 0));
    setBkashBalance(String(p.bkashBalance ?? 0));
    setNagadBalance(String(p.nagadBalance ?? 0));
    setBankBalance(String(p.bankBalance ?? 0));
    setBkashNumber(p.bkashNumber || '');
    setNagadNumber(p.nagadNumber || '');
    setMfsFeePercent(String(p.mfsFeePercent ?? 1.85));
    setMonthlyRevenueAverage(String(p.monthlyRevenueAverage ?? 0));
    setMonthlyBurnRate(String(p.monthlyBurnRate ?? 0));
    setTargetReserveMonths(p.targetReserveMonths || 2);
    setDailySalesAverage(String(p.dailySalesAverage ?? 0));
    setVatPercent(String(p.vatPercent ?? 0));
    setDefaultCreditTermsDays(String(p.defaultCreditTermsDays ?? 14));
    setFiscalYearStartMonth(p.fiscalYearStartMonth || 'july');
    setInvoiceFooterNote(p.invoiceFooterNote || '');
  };

  const enterCreateMode = () => {
    setFormMode('create');
    setActiveSection('business');
    setFormError(null);
    setSavedSuccess(null);
    setName('');
    setNameBn('');
    setIndustry('Retail & Grocery');
    setIndustryBn('মুদি ও খুচরা ব্যবসা');
    setLocation('Dhaka, Bangladesh');
    setCurrency(getCurrencyMeta(appSettings.currency).code);
    setOwnerName('');
    setPhone('');
    setEmail('');
    setBinOrTin('');
    setCashInHand('25000');
    setBkashBalance('10000');
    setNagadBalance('5000');
    setBankBalance('50000');
    setBkashNumber('');
    setNagadNumber('');
    setMfsFeePercent('1.85');
    setMonthlyRevenueAverage('300000');
    setMonthlyBurnRate('240000');
    setTargetReserveMonths(2);
    setDailySalesAverage('10000');
    setVatPercent('0');
    setDefaultCreditTermsDays('14');
    setFiscalYearStartMonth('july');
    setInvoiceFooterNote('');
  };

  const cancelCreateMode = () => {
    setFormMode('edit');
    setFormError(null);
    loadEditDefaults(profile);
    onClearInitialMode?.();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const trimmedName = name.trim();
    const trimmedNameBn = nameBn.trim();

    if (!trimmedName && !trimmedNameBn) {
      setFormError(
        isBangla
          ? 'অনুগ্রহ করে বাংলা অথবা ইংরেজিতে ব্যবসার নাম লিখুন।'
          : 'Please enter a business name in Bangla or English.'
      );
      return;
    }

    const cash = Math.max(0, parseFloat(cashInHand) || 0);
    const bkash = Math.max(0, parseFloat(bkashBalance) || 0);
    const nagad = Math.max(0, parseFloat(nagadBalance) || 0);
    const bank = Math.max(0, parseFloat(bankBalance) || 0);
    const totalCash = cash + bkash + nagad + bank;
    const revAvg = Math.max(0, parseFloat(monthlyRevenueAverage) || 0);
    const burnRate = Math.max(0, parseFloat(monthlyBurnRate) || 0);
    const dailyAvg = Math.max(0, parseFloat(dailySalesAverage) || Math.round(revAvg / 30));
    const parsedVat = Math.max(0, Math.min(100, parseFloat(vatPercent) || 0));
    const parsedMfsFee = Math.max(0, Math.min(10, parseFloat(mfsFeePercent) || 1.85));
    const parsedCreditDays = Math.max(1, Math.min(365, Math.round(parseFloat(defaultCreditTermsDays) || 14)));

    const selectedCurrencyMeta = getCurrencyMeta(currency);

    const sharedFields: Partial<BusinessProfile> = {
      name: trimmedName || trimmedNameBn,
      nameBn: trimmedNameBn || trimmedName,
      industry: industry.trim() || 'Retail & Trade',
      industryBn: industryBn.trim() || industry.trim() || 'খুচরা ও ট্রেডিং',
      location: location.trim() || 'Dhaka, Bangladesh',
      currency: selectedCurrencyMeta.code,
      currencySymbol: selectedCurrencyMeta.symbol,
      ownerName: ownerName.trim() || undefined,
      phone: phone.trim() || undefined,
      email: email.trim() || undefined,
      binOrTin: binOrTin.trim() || undefined,
      cashInHand: cash,
      bkashBalance: bkash,
      nagadBalance: nagad,
      bankBalance: bank,
      currentCashBalance: totalCash,
      bkashNumber: bkashNumber.trim() || undefined,
      nagadNumber: nagadNumber.trim() || undefined,
      mfsFeePercent: parsedMfsFee,
      monthlyRevenueAverage: revAvg,
      monthlyBurnRate: burnRate,
      targetReserveMonths,
      dailySalesAverage: dailyAvg,
      vatPercent: parsedVat,
      defaultCreditTermsDays: parsedCreditDays,
      fiscalYearStartMonth,
      invoiceFooterNote: invoiceFooterNote.trim() || undefined,
    };

    if (formMode === 'create') {
      const newProfile: BusinessProfile = {
        id: `biz_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name: sharedFields.name!,
        nameBn: sharedFields.nameBn!,
        industry: sharedFields.industry!,
        industryBn: sharedFields.industryBn!,
        location: sharedFields.location!,
        currency: selectedCurrencyMeta.code,
        currencySymbol: selectedCurrencyMeta.symbol,
        cashInHand: cash,
        bkashBalance: bkash,
        nagadBalance: nagad,
        bankBalance: bank,
        currentCashBalance: totalCash,
        monthlyRevenueAverage: revAvg,
        monthlyBurnRate: burnRate,
        targetReserveMonths,
        dailySalesAverage: dailyAvg,
        ...sharedFields,
      };

      if (onCreateBusiness) {
        onCreateBusiness(newProfile);
      } else {
        onUpdateProfile(newProfile);
      }

      setFormMode('edit');
      onClearInitialMode?.();
      showToast(
        isBangla
          ? `নতুন ব্যবসা "${newProfile.nameBn}" যুক্ত ও সক্রিয় করা হয়েছে!`
          : `New business "${newProfile.name}" created & activated!`
      );
      return;
    }

    onUpdateProfile(sharedFields);
    showToast(isBangla ? 'ব্যবসার সেটিংস সফলভাবে সংরক্ষিত হয়েছে!' : 'Business Settings Saved!');
  };

  const handleUpdateAppSetting = <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => {
    if (key === 'currency' && typeof value === 'string') {
      setCurrency(getCurrencyMeta(value).code);
    }
    onUpdateAppSettings?.({ [key]: value });
    showToast(isBangla ? 'অ্যাপ্লিকেশন সেটিংস সংরক্ষিত হয়েছে।' : 'Application setting updated.');
  };

  const handleExportBackupPDF = async () => {
    if (isExportingBackupPdf) return;
    setIsExportingBackupPdf(true);
    setFormError(null);
    try {
      const filename = await exportProfileAndSettingsToPDF({
        profile,
        appSettings,
        language,
      });
      showToast(
        isBangla ? `PDF ব্যাকআপ ডাউনলোড সম্পন্ন (${filename})` : `PDF backup downloaded (${filename})`
      );
    } catch (err) {
      console.error('Profile & settings PDF export failed:', err);
      setFormError(
        isBangla
          ? 'PDF ব্যাকআপ তৈরি করতে সমস্যা হয়েছে।'
          : 'Could not generate PDF backup file.'
      );
    } finally {
      setIsExportingBackupPdf(false);
    }
  };

  const handleExportBackupCSV = () => {
    const filename = downloadProfileAndSettingsCSV(profile, appSettings, language);
    showToast(
      isBangla ? `CSV ব্যাকআপ ডাউনলোড সম্পন্ন (${filename})` : `CSV backup downloaded (${filename})`
    );
  };

  const showBusinessSections = activeSection === 'all' || activeSection === 'business' || formMode === 'create';
  const showApplicationSection = (activeSection === 'all' || activeSection === 'application') && formMode === 'edit';
  const showWorkspaceSection = (activeSection === 'all' || activeSection === 'workspaces') && formMode === 'edit';

  const sectionTabs: { id: SettingsSectionTab; labelBn: string; labelEn: string; icon: React.ElementType }[] = [
    { id: 'all', labelBn: 'সব সেটিংস', labelEn: 'All Settings', icon: LayoutGrid },
    { id: 'business', labelBn: 'ব্যবসা ও আর্থিক নীতি', labelEn: 'Business & Tax Rules', icon: Building2 },
    { id: 'application', labelBn: 'অ্যাপ্লিকেশন ও থিম (Light/Dark)', labelEn: 'Theme & App Settings', icon: Sliders },
    { id: 'workspaces', labelBn: 'ব্যবসা প্রোফাইল ও ব্যাকআপ', labelEn: 'Profiles & Backup', icon: Database },
  ];

  const themeOptions: { id: ThemeMode; labelBn: string; labelEn: string; descBn: string; descEn: string; icon: React.ElementType }[] = [
    {
      id: 'dark',
      labelBn: 'ডার্ক মোড (Dark)',
      labelEn: 'Dark Mode',
      descBn: 'রাতের ব্যবহারের জন্য আরামদায়ক গাঢ় নীল ফিনটেক থিম',
      descEn: 'Deep navy slate interface built for low-light focus',
      icon: Moon,
    },
    {
      id: 'light',
      labelBn: 'লাইট মোড (Light)',
      labelEn: 'Light Mode',
      descBn: 'দিনের আলো ও দোকানের কাউন্টারে পরিষ্কার সাদা থিম',
      descEn: 'Crisp high-contrast daylight palette for busy counters',
      icon: Sun,
    },
    {
      id: 'system',
      labelBn: 'সিস্টেম অটো',
      labelEn: 'System Auto',
      descBn: 'ডিভাইস বা ব্রাউজারের সেটিংস অনুযায়ী স্বয়ংক্রিয় পরিবর্তন',
      descEn: 'Automatically follows your OS dark/light preference',
      icon: Monitor,
    },
  ];

  return (
    <div className="space-y-6">
      {/* 1. Header Banner */}
      <div className="p-5 rounded-2xl bg-[#0C1527] border border-[#1E3A5F]/45 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Settings className="w-5 h-5 text-teal-400" />
            <h2 className="text-lg font-bold text-white tracking-tight">
              {isBangla ? 'ব্যবসা ও অ্যাপ্লিকেশন সেটিংস' : 'Business & Application Settings'}
            </h2>
          </div>
          <p className="text-xs text-slate-400 mt-1 max-w-2xl">
            {isBangla
              ? 'ব্যবসার পরিচিতি, যোগাযোগ ও MFS নম্বর, ভ্যাট/বাকি নীতি, ইনভয়েস ফুটনোট এবং লাইট/ডার্ক থিমসহ পূর্ণাঙ্গ অ্যাপ কনফিগারেশন পরিচালনা করুন।'
              : 'Configure store contact, MFS payment channels, credit & VAT rules, invoice footer terms, Light/Dark theme, and app preferences.'}
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
          {formMode === 'edit' ? (
            <button
              type="button"
              onClick={enterCreateMode}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-teal-400 hover:bg-teal-300 text-slate-950 text-xs font-bold shadow-sm transition"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{isBangla ? '+ নতুন ব্যবসার প্রোফাইল যুক্ত করুন' : '+ Add New Business Profile'}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={cancelCreateMode}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#15233E] hover:bg-[#1E3A5F] text-slate-200 text-xs font-semibold border border-[#1E3A5F] transition"
            >
              <X className="w-3.5 h-3.5" />
              <span>{isBangla ? 'বাতিল করুন' : 'Cancel New Profile'}</span>
            </button>
          )}

          {onOpenOnboarding && (
            <button
              type="button"
              onClick={onOpenOnboarding}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-teal-500/15 text-teal-300 hover:bg-teal-500/25 text-xs font-semibold border border-teal-500/35 transition"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{isBangla ? 'অনবোর্ডিং উইজার্ড' : 'Setup Wizard'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Section Filter Bar (visible in edit mode) */}
      {formMode === 'edit' && (
        <div className="flex items-center gap-1.5 p-1 rounded-xl bg-[#091122] border border-[#15233E] overflow-x-auto text-xs font-medium">
          {sectionTabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeSection === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveSection(tab.id)}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-lg transition whitespace-nowrap ${
                  active
                    ? 'bg-[#111D35] text-white font-semibold border-b-2 border-teal-400 shadow-sm'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${active ? 'text-teal-400' : 'text-slate-400'}`} />
                <span>{isBangla ? tab.labelBn : tab.labelEn}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Status Banners */}
      {formMode === 'create' && (
        <div className="p-4 rounded-xl bg-teal-500/10 border border-teal-500/40 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 text-teal-200 font-medium">
            <Plus className="w-4 h-4 text-teal-400 shrink-0" />
            <span>
              {isBangla
                ? 'নতুন ব্যবসার প্রোফাইল তৈরির মোড সক্রিয় — সংরক্ষণ করলে এই ব্যবসার জন্য পরিষ্কার নতুন খাতা ও ক্যাশ ব্যালেন্স চালু হবে।'
                : 'Creating a New Business Profile — saving will launch a clean, isolated ledger with your opening balances.'}
            </span>
          </div>
        </div>
      )}

      {savedSuccess && (
        <div className="p-3.5 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-200 text-xs font-semibold flex items-center gap-2">
          <Check className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{savedSuccess}</span>
        </div>
      )}

      {formError && (
        <div className="p-3.5 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-200 text-xs font-semibold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
          <span>{formError}</span>
        </div>
      )}

      {/* ==================================================================== */}
      {/* APPLICATION SETTINGS & THEME MODE (Instant Live Persistence)         */}
      {/* ==================================================================== */}
      {showApplicationSection && (
        <div className="p-5 rounded-2xl bg-[#0C1527] border border-[#1E3A5F]/45 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#15233E]">
            <div className="flex items-center gap-2">
              <Sliders className="w-4 h-4 text-teal-400" />
              <div>
                <h3 className="text-sm font-bold text-white">
                  {isBangla ? 'অ্যাপ্লিকেশন সেটিংস ও থিম (লাইট / ডার্ক মোড)' : 'Application Preferences & Theme Mode'}
                </h3>
                <p className="text-[11px] text-slate-400">
                  {isBangla
                    ? 'এই পরিবর্তনগুলো সাথে সাথে সমগ্র অ্যাপ্লিকেশনে প্রয়োগ ও সংরক্ষিত হয়।'
                    : 'These preferences apply live across the entire workspace and persist automatically.'}
                </p>
              </div>
            </div>

            {onResetAppSettings && (
              <button
                type="button"
                onClick={() => {
                  setCurrency(DEFAULT_APP_SETTINGS.currency);
                  onResetAppSettings();
                  showToast(isBangla ? 'অ্যাপ সেটিংস ডিফল্টে রিসেট করা হয়েছে।' : 'App settings reset to defaults.');
                }}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#111D35] hover:bg-[#152542] border border-[#1E3A5F] text-xs font-semibold text-slate-300 transition self-start sm:self-center"
              >
                <RotateCcw className="w-3.5 h-3.5 text-amber-400" />
                <span>{isBangla ? 'ডিফল্ট রিসেট' : 'Reset App Defaults'}</span>
              </button>
            )}
          </div>

          {/* Theme Mode, Custom Accent Color & Text Size Scale */}
          <div className="space-y-4">
            <div className="space-y-2.5">
              <label className="block text-xs font-bold text-slate-200">
                {isBangla ? 'থিম মোড নির্বাচন করুন (Theme Mode)' : 'Appearance Theme'}
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {themeOptions.map((opt) => {
                  const Icon = opt.icon;
                  const isSelected = appSettings.theme === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleUpdateAppSetting('theme', opt.id)}
                      className={`p-3.5 rounded-xl border text-left transition flex items-start gap-3 ${
                        isSelected
                          ? 'bg-teal-500/15 border-teal-400 shadow-sm'
                          : 'bg-[#091122] border-[#15233E] hover:border-[#1E3A5F]'
                      }`}
                    >
                      <div
                        className={`p-2 rounded-lg shrink-0 ${
                          isSelected
                            ? 'bg-teal-400 text-slate-950'
                            : 'bg-[#111D35] text-slate-400'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-white flex items-center gap-1.5">
                          <span>{isBangla ? opt.labelBn : opt.labelEn}</span>
                          {isSelected && <Check className="w-3.5 h-3.5 text-teal-400 shrink-0" />}
                        </div>
                        <p className="text-[11px] text-slate-400 mt-0.5 leading-snug">
                          {isBangla ? opt.descBn : opt.descEn}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Custom Accent Color & Font Scale */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="p-3.5 rounded-xl bg-[#091122] border border-[#15233E] space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="flex items-center gap-1.5 font-semibold text-slate-200">
                    <Palette className="w-3.5 h-3.5 text-teal-400" />
                    <span>{isBangla ? 'কাস্টম অ্যাক্সেন্ট কালার (Accent Color)' : 'Custom Accent Color'}</span>
                  </label>
                  <span className="font-mono text-[11px] text-slate-400">{appSettings.accentColor}</span>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  {['#14b8a6', '#10b981', '#3b82f6', '#6366f1', '#f59e0b', '#ec4899'].map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => handleUpdateAppSetting('accentColor', hex)}
                      title={hex}
                      className={`w-7 h-7 rounded-lg border-2 transition ${
                        appSettings.accentColor.toLowerCase() === hex.toLowerCase()
                          ? 'border-white scale-110'
                          : 'border-transparent opacity-80 hover:opacity-100'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                  <label className="flex items-center gap-1.5 ml-auto px-2.5 py-1 rounded-lg bg-[#060B18] border border-[#1E3A5F] cursor-pointer">
                    <input
                      type="color"
                      aria-label={isBangla ? 'কাস্টম কালার পিকার' : 'Custom color picker'}
                      value={appSettings.accentColor}
                      onChange={(e) => handleUpdateAppSetting('accentColor', e.target.value)}
                      className="w-5 h-5 bg-transparent border-0 cursor-pointer p-0"
                    />
                    <span className="text-[11px] text-slate-300">
                      {isBangla ? 'নিজস্ব রং' : 'Custom'}
                    </span>
                  </label>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-[#091122] border border-[#15233E] space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="font-semibold text-slate-200">
                    {isBangla ? 'টেক্সট ও ফন্ট সাইজ স্কেল (Font Scale)' : 'Custom Font Scale'}
                  </label>
                  <span className="text-xs font-bold text-teal-400 font-tabular">
                    {appSettings.fontScalePercent}%
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <input
                    type="range"
                    min="85"
                    max="115"
                    step="5"
                    aria-label={isBangla ? 'ফন্ট সাইজ স্কেল' : 'Font size scale'}
                    value={appSettings.fontScalePercent}
                    onChange={(e) =>
                      handleUpdateAppSetting('fontScalePercent', Number(e.target.value) || 100)
                    }
                    className="flex-1 accent-teal-400 cursor-pointer"
                  />
                  <div className="flex items-center gap-1">
                    {[90, 100, 110].map((pct) => (
                      <button
                        key={pct}
                        type="button"
                        onClick={() => handleUpdateAppSetting('fontScalePercent', pct)}
                        className={`px-2 py-1 rounded text-[11px] font-semibold border transition ${
                          appSettings.fontScalePercent === pct
                            ? 'bg-teal-500/20 border-teal-400 text-teal-300'
                            : 'bg-[#111D35] border-[#1E3A5F] text-slate-300'
                        }`}
                      >
                        {pct}%
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Language, Currency Customization, Numerals, Date Format, Density, Report Period */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
            {/* App Language */}
            <div className="p-3.5 rounded-xl bg-[#091122] border border-[#15233E] space-y-2">
              <label className="block font-semibold text-slate-200">
                {isBangla ? 'অ্যাপের ভাষা (Language)' : 'Interface Language'}
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (language !== 'bn') onToggleLanguage();
                  }}
                  className={`py-2 px-3 rounded-lg border font-bold transition ${
                    language === 'bn'
                      ? 'bg-teal-500/20 border-teal-400 text-teal-300'
                      : 'bg-[#111D35] border-[#1E3A5F] text-slate-300'
                  }`}
                >
                  বাংলা
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (language !== 'en') onToggleLanguage();
                  }}
                  className={`py-2 px-3 rounded-lg border font-bold transition ${
                    language === 'en'
                      ? 'bg-teal-500/20 border-teal-400 text-teal-300'
                      : 'bg-[#111D35] border-[#1E3A5F] text-slate-300'
                  }`}
                >
                  English
                </button>
              </div>
            </div>

            {/* Currency Choice + Custom Code/Symbol */}
            <div className="p-3.5 rounded-xl bg-[#091122] border border-[#15233E] space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label className="block font-semibold text-slate-200">
                  {isBangla ? 'মুদ্রা নির্বাচন (Currency Choice)' : 'Currency Choice'}
                </label>
                <span className="text-[11px] font-bold text-teal-400 font-tabular">
                  {formatTaka(12500.5, language)}
                </span>
              </div>
              <select
                aria-label={isBangla ? 'মুদ্রা নির্বাচন' : 'Currency Choice'}
                value={appSettings.currency === 'CUSTOM' ? 'CUSTOM' : appCurrencyMeta.code}
                onChange={(e) => handleUpdateAppSetting('currency', e.target.value)}
                className="w-full p-2 rounded-lg bg-[#060B18] border border-[#1E3A5F] text-white focus:outline-none focus:border-teal-400"
              >
                {SUPPORTED_CURRENCIES.map((cur) => (
                  <option key={cur.code} value={cur.code}>
                    {isBangla ? cur.labelBn : cur.labelEn}
                  </option>
                ))}
                <option value="CUSTOM">
                  {isBangla ? 'কাস্টম মুদ্রা লিখুন (Custom Currency)' : 'Custom Currency (Own Code & Symbol)'}
                </option>
              </select>
              <div className="grid grid-cols-2 gap-2 pt-1">
                <input
                  type="text"
                  maxLength={6}
                  placeholder="Code (e.g. CAD)"
                  aria-label={isBangla ? 'কাস্টম মুদ্রা কোড' : 'Custom currency code'}
                  value={appSettings.customCurrencyCode}
                  onChange={(e) =>
                    onUpdateAppSettings?.({
                      currency: 'CUSTOM',
                      customCurrencyCode: e.target.value.toUpperCase(),
                    })
                  }
                  className="p-1.5 rounded bg-[#060B18] border border-[#1E3A5F] text-white font-mono text-[11px] focus:outline-none focus:border-teal-400"
                />
                <input
                  type="text"
                  maxLength={5}
                  placeholder="Symbol (e.g. C$)"
                  aria-label={isBangla ? 'কাস্টম মুদ্রা প্রতীক' : 'Custom currency symbol'}
                  value={appSettings.customCurrencySymbol}
                  onChange={(e) =>
                    onUpdateAppSettings?.({
                      customCurrencySymbol: e.target.value,
                    })
                  }
                  className="p-1.5 rounded bg-[#060B18] border border-[#1E3A5F] text-white text-[11px] font-bold focus:outline-none focus:border-teal-400"
                />
              </div>
            </div>

            {/* Numerals, Grouping & Decimal Precision */}
            <div className="p-3.5 rounded-xl bg-[#091122] border border-[#15233E] space-y-2">
              <label className="block font-semibold text-slate-200">
                {isBangla ? 'সংখ্যা, গ্রুপিং ও দশমিক কাস্টমাইজ' : 'Digits, Grouping & Decimals'}
              </label>
              <select
                aria-label={isBangla ? 'সংখ্যা প্রদর্শন' : 'Numeral preference'}
                value={appSettings.numeralPreference}
                onChange={(e) => handleUpdateAppSetting('numeralPreference', e.target.value as NumeralPreference)}
                className="w-full p-2 rounded-lg bg-[#060B18] border border-[#1E3A5F] text-white focus:outline-none focus:border-teal-400"
              >
                <option value="auto">
                  {isBangla ? 'অটো (ভাষা অনুযায়ী)' : 'Auto (Match Language)'}
                </option>
                <option value="bn">
                  {isBangla ? 'সর্বদা বাংলা সংখ্যা (১২,৫০০)' : 'Always Bengali Digits'}
                </option>
                <option value="en">
                  {isBangla ? 'সর্বদা ইংরেজি সংখ্যা (12,500)' : 'Always English Digits'}
                </option>
              </select>
              <div className="grid grid-cols-2 gap-2 pt-1">
                <select
                  aria-label={isBangla ? 'কমা গ্রুপিং ধরন' : 'Digit grouping style'}
                  value={appSettings.currencyGrouping}
                  onChange={(e) =>
                    handleUpdateAppSetting('currencyGrouping', e.target.value as CurrencyGroupingPreference)
                  }
                  className="p-1.5 rounded bg-[#060B18] border border-[#1E3A5F] text-white text-[11px] focus:outline-none focus:border-teal-400"
                >
                  <option value="auto">{isBangla ? 'গ্রুপিং: অটো' : 'Grouping: Auto'}</option>
                  <option value="south_asian">{isBangla ? 'লাখ/কোটি (১,৫০,০০০)' : 'South Asian (1,50,000)'}</option>
                  <option value="international">{isBangla ? 'আন্তর্জাতিক (150,000)' : 'International (150,000)'}</option>
                </select>
                <select
                  aria-label={isBangla ? 'দশমিক ঘর' : 'Decimal places'}
                  value={appSettings.decimalPlaces}
                  onChange={(e) => handleUpdateAppSetting('decimalPlaces', Number(e.target.value) || 0)}
                  className="p-1.5 rounded bg-[#060B18] border border-[#1E3A5F] text-white text-[11px] focus:outline-none focus:border-teal-400"
                >
                  <option value={0}>{isBangla ? 'দশমিক: ০ (পূর্ণসংখ্যা)' : '0 Decimals (125)'}</option>
                  <option value={2}>{isBangla ? 'দশমিক: ২ ঘর (.50)' : '2 Decimals (.50)'}</option>
                  <option value={3}>{isBangla ? 'দশমিক: ৩ ঘর (.500)' : '3 Decimals (.500)'}</option>
                </select>
              </div>
            </div>

            {/* Date Format */}
            <div className="p-3.5 rounded-xl bg-[#091122] border border-[#15233E] space-y-2">
              <label className="block font-semibold text-slate-200">
                {isBangla ? 'তারিখ প্রদর্শনের ফরম্যাট' : 'Date Display Format'}
              </label>
              <select
                value={appSettings.dateFormat}
                onChange={(e) => handleUpdateAppSetting('dateFormat', e.target.value as DateFormatPreference)}
                className="w-full p-2 rounded-lg bg-[#060B18] border border-[#1E3A5F] text-white focus:outline-none focus:border-teal-400"
              >
                <option value="BD">
                  {isBangla ? 'পাঠযোগ্য (১২ অক্টো, ২০২৬)' : 'Readable (12 Oct, 2026)'}
                </option>
                <option value="ISO">ISO Standard (2026-10-12)</option>
                <option value="DMY">DD/MM/YYYY (12/10/2026)</option>
                <option value="MDY">MM/DD/YYYY (10/12/2026)</option>
              </select>
            </div>

            {/* UI Density */}
            <div className="p-3.5 rounded-xl bg-[#091122] border border-[#15233E] space-y-2">
              <label className="block font-semibold text-slate-200">
                {isBangla ? 'স্ক্রিন লেআউট ঘনত্ব (UI Density)' : 'Interface Density'}
              </label>
              <select
                value={appSettings.uiDensity}
                onChange={(e) => handleUpdateAppSetting('uiDensity', e.target.value as UiDensity)}
                className="w-full p-2 rounded-lg bg-[#060B18] border border-[#1E3A5F] text-white focus:outline-none focus:border-teal-400"
              >
                <option value="compact">
                  {isBangla ? 'কম্প্যাক্ট (বেশি ডাটা এক স্ক্রিনে)' : 'Compact (Dense Tables)'}
                </option>
                <option value="comfortable">
                  {isBangla ? 'আরামদায়ক (স্ট্যান্ডার্ড)' : 'Comfortable (Balanced)'}
                </option>
                <option value="spacious">
                  {isBangla ? 'প্রশস্ত (Spacious)' : 'Spacious (Extra Breathing Room)'}
                </option>
              </select>
            </div>

            {/* Default Report Period + Custom Range */}
            <div className="p-3.5 rounded-xl bg-[#091122] border border-[#15233E] space-y-2">
              <label className="block font-semibold text-slate-200">
                {isBangla ? 'ডিফল্ট রিপোর্ট সময়কাল' : 'Default Reports Period'}
              </label>
              <select
                value={appSettings.defaultReportPeriod}
                onChange={(e) =>
                  handleUpdateAppSetting('defaultReportPeriod', e.target.value as DefaultReportPeriodPreference)
                }
                className="w-full p-2 rounded-lg bg-[#060B18] border border-[#1E3A5F] text-white focus:outline-none focus:border-teal-400"
              >
                <option value="this_month">{isBangla ? 'চলতি মাস (This Month)' : 'This Month'}</option>
                <option value="last_30_days">{isBangla ? 'গত ৩০ দিন (Last 30 Days)' : 'Last 30 Days'}</option>
                <option value="last_month">{isBangla ? 'গত মাস (Last Month)' : 'Last Month'}</option>
                <option value="quarter_to_date">{isBangla ? 'চলতি কোয়ার্টার' : 'Quarter to Date'}</option>
                <option value="year_to_date">{isBangla ? 'চলতি বছর (YTD)' : 'Year to Date'}</option>
                <option value="all_time">{isBangla ? 'সমগ্র রেকর্ড (All Time)' : 'All Records'}</option>
                <option value="custom">{isBangla ? 'কাস্টম তারিখ (Custom Range)' : 'Custom Date Range'}</option>
              </select>
              {appSettings.defaultReportPeriod === 'custom' && (
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <input
                    type="date"
                    aria-label={isBangla ? 'শুরুর তারিখ' : 'Custom start date'}
                    value={appSettings.customReportStartDate}
                    onChange={(e) => handleUpdateAppSetting('customReportStartDate', e.target.value)}
                    className="p-1.5 rounded bg-[#060B18] border border-[#1E3A5F] text-white text-[11px] focus:outline-none focus:border-teal-400"
                  />
                  <input
                    type="date"
                    aria-label={isBangla ? 'শেষ তারিখ' : 'Custom end date'}
                    value={appSettings.customReportEndDate}
                    onChange={(e) => handleUpdateAppSetting('customReportEndDate', e.target.value)}
                    className="p-1.5 rounded bg-[#060B18] border border-[#1E3A5F] text-white text-[11px] focus:outline-none focus:border-teal-400"
                  />
                </div>
              )}
            </div>
          </div>

          {/* Customizable Alert Thresholds & Controls */}
          <div className="p-4 rounded-xl bg-[#091122] border border-[#15233E] space-y-4">
            <div className="flex items-center gap-2 text-xs font-bold text-white">
              <Bell className="w-4 h-4 text-teal-400" />
              <span>
                {isBangla
                  ? 'কাস্টম সতর্কতা সীমা, সময়সীমা ও ডাটাবেজ সিঙ্ক প্রিফারেন্স'
                  : 'Customizable Alert Thresholds & Background Sync Controls'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
              <div>
                <label className="block text-slate-300 font-medium mb-1">
                  {isBangla
                    ? `লো-ক্যাশ সীমা (${appCurrencyMeta.symbol})`
                    : `Low Cash Limit (${appCurrencyMeta.code})`}
                </label>
                <input
                  type="number"
                  min="0"
                  step="500"
                  value={appSettings.lowCashAlertThreshold}
                  onChange={(e) =>
                    handleUpdateAppSetting('lowCashAlertThreshold', Math.max(0, Number(e.target.value) || 0))
                  }
                  className="w-full p-2 rounded-lg bg-[#060B18] border border-[#1E3A5F] text-white font-tabular font-bold focus:outline-none focus:border-teal-400"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-medium mb-1">
                  {isBangla ? 'নিরাপদ রানওয়ে (মাস)' : 'Min Safe Runway (Mo)'}
                </label>
                <input
                  type="number"
                  min="0.5"
                  max="24"
                  step="0.5"
                  value={appSettings.minRunwayMonths}
                  onChange={(e) =>
                    handleUpdateAppSetting(
                      'minRunwayMonths',
                      Math.max(0.5, Math.min(24, Number(e.target.value) || 2))
                    )
                  }
                  className="w-full p-2 rounded-lg bg-[#060B18] border border-[#1E3A5F] text-white font-tabular font-bold focus:outline-none focus:border-teal-400"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-medium mb-1">
                  {isBangla ? 'বাজেট সতর্কতা (%)' : 'Budget Warning (%)'}
                </label>
                <input
                  type="number"
                  min="10"
                  max="100"
                  step="5"
                  value={appSettings.budgetThresholdPercent}
                  onChange={(e) =>
                    handleUpdateAppSetting(
                      'budgetThresholdPercent',
                      Math.max(10, Math.min(100, Math.round(Number(e.target.value) || 80)))
                    )
                  }
                  className="w-full p-2 rounded-lg bg-[#060B18] border border-[#1E3A5F] text-white font-tabular font-bold focus:outline-none focus:border-teal-400"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-medium mb-1">
                  {isBangla ? 'বাকি গ্রেস সময় (দিন)' : 'Overdue Grace (Days)'}
                </label>
                <input
                  type="number"
                  min="0"
                  max="90"
                  value={appSettings.overdueGraceDays}
                  onChange={(e) =>
                    handleUpdateAppSetting(
                      'overdueGraceDays',
                      Math.max(0, Math.min(90, Math.round(Number(e.target.value) || 0)))
                    )
                  }
                  className="w-full p-2 rounded-lg bg-[#060B18] border border-[#1E3A5F] text-white font-tabular font-bold focus:outline-none focus:border-teal-400"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-medium mb-1">
                  {isBangla ? 'বিল আগাম নোটিশ (দিন)' : 'Bill Notice (Days)'}
                </label>
                <input
                  type="number"
                  min="0"
                  max="60"
                  value={appSettings.supplierAdvanceNoticeDays}
                  onChange={(e) =>
                    handleUpdateAppSetting(
                      'supplierAdvanceNoticeDays',
                      Math.max(0, Math.min(60, Math.round(Number(e.target.value) || 7)))
                    )
                  }
                  className="w-full p-2 rounded-lg bg-[#060B18] border border-[#1E3A5F] text-white font-tabular font-bold focus:outline-none focus:border-teal-400"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <label className="flex items-center gap-2.5 p-2.5 rounded-lg bg-[#0C1527] border border-[#15233E] cursor-pointer">
                <input
                  type="checkbox"
                  checked={appSettings.enableDueAlerts}
                  onChange={(e) => handleUpdateAppSetting('enableDueAlerts', e.target.checked)}
                  className="accent-teal-400 w-4 h-4 rounded"
                />
                <span className="text-slate-200 font-medium">
                  {isBangla ? 'মেয়াদোত্তীর্ণ বাকি অ্যালার্ট' : 'Overdue Due Alerts'}
                </span>
              </label>

              <label className="flex items-center gap-2.5 p-2.5 rounded-lg bg-[#0C1527] border border-[#15233E] cursor-pointer">
                <input
                  type="checkbox"
                  checked={appSettings.enableBudgetAlerts}
                  onChange={(e) => handleUpdateAppSetting('enableBudgetAlerts', e.target.checked)}
                  className="accent-teal-400 w-4 h-4 rounded"
                />
                <span className="text-slate-200 font-medium">
                  {isBangla ? 'বাজেট সীমা সতর্কতা' : 'Budget Limit Alerts'}
                </span>
              </label>

              <label className="flex items-center gap-2.5 p-2.5 rounded-lg bg-[#0C1527] border border-[#15233E] cursor-pointer">
                <input
                  type="checkbox"
                  checked={appSettings.enableCashRunwayAlerts}
                  onChange={(e) => handleUpdateAppSetting('enableCashRunwayAlerts', e.target.checked)}
                  className="accent-teal-400 w-4 h-4 rounded"
                />
                <span className="text-slate-200 font-medium">
                  {isBangla ? 'নগদ ঘাটতি ও রানওয়ে অ্যালার্ট' : 'Cash Shortfall Alerts'}
                </span>
              </label>

              <label className="flex items-center gap-2.5 p-2.5 rounded-lg bg-[#0C1527] border border-[#15233E] cursor-pointer">
                <input
                  type="checkbox"
                  checked={appSettings.enableAutoDbSync}
                  onChange={(e) => handleUpdateAppSetting('enableAutoDbSync', e.target.checked)}
                  className="accent-teal-400 w-4 h-4 rounded"
                />
                <span className="text-slate-200 font-medium">
                  {isBangla ? 'স্বয়ংক্রিয় ডাটাবেজ সিঙ্ক' : 'Auto Database Sync'}
                </span>
              </label>
            </div>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* BUSINESS PROFILE & FINANCIAL POLICIES FORM                           */}
      {/* ==================================================================== */}
      {showBusinessSections && (
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Section 1: Business Identity, Owner & Legal Contact */}
          <div className="p-5 rounded-2xl bg-[#0C1527] border border-[#1E3A5F]/45 space-y-4">
            <div className="flex items-center gap-2 pb-3 border-b border-[#15233E]">
              <Building2 className="w-4 h-4 text-teal-400" />
              <h3 className="text-sm font-bold text-white">
                {formMode === 'create'
                  ? isBangla
                    ? 'নতুন ব্যবসার পরিচয় ও যোগাযোগ'
                    : 'New Business Identity & Contact'
                  : isBangla
                  ? 'ব্যবসার পরিচয়, মালিকানা ও যোগাযোগ'
                  : 'Business Identity, Owner & Legal Contact'}
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
              <div>
                <label className="block text-slate-300 font-medium mb-1">
                  {isBangla ? 'দোকানের নাম (বাংলা) *' : 'Business Name (Bangla) *'}
                </label>
                <input
                  type="text"
                  placeholder={isBangla ? 'যেমন: মা এন্টারপ্রাইজ' : 'e.g., মা এন্টারপ্রাইজ'}
                  value={nameBn}
                  onChange={(e) => setNameBn(e.target.value)}
                  className="w-full p-2.5 rounded-lg bg-[#060B18] border border-[#1E3A5F] text-white placeholder-slate-500 focus:outline-none focus:border-teal-400"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-medium mb-1">
                  {isBangla ? 'দোকানের নাম (ইংরেজি)' : 'Business Name (English)'}
                </label>
                <input
                  type="text"
                  placeholder={isBangla ? 'যেমন: Maa Enterprise' : 'e.g., Maa Enterprise'}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full p-2.5 rounded-lg bg-[#060B18] border border-[#1E3A5F] text-white placeholder-slate-500 focus:outline-none focus:border-teal-400"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-medium mb-1">
                  {isBangla ? 'স্বত্বাধিকারী / মালিকের নাম' : 'Owner / Proprietor Name'}
                </label>
                <input
                  type="text"
                  placeholder={isBangla ? 'যেমন: মো: রফিকুল ইসলাম' : 'e.g., Md. Rafiqul Islam'}
                  value={ownerName}
                  onChange={(e) => setOwnerName(e.target.value)}
                  className="w-full p-2.5 rounded-lg bg-[#060B18] border border-[#1E3A5F] text-white placeholder-slate-500 focus:outline-none focus:border-teal-400"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-medium mb-1">
                  {isBangla ? 'ব্যবসার ধরন (বাংলা)' : 'Industry / Category (Bangla)'}
                </label>
                <input
                  type="text"
                  placeholder={isBangla ? 'যেমন: মুদি ও খুচরা ব্যবসা' : 'e.g., মুদি ও খুচরা ব্যবসা'}
                  value={industryBn}
                  onChange={(e) => setIndustryBn(e.target.value)}
                  className="w-full p-2.5 rounded-lg bg-[#060B18] border border-[#1E3A5F] text-white placeholder-slate-500 focus:outline-none focus:border-teal-400"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-medium mb-1">
                  {isBangla ? 'ব্যবসার ধরন (ইংরেজি)' : 'Industry / Category (English)'}
                </label>
                <input
                  type="text"
                  placeholder="e.g., Retail & Grocery"
                  value={industry}
                  onChange={(e) => setIndustry(e.target.value)}
                  className="w-full p-2.5 rounded-lg bg-[#060B18] border border-[#1E3A5F] text-white placeholder-slate-500 focus:outline-none focus:border-teal-400"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-medium mb-1">
                  {isBangla ? 'মোবাইল / হেল্পলাইন নম্বর' : 'Business Phone / Helpline'}
                </label>
                <input
                  type="text"
                  placeholder="017XX-XXXXXX"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full p-2.5 rounded-lg bg-[#060B18] border border-[#1E3A5F] text-white font-mono placeholder-slate-500 focus:outline-none focus:border-teal-400"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-medium mb-1">
                  {isBangla ? 'ইমেইল (ঐচ্ছিক)' : 'Business Email (Optional)'}
                </label>
                <input
                  type="email"
                  placeholder="store@business.com.bd"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full p-2.5 rounded-lg bg-[#060B18] border border-[#1E3A5F] text-white placeholder-slate-500 focus:outline-none focus:border-teal-400"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-medium mb-1">
                  {isBangla ? 'ট্রেড লাইসেন্স / BIN / TIN নম্বর' : 'Trade License / BIN / TIN'}
                </label>
                <input
                  type="text"
                  placeholder="TR-DHK-2026-XXXX"
                  value={binOrTin}
                  onChange={(e) => setBinOrTin(e.target.value)}
                  className="w-full p-2.5 rounded-lg bg-[#060B18] border border-[#1E3A5F] text-white font-mono placeholder-slate-500 focus:outline-none focus:border-teal-400"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-medium mb-1">
                  {isBangla ? 'দোকানের ঠিকানা ও এলাকা' : 'Location & Address'}
                </label>
                <input
                  type="text"
                  placeholder="e.g., Mirpur-10, Dhaka"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className="w-full p-2.5 rounded-lg bg-[#060B18] border border-[#1E3A5F] text-white placeholder-slate-500 focus:outline-none focus:border-teal-400"
                />
              </div>
            </div>
          </div>

          {/* Section 2: Liquid Drawers & MFS Numbers */}
          <div className="p-5 rounded-2xl bg-[#0C1527] border border-[#1E3A5F]/45 space-y-4 font-tabular">
            <div className="flex items-center justify-between pb-3 border-b border-[#15233E]">
              <div className="flex items-center gap-2">
                <Wallet className="w-4 h-4 text-teal-400" />
                <h3 className="text-sm font-bold text-white font-sans">
                  {isBangla ? 'নগদ তহবিল, বিকাশ/নগদ অ্যাকাউন্ট ও MFS নম্বর' : 'Liquid Balances & MFS Payment Channels'}
                </h3>
              </div>
              <span className="text-xs text-teal-300 font-bold">
                {isBangla ? 'মোট তহবিল:' : 'Total Cash:'}{' '}
                {formatTaka(
                  (parseFloat(cashInHand) || 0) +
                    (parseFloat(bkashBalance) || 0) +
                    (parseFloat(nagadBalance) || 0) +
                    (parseFloat(bankBalance) || 0),
                  language
                )}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
              <div>
                <label className="block text-slate-300 font-medium mb-1 font-sans">
                  {isBangla ? `হাতে নগদ ড্রয়ার (${formCurrencyMeta.symbol})` : `Cash in Hand (${formCurrencyMeta.code})`}
                </label>
                <input
                  type="number"
                  min="0"
                  value={cashInHand}
                  onChange={(e) => setCashInHand(e.target.value)}
                  className="w-full p-2.5 rounded-lg bg-[#060B18] border border-[#1E3A5F] text-white focus:outline-none focus:border-teal-400 font-bold"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-medium mb-1 font-sans">
                  {isBangla ? `বিকাশ ব্যালেন্স (${formCurrencyMeta.symbol})` : `bKash Balance (${formCurrencyMeta.code})`}
                </label>
                <input
                  type="number"
                  min="0"
                  value={bkashBalance}
                  onChange={(e) => setBkashBalance(e.target.value)}
                  className="w-full p-2.5 rounded-lg bg-[#060B18] border border-[#1E3A5F] text-pink-300 focus:outline-none focus:border-teal-400 font-bold"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-medium mb-1 font-sans">
                  {isBangla ? `নগদ ব্যালেন্স (${formCurrencyMeta.symbol})` : `Nagad Balance (${formCurrencyMeta.code})`}
                </label>
                <input
                  type="number"
                  min="0"
                  value={nagadBalance}
                  onChange={(e) => setNagadBalance(e.target.value)}
                  className="w-full p-2.5 rounded-lg bg-[#060B18] border border-[#1E3A5F] text-orange-300 focus:outline-none focus:border-teal-400 font-bold"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-medium mb-1 font-sans">
                  {isBangla ? `ব্যাংক একাউন্ট ব্যালেন্স (${formCurrencyMeta.symbol})` : `Bank Balance (${formCurrencyMeta.code})`}
                </label>
                <input
                  type="number"
                  min="0"
                  value={bankBalance}
                  onChange={(e) => setBankBalance(e.target.value)}
                  className="w-full p-2.5 rounded-lg bg-[#060B18] border border-[#1E3A5F] text-cyan-300 focus:outline-none focus:border-teal-400 font-bold"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs pt-2 border-t border-[#15233E]/60 font-sans">
              <div>
                <label className="flex items-center gap-1.5 text-slate-300 font-medium mb-1">
                  <Phone className="w-3 h-3 text-pink-400" />
                  <span>{isBangla ? 'বিকাশ মার্চেন্ট / পেমেন্ট নম্বর' : 'bKash Payment Number'}</span>
                </label>
                <input
                  type="text"
                  placeholder="017XX-XXXXXX"
                  value={bkashNumber}
                  onChange={(e) => setBkashNumber(e.target.value)}
                  className="w-full p-2.5 rounded-lg bg-[#060B18] border border-[#1E3A5F] text-white font-mono placeholder-slate-500 focus:outline-none focus:border-teal-400"
                />
              </div>

              <div>
                <label className="flex items-center gap-1.5 text-slate-300 font-medium mb-1">
                  <Phone className="w-3 h-3 text-orange-400" />
                  <span>{isBangla ? 'নগদ (Nagad) পেমেন্ট নম্বর' : 'Nagad Payment Number'}</span>
                </label>
                <input
                  type="text"
                  placeholder="018XX-XXXXXX"
                  value={nagadNumber}
                  onChange={(e) => setNagadNumber(e.target.value)}
                  className="w-full p-2.5 rounded-lg bg-[#060B18] border border-[#1E3A5F] text-white font-mono placeholder-slate-500 focus:outline-none focus:border-teal-400"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-medium mb-1">
                  {isBangla ? 'MFS ক্যাশআউট চার্জ (%)' : 'MFS Cashout Fee (%)'}
                </label>
                <input
                  type="number"
                  min="0"
                  max="10"
                  step="0.05"
                  value={mfsFeePercent}
                  onChange={(e) => setMfsFeePercent(e.target.value)}
                  className="w-full p-2.5 rounded-lg bg-[#060B18] border border-[#1E3A5F] text-white font-tabular focus:outline-none focus:border-teal-400"
                />
              </div>
            </div>
          </div>

          {/* Section 3: Monthly Baselines, Tax, Credit Terms & Invoice Footer */}
          <div className="p-5 rounded-2xl bg-[#0C1527] border border-[#1E3A5F]/45 space-y-4">
            <div className="flex items-center gap-2 pb-3 border-b border-[#15233E]">
              <Shield className="w-4 h-4 text-teal-400" />
              <h3 className="text-sm font-bold text-white">
                {isBangla
                  ? 'আর্থিক বেসলাইন, ভ্যাট, বাকির মেয়াদ ও ইনভয়েস শর্তাবলী'
                  : 'Financial Baselines, VAT, Credit Terms & Invoice Footer'}
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
              <div>
                <label className="block text-slate-300 font-medium mb-1">
                  {isBangla ? 'ব্যবসার মুদ্রা (Currency Choice)' : 'Business Currency'}
                </label>
                <select
                  aria-label={isBangla ? 'ব্যবসার মুদ্রা' : 'Business Currency'}
                  value={formCurrencyMeta.code}
                  onChange={(e) => setCurrency(e.target.value)}
                  className="w-full p-2.5 rounded-lg bg-[#060B18] border border-[#1E3A5F] text-white focus:outline-none focus:border-teal-400"
                >
                  {SUPPORTED_CURRENCIES.map((cur) => (
                    <option key={cur.code} value={cur.code}>
                      {isBangla ? cur.labelBn : cur.labelEn}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-slate-300 font-medium mb-1">
                  {isBangla
                    ? `গড় মাসিক বিক্রি (${formCurrencyMeta.symbol})`
                    : `Avg Monthly Revenue (${formCurrencyMeta.code})`}
                </label>
                <input
                  type="number"
                  min="0"
                  value={monthlyRevenueAverage}
                  onChange={(e) => setMonthlyRevenueAverage(e.target.value)}
                  className="w-full p-2.5 rounded-lg bg-[#060B18] border border-[#1E3A5F] text-emerald-300 font-tabular font-bold focus:outline-none focus:border-teal-400"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-medium mb-1">
                  {isBangla
                    ? `গড় মাসিক খরচ / বার্ন রেট (${formCurrencyMeta.symbol})`
                    : `Avg Monthly Burn Rate (${formCurrencyMeta.code})`}
                </label>
                <input
                  type="number"
                  min="0"
                  value={monthlyBurnRate}
                  onChange={(e) => setMonthlyBurnRate(e.target.value)}
                  className="w-full p-2.5 rounded-lg bg-[#060B18] border border-[#1E3A5F] text-rose-300 font-tabular font-bold focus:outline-none focus:border-teal-400"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-medium mb-1">
                  {isBangla
                    ? `দৈনিক গড় বিক্রয় লক্ষ্যমাত্রা (${formCurrencyMeta.symbol})`
                    : `Target Daily Sales (${formCurrencyMeta.code})`}
                </label>
                <input
                  type="number"
                  min="0"
                  value={dailySalesAverage}
                  onChange={(e) => setDailySalesAverage(e.target.value)}
                  className="w-full p-2.5 rounded-lg bg-[#060B18] border border-[#1E3A5F] text-white font-tabular focus:outline-none focus:border-teal-400"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-medium mb-1">
                  {isBangla ? 'টার্গেট ক্যাশ রিজার্ভ বাফার' : 'Target Cash Buffer'}
                </label>
                <select
                  value={targetReserveMonths}
                  onChange={(e) => setTargetReserveMonths(parseInt(e.target.value, 10))}
                  className="w-full p-2.5 rounded-lg bg-[#060B18] border border-[#1E3A5F] text-white focus:outline-none focus:border-teal-400"
                >
                  <option value={1}>{isBangla ? '১ মাস (সাধারণ)' : '1 Month (Lean)'}</option>
                  <option value={2}>{isBangla ? '২ মাস (প্রস্তাবিত)' : '2 Months (Recommended)'}</option>
                  <option value={3}>{isBangla ? '৩ মাস (উচ্চ নিরাপত্তা)' : '3 Months (High Safety)'}</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-300 font-medium mb-1">
                  {isBangla ? 'অর্থবছর শুরু (Fiscal Year)' : 'Fiscal Year Cycle'}
                </label>
                <select
                  value={fiscalYearStartMonth}
                  onChange={(e) => setFiscalYearStartMonth(e.target.value as 'july' | 'january')}
                  className="w-full p-2.5 rounded-lg bg-[#060B18] border border-[#1E3A5F] text-white focus:outline-none focus:border-teal-400"
                >
                  <option value="july">
                    {isBangla ? 'জুলাই – জুন (বাংলাদেশ অর্থবছর)' : 'July – June (Bangladesh FY)'}
                  </option>
                  <option value="january">
                    {isBangla ? 'জানুয়ারি – ডিসেম্বর (ক্যালেন্ডার)' : 'January – December (Calendar)'}
                  </option>
                </select>
              </div>

              <div>
                <label className="block text-slate-300 font-medium mb-1">
                  {isBangla ? 'ডিফল্ট ভ্যাট / ট্যাক্স (%)' : 'Default VAT / Tax (%)'}
                </label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="0.5"
                  value={vatPercent}
                  onChange={(e) => setVatPercent(e.target.value)}
                  className="w-full p-2.5 rounded-lg bg-[#060B18] border border-[#1E3A5F] text-white font-tabular focus:outline-none focus:border-teal-400"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-medium mb-1">
                  {isBangla ? 'গ্রাহক বাকির ডিফল্ট মেয়াদ (দিন)' : 'Default Credit Terms (Days)'}
                </label>
                <input
                  type="number"
                  min="1"
                  max="365"
                  value={defaultCreditTermsDays}
                  onChange={(e) => setDefaultCreditTermsDays(e.target.value)}
                  className="w-full p-2.5 rounded-lg bg-[#060B18] border border-[#1E3A5F] text-white font-tabular focus:outline-none focus:border-teal-400"
                />
              </div>

              <div className="sm:col-span-2 lg:col-span-4">
                <label className="flex items-center gap-1.5 text-slate-300 font-medium mb-1">
                  <FileText className="w-3.5 h-3.5 text-teal-400" />
                  <span>
                    {isBangla
                      ? 'ইনভয়েস ও মানি রিসিট শর্তাবলী (কাস্টম ফুটনোট)'
                      : 'Custom Invoice & Money Receipt Terms Footer'}
                  </span>
                </label>
                <input
                  type="text"
                  placeholder={
                    isBangla
                      ? 'যেমন: বিক্রিত মাল ফেরতযোগ্য নয়। বাকি বিল সময়মতো বিকাশ/নগদে পরিশোধ করুন।'
                      : 'e.g., Goods once sold cannot be returned. Please settle invoices via Cash or bKash.'
                  }
                  value={invoiceFooterNote}
                  onChange={(e) => setInvoiceFooterNote(e.target.value)}
                  className="w-full p-2.5 rounded-lg bg-[#060B18] border border-[#1E3A5F] text-white placeholder-slate-500 focus:outline-none focus:border-teal-400"
                />
              </div>
            </div>
          </div>

          {/* Action Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-[#0C1527] border border-[#1E3A5F]/40">
            <div className="text-xs text-slate-400">
              {formMode === 'create'
                ? isBangla
                  ? 'সংরক্ষণ করলে নতুন ব্যবসাটি আপনার সংরক্ষিত ব্যবসার তালিকায় যোগ হবে ও সক্রিয় হবে।'
                  : 'Submitting will save this new business to your profile list and activate it immediately.'
                : isBangla
                ? 'এই ব্যবসার তথ্য, যোগাযোগ, ইনভয়েস ফুটনোট এবং MFS নম্বর ইনভয়েস/রিপোর্টে স্বয়ংক্রিয়ভাবে ব্যবহৃত হবে।'
                : 'Saved business contact, MFS numbers, credit terms, and invoice notes sync across reports and invoices.'}
            </div>

            <div className="flex items-center gap-2">
              {formMode === 'create' && (
                <button
                  type="button"
                  onClick={cancelCreateMode}
                  className="px-4 py-2 text-xs font-semibold text-slate-300 hover:text-white bg-[#15233E] rounded-lg transition-colors"
                >
                  {isBangla ? 'ফিরে যান' : 'Cancel'}
                </button>
              )}
              <button
                type="submit"
                className="flex items-center gap-1.5 px-5 py-2 text-xs font-bold text-slate-950 bg-teal-400 hover:bg-teal-300 rounded-lg shadow-sm transition-colors"
              >
                {formMode === 'create' ? <Plus className="w-4 h-4" /> : <Save className="w-4 h-4" />}
                <span>
                  {formMode === 'create'
                    ? isBangla
                      ? 'নতুন ব্যবসা তৈরি ও সক্রিয় করুন'
                      : 'Create & Activate Business'
                    : isBangla
                    ? 'ব্যবসার সেটিংস সংরক্ষণ করুন'
                    : 'Save Business Settings'}
                </span>
              </button>
            </div>
          </div>
        </form>
      )}

      {/* ==================================================================== */}
      {/* SAVED BUSINESSES, DEMO PRESETS & BACKUP                              */}
      {/* ==================================================================== */}
      {showWorkspaceSection && (
        <div className="p-5 rounded-2xl bg-[#0C1527] border border-[#1E3A5F]/45 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white">
              {isBangla ? 'আপনার সংরক্ষিত ব্যবসা, ডেমো ও ব্যাকআপ' : 'Saved Businesses, Demo Presets & Backup'}
            </h3>
            {formMode === 'edit' && (
              <button
                type="button"
                onClick={enterCreateMode}
                className="text-xs font-semibold text-teal-400 hover:text-teal-300 flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{isBangla ? 'নতুন ব্যবসা যুক্ত করুন' : 'Add Business'}</span>
              </button>
            )}
          </div>

          {/* User-Created Custom Businesses */}
          <div className="p-4 rounded-xl bg-[#091122] border border-[#15233E] space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <div className="font-bold text-white flex items-center gap-2">
                <Building2 className="w-4 h-4 text-teal-400" />
                <span>
                  {isBangla
                    ? `আপনার যুক্তকৃত ব্যবসা প্রোফাইলসমূহ (${customBusinesses.length})`
                    : `Your Custom Business Profiles (${customBusinesses.length})`}
                </span>
              </div>
            </div>

            {customBusinesses.length === 0 ? (
              <p className="text-slate-400 text-[11px]">
                {isBangla
                  ? 'এখনো কোনো নিজস্ব ব্যবসা যুক্ত করা হয়নি। উপরের "+ নতুন ব্যবসার প্রোফাইল যুক্ত করুন" বাটনে ক্লিক করে নতুন ব্যবসা তৈরি করুন।'
                  : 'No custom business profiles yet. Click "+ Add New Business Profile" above to create your own workspace.'}
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {customBusinesses.map((biz) => {
                  const isActive = selectedPresetKey === biz.id || profile.id === biz.id;
                  return (
                    <div
                      key={biz.id}
                      className={`p-3 rounded-lg border flex items-center justify-between gap-2 ${
                        isActive
                          ? 'bg-teal-500/15 border-teal-500/45'
                          : 'bg-[#0C1527] border-[#1E3A5F]/60'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-white truncate">
                          {isBangla ? biz.nameBn : biz.name}
                        </div>
                        <div className="text-[11px] text-slate-400 truncate">
                          {isBangla ? biz.industryBn : biz.industry} · {biz.location}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {isActive ? (
                          <span className="px-2 py-1 rounded bg-teal-500/20 text-teal-300 text-[10px] font-bold">
                            {isBangla ? 'সক্রিয়' : 'Active'}
                          </span>
                        ) : (
                          onSelectWorkspace && (
                            <button
                              type="button"
                              onClick={() => onSelectWorkspace(biz.id)}
                              className="px-2.5 py-1 rounded bg-[#15233E] hover:bg-teal-500/20 text-slate-200 hover:text-teal-300 text-[11px] font-semibold flex items-center gap-1 transition"
                            >
                              <ArrowRightLeft className="w-3 h-3" />
                              <span>{isBangla ? 'চালু করুন' : 'Switch'}</span>
                            </button>
                          )
                        )}
                        {onDeleteCustomBusiness && (
                          <button
                            type="button"
                            onClick={() => onDeleteCustomBusiness(biz.id)}
                            title={isBangla ? 'প্রোফাইল মুছুন' : 'Delete Profile'}
                            className="p-1.5 rounded bg-[#15233E] hover:bg-rose-500/20 text-slate-400 hover:text-rose-300 transition"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="p-4 rounded-xl bg-[#091122] border border-[#15233E] space-y-2.5">
              <div className="font-bold text-white">
                {isBangla ? 'সম্পূর্ণ প্রোফাইল ও সেটিংস ব্যাকআপ (PDF ও CSV)' : 'Full Profile & Settings Backup (PDF & CSV)'}
              </div>
              <p className="text-slate-400 text-[11px]">
                {isBangla
                  ? 'আপনার ব্যবসার প্রোফাইল, MFS নম্বর ও কাস্টম অ্যাপ্লিকেশন সেটিংস এক ক্লিকে PDF অথবা সেল-অনুযায়ী CSV ফাইলে ডাউনলোড করুন।'
                  : 'Download active business profile and customized application preferences as PDF or structured CSV.'}
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleExportBackupPDF}
                  disabled={isExportingBackupPdf}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-slate-950 bg-teal-400 hover:bg-teal-300 disabled:opacity-60 rounded-lg transition-colors"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>
                    {isExportingBackupPdf
                      ? isBangla
                        ? 'PDF তৈরি হচ্ছে...'
                        : 'Generating PDF...'
                      : isBangla
                      ? 'PDF ডাউনলোড'
                      : 'Download PDF'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={handleExportBackupCSV}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:text-white bg-[#111D35] hover:bg-[#152542] border border-[#1E3A5F] rounded-lg transition-colors"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" />
                  <span>{isBangla ? 'CSV ডাউনলোড' : 'Download CSV'}</span>
                </button>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-[#091122] border border-[#15233E] space-y-2">
              <div className="font-bold text-white">{isBangla ? 'ডেমো ব্যবসা লোড / রিসেট করুন' : 'Load / Reset Demo Presets'}</div>
              <p className="text-slate-400 text-[11px]">
                {isBangla
                  ? 'নমুনা ব্যবসাগুলোর যেকোনো একটি লোড বা রিসেট করে পরীক্ষা করুন।'
                  : 'Switch to or reset any built-in sample workspace.'}
              </p>
              <div className="flex flex-wrap gap-1.5 mt-2">
                {Object.entries(PRESETS).map(([key, data]) => (
                  <button
                    type="button"
                    key={key}
                    onClick={() => onResetPreset(key)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] rounded transition-colors ${
                      selectedPresetKey === key
                        ? 'bg-teal-500/20 text-teal-300 font-semibold border border-teal-500/30'
                        : 'bg-[#111D35] text-slate-300 hover:text-white'
                    }`}
                  >
                    <span>{isBangla ? data.profile.nameBn : data.profile.name}</span>
                    {key === 'shobuj_mart' && (
                      <span className="px-1 py-0.5 rounded text-[9px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30">
                        {isBangla ? 'সিমুলেটেড ডেমো ডেটা' : 'Simulated Demo Data'}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
