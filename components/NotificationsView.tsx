'use client';

import React, { useState, useMemo, useEffect, useCallback } from 'react';
import {
  BusinessProfile,
  FinancialHealthMetrics,
  CustomerDue,
  SupplierPayable,
  Transaction,
} from '@/lib/types';
import { Language, DICTIONARY, formatTaka, formatDateBD } from '@/lib/i18n';
import {
  AppNotification,
  NotificationCategory,
  NotificationSeverity,
  NotificationPreferences,
  DEFAULT_NOTIFICATION_PREFERENCES,
  generateActualRecordNotifications,
  reconcileNotificationsWithState,
} from '@/lib/notifications-engine';
import { StorageService } from '@/services/storage-service';
import {
  Bell,
  AlertTriangle,
  CheckCircle2,
  Calendar,
  Truck,
  BookOpen,
  Sparkles,
  ArrowRight,
  Check,
  Trash2,
  SlidersHorizontal,
  RotateCcw,
  Search,
  Filter,
  DollarSign,
  TrendingDown,
  FileSpreadsheet,
  Scale,
  ShieldCheck,
  X,
  Info,
  Archive,
  Eye,
  AlertCircle,
  PlusCircle,
} from 'lucide-react';
import { EmptyState } from '@/components/ui/EmptyState';

interface NotificationsViewProps {
  customerDues: CustomerDue[];
  supplierPayables: SupplierPayable[];
  transactions: Transaction[];
  budgetLimits?: Record<string, number>;
  metrics: FinancialHealthMetrics;
  profile: BusinessProfile;
  language: Language;
  onNavigateTab: (tab: string) => void;
  onSelectCustomerForReminder: (customer: CustomerDue) => void;
  onOpenNewTxModal?: () => void;
}

export function NotificationsView({
  customerDues,
  supplierPayables,
  transactions,
  budgetLimits,
  metrics,
  profile,
  language,
  onNavigateTab,
  onSelectCustomerForReminder,
  onOpenNewTxModal,
}: NotificationsViewProps) {
  const t = DICTIONARY[language];
  const isBangla = language === 'bn';

  // 1. Persistent User Preferences State
  const [preferences, setPreferences] = useState<NotificationPreferences>(() => {
    const saved = StorageService.loadNotificationPreferences();
    return saved
      ? { ...DEFAULT_NOTIFICATION_PREFERENCES, ...saved }
      : { ...DEFAULT_NOTIFICATION_PREFERENCES };
  });

  // 2. Persistent Read and Dismissed ID sets
  const [readIds, setReadIds] = useState<Set<string>>(() => {
    return new Set(StorageService.loadNotificationReadIds());
  });

  const [dismissedIds, setDismissedIds] = useState<Set<string>>(() => {
    return new Set(StorageService.loadNotificationDismissedIds());
  });

  // UI state
  const [isPreferencesOpen, setIsPreferencesOpen] = useState(false);
  const [filterSeverity, setFilterSeverity] = useState<'all' | 'high' | 'unread' | 'dismissed'>('all');
  const [filterCategory, setFilterCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);

  // Auto-dismiss temporary toast feedback
  useEffect(() => {
    if (!actionFeedback) return;
    const timer = setTimeout(() => setActionFeedback(null), 3000);
    return () => clearTimeout(timer);
  }, [actionFeedback]);

  // Generate deterministic in-app notifications directly from actual saved records & thresholds
  const allGeneratedNotifications = useMemo(() => {
    const fresh = generateActualRecordNotifications(
      {
        profile,
        metrics,
        customerDues,
        supplierPayables,
        transactions,
        budgetLimits,
        preferences,
      },
      language
    );

    return reconcileNotificationsWithState(fresh, readIds, dismissedIds);
  }, [
    profile,
    metrics,
    customerDues,
    supplierPayables,
    transactions,
    budgetLimits,
    preferences,
    readIds,
    dismissedIds,
    language,
  ]);

  // Active vs Dismissed separation
  const activeNotifications = useMemo(
    () => allGeneratedNotifications.filter((n) => !n.dismissed),
    [allGeneratedNotifications]
  );

  const dismissedNotifications = useMemo(
    () => allGeneratedNotifications.filter((n) => n.dismissed),
    [allGeneratedNotifications]
  );

  // Notification Counts
  const unreadCount = useMemo(
    () => activeNotifications.filter((n) => !n.read).length,
    [activeNotifications]
  );

  const highPriorityCount = useMemo(
    () => activeNotifications.filter((n) => n.severity === 'HIGH').length,
    [activeNotifications]
  );

  const overdueInvoicesTotal = useMemo(() => {
    return activeNotifications
      .filter((n) => n.category === 'overdue_invoice' && n.amountBDT)
      .reduce((sum, n) => sum + (n.amountBDT || 0), 0);
  }, [activeNotifications]);

  const upcomingPayablesTotal = useMemo(() => {
    return activeNotifications
      .filter((n) => n.category === 'upcoming_payable' && n.amountBDT)
      .reduce((sum, n) => sum + (n.amountBDT || 0), 0);
  }, [activeNotifications]);

  // Handle Mark All Read
  const handleMarkAllRead = useCallback(() => {
    const newRead = new Set(readIds);
    activeNotifications.forEach((n) => newRead.add(n.id));
    setReadIds(newRead);
    StorageService.saveNotificationReadIds(Array.from(newRead));
    setActionFeedback(isBangla ? 'সব নোটিফিকেশন পড়া হিসেবে চিহ্নিত হয়েছে' : 'All notifications marked as read');
  }, [readIds, activeNotifications, isBangla]);

  // Handle Toggle Read
  const handleToggleRead = useCallback(
    (id: string) => {
      const newRead = new Set(readIds);
      if (newRead.has(id)) {
        newRead.delete(id);
      } else {
        newRead.add(id);
      }
      setReadIds(newRead);
      StorageService.saveNotificationReadIds(Array.from(newRead));
    },
    [readIds]
  );

  // Handle Dismiss Notification
  const handleDismiss = useCallback(
    (id: string) => {
      const newDismissed = new Set(dismissedIds);
      newDismissed.add(id);
      setDismissedIds(newDismissed);
      StorageService.saveNotificationDismissedIds(Array.from(newDismissed));
      setActionFeedback(isBangla ? 'নোটিফিকেশন বাতিল (Dismiss) করা হয়েছে' : 'Notification dismissed');
    },
    [dismissedIds, isBangla]
  );

  // Handle Restore Dismissed Notification
  const handleRestore = useCallback(
    (id: string) => {
      const newDismissed = new Set(dismissedIds);
      newDismissed.delete(id);
      setDismissedIds(newDismissed);
      StorageService.saveNotificationDismissedIds(Array.from(newDismissed));
      setActionFeedback(isBangla ? 'নোটিফিকেশন পুনরায় সক্রিয় করা হয়েছে' : 'Notification restored');
    },
    [dismissedIds, isBangla]
  );

  // Handle Clear All Dismissed
  const handleClearAllDismissed = useCallback(() => {
    setDismissedIds(new Set());
    StorageService.saveNotificationDismissedIds([]);
    setActionFeedback(isBangla ? 'বাতিল তালিকা সম্পূর্ণ পরিষ্কার করা হয়েছে' : 'Dismissed list cleared');
  }, [isBangla]);

  // Save Preferences
  const handleSavePreferences = (newPrefs: NotificationPreferences) => {
    setPreferences(newPrefs);
    StorageService.saveNotificationPreferences(newPrefs);
    setIsPreferencesOpen(false);
    setActionFeedback(isBangla ? 'সতর্কবার্তা সেটিংস সফলভাবে সংরক্ষিত হয়েছে' : 'Notification preferences saved');
  };

  // Reset Preferences to default
  const handleResetPreferences = () => {
    setPreferences(DEFAULT_NOTIFICATION_PREFERENCES);
    StorageService.saveNotificationPreferences(DEFAULT_NOTIFICATION_PREFERENCES);
    setActionFeedback(isBangla ? 'ডিফল্ট সেটিংস পুনর্নির্ধারণ করা হয়েছে' : 'Reset to default preferences');
  };

  // Filter and Search logic
  const displayedNotifications = useMemo(() => {
    let list = filterSeverity === 'dismissed' ? dismissedNotifications : activeNotifications;

    // Severity / Read filter
    if (filterSeverity === 'high') {
      list = list.filter((n) => n.severity === 'HIGH');
    } else if (filterSeverity === 'unread') {
      list = list.filter((n) => !n.read);
    }

    // Category filter
    if (filterCategory !== 'all') {
      list = list.filter((n) => n.category === filterCategory);
    }

    // Search query filter
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter((n) => {
        return (
          n.title.toLowerCase().includes(q) ||
          n.titleBn.toLowerCase().includes(q) ||
          n.message.toLowerCase().includes(q) ||
          n.messageBn.toLowerCase().includes(q) ||
          (n.entityName && n.entityName.toLowerCase().includes(q))
        );
      });
    }

    return list;
  }, [
    activeNotifications,
    dismissedNotifications,
    filterSeverity,
    filterCategory,
    searchQuery,
  ]);

  // Handle CTA Action click
  const handleNotificationAction = (notif: AppNotification) => {
    // If overdue invoice and customer exists, open reminder modal
    if (notif.category === 'overdue_invoice' && notif.entityId) {
      const targetCustomer = customerDues.find((c) => c.id === notif.entityId);
      if (targetCustomer) {
        onSelectCustomerForReminder(targetCustomer);
        return;
      }
    }

    if (notif.category === 'missing_record' && notif.actionLabel?.includes('Entry') && onOpenNewTxModal) {
      onOpenNewTxModal();
      return;
    }

    if (notif.linkTab) {
      onNavigateTab(notif.linkTab);
    }
  };

  // Category Icon & Styling Helper
  const getCategoryMeta = (category?: NotificationCategory) => {
    switch (category) {
      case 'overdue_invoice':
        return {
          icon: BookOpen,
          color: 'text-rose-400 bg-rose-500/10 border-rose-500/20',
          labelBn: 'বাকির খাতা',
          labelEn: 'Receivables',
        };
      case 'upcoming_payable':
        return {
          icon: Truck,
          color: 'text-amber-400 bg-amber-500/10 border-amber-500/20',
          labelBn: 'মহাজন বিল',
          labelEn: 'Payables',
        };
      case 'budget_breach':
        return {
          icon: DollarSign,
          color: 'text-orange-400 bg-orange-500/10 border-orange-500/20',
          labelBn: 'বাজেট সীমা',
          labelEn: 'Budget Breach',
        };
      case 'cash_shortage':
        return {
          icon: TrendingDown,
          color: 'text-rose-400 bg-rose-500/10 border-rose-500/20',
          labelBn: 'নগদ ঘাটতি',
          labelEn: 'Cash Shortage',
        };
      case 'missing_record':
        return {
          icon: FileSpreadsheet,
          color: 'text-sky-400 bg-sky-500/10 border-sky-500/20',
          labelBn: 'হিসাব অসম্পূর্ণ',
          labelEn: 'Record Hygiene',
        };
      case 'loan_installment':
        return {
          icon: Scale,
          color: 'text-purple-400 bg-purple-500/10 border-purple-500/20',
          labelBn: 'ঋণের কিস্তি',
          labelEn: 'Loan Installment',
        };
      default:
        return {
          icon: Bell,
          color: 'text-teal-400 bg-teal-500/10 border-teal-500/20',
          labelBn: 'সাধারণ সতর্কতা',
          labelEn: 'General Alert',
        };
    }
  };

  return (
    <div className="space-y-6 select-none font-sans">
      {/* Toast Feedback */}
      {actionFeedback && (
        <div className="fixed top-16 right-4 z-50 p-3 bg-teal-950 border border-teal-500 text-teal-200 text-xs font-semibold rounded-xl shadow-2xl flex items-center gap-2 animate-in fade-in slide-in-from-top-2">
          <CheckCircle2 className="w-4 h-4 text-teal-400" />
          <span>{actionFeedback}</span>
        </div>
      )}

      {/* 1. Top Header Banner */}
      <div className="p-5 rounded-2xl bg-[#0C1527] border border-[#1E3A5F]/45 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-teal-500/10 border border-teal-500/20 text-teal-400">
              <Bell className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-bold text-white tracking-tight">
                  {isBangla ? 'বিজ্ঞপ্তি ও আর্থিক সতর্কতা কেন্দ্র' : 'Financial Notifications & Alerts Center'}
                </h2>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-teal-500/20 text-teal-300 border border-teal-500/30">
                  {isBangla ? 'ইন-অ্যাপ রিয়েল-টাইম' : 'In-App Live Monitoring'}
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5 max-w-2xl">
                {isBangla
                  ? 'গ্রাহকের মেয়াদোত্তীর্ণ বকেয়া, মহাজনের পাওনা, বাজেট অতিক্রম, নগদ ঘাটতি, অসম্পূর্ণ ভাউচার এবং আসন্ন ঋণের কিস্তির স্বয়ংক্রিয় সতর্কবার্তা।'
                  : 'Actionable operational alerts generated directly from saved ledger records and configured financial thresholds.'}
              </p>
            </div>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          <button
            onClick={() => setIsPreferencesOpen(true)}
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-300 bg-[#111D35] hover:bg-[#152542] border border-[#1E3A5F] rounded-lg transition-colors whitespace-nowrap"
            title="Configure Thresholds & Categories"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-teal-400" />
            <span>{isBangla ? 'সতর্কতা সেটিংস' : 'Thresholds & Prefs'}</span>
          </button>

          <button
            onClick={handleMarkAllRead}
            disabled={unreadCount === 0}
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-300 bg-[#111D35] hover:bg-[#152542] disabled:opacity-40 border border-[#1E3A5F] rounded-lg transition-colors whitespace-nowrap"
          >
            <Check className="w-3.5 h-3.5 text-teal-400" />
            <span>{isBangla ? 'সব পড়া হয়েছে' : 'Mark All Read'}</span>
          </button>
        </div>
      </div>

      {/* 2. Key Metrics Overview Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-3.5 rounded-xl bg-[#091122] border border-[#15233E] space-y-1">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>{isBangla ? 'সক্রিয় সতর্কতা' : 'Active Alerts'}</span>
            <Bell className="w-3.5 h-3.5 text-teal-400" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-xl font-bold text-white font-tabular">
              {activeNotifications.length}
            </span>
            {unreadCount > 0 && (
              <span className="text-[10px] font-semibold text-teal-400 bg-teal-500/10 px-1.5 py-0.5 rounded">
                {unreadCount} {isBangla ? 'অপঠিত' : 'unread'}
              </span>
            )}
          </div>
        </div>

        <div className="p-3.5 rounded-xl bg-[#091122] border border-[#15233E] space-y-1">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>{isBangla ? 'জরুরি অগ্রাধিকার' : 'High Priority'}</span>
            <AlertTriangle className="w-3.5 h-3.5 text-rose-400" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-xl font-bold text-rose-400 font-tabular">
              {highPriorityCount}
            </span>
            <span className="text-[10px] text-slate-500 font-tabular">
              {isBangla ? 'তাৎক্ষণিক পদক্ষেপ প্রয়োজন' : 'Action required'}
            </span>
          </div>
        </div>

        <div className="p-3.5 rounded-xl bg-[#091122] border border-[#15233E] space-y-1">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>{isBangla ? 'মেয়াদোত্তীর্ণ বকেয়া' : 'Overdue Invoices'}</span>
            <BookOpen className="w-3.5 h-3.5 text-rose-400" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-lg font-bold text-white font-tabular">
              {formatTaka(overdueInvoicesTotal, language)}
            </span>
          </div>
        </div>

        <div className="p-3.5 rounded-xl bg-[#091122] border border-[#15233E] space-y-1">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>{isBangla ? 'আসন্ন মহাজন প্রদেয়' : 'Upcoming Payables'}</span>
            <Truck className="w-3.5 h-3.5 text-amber-400" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-lg font-bold text-white font-tabular">
              {formatTaka(upcomingPayablesTotal, language)}
            </span>
          </div>
        </div>
      </div>

      {/* 3. In-App Notification Operational Guarantee Banner */}
      <div className="p-3.5 rounded-xl bg-[#081226] border border-[#152A4A] flex items-start gap-3 text-xs text-slate-300">
        <Info className="w-4 h-4 text-teal-400 shrink-0 mt-0.5" />
        <div className="space-y-0.5 leading-relaxed">
          <span className="font-semibold text-white block">
            {isBangla ? 'ইন-অ্যাপ সতর্কবার্তা পরিচালনা নির্দেশিকা' : 'In-App Operational Integrity'}
          </span>
          <p className="text-slate-400 text-[11px]">
            {isBangla
              ? 'এই সতর্কতাগুলো আপনার প্রকৃত হিসাবের খাতা এবং নির্ধারিত থ্রেশহোল্ড থেকে স্বয়ংক্রিয়ভাবে তৈরি হয়। কোনো অনিষ্পন্ন ঘটনার জন্য ডুপ্লিকেট অ্যালার্ট তৈরি হয় না। কোনো বাইরের এসএমএস বা পুশ সার্ভিস যুক্ত না থাকা পর্যন্ত সমস্ত তথ্য নিরাপদে অ্যাপের ভেতরেই প্রদর্শিত হয়।'
              : 'Alerts are evaluated in real-time from active transactions, customer ledgers, and threshold configurations. Unresolved events are strictly deduplicated. All data remains secure and private inside your in-app workspace.'}
          </p>
        </div>
      </div>

      {/* 4. Filters & Search Bar */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        {/* Status Pills */}
        <div className="flex items-center gap-1.5 p-1 bg-[#091122] rounded-xl border border-[#15233E] text-xs font-medium overflow-x-auto">
          <button
            onClick={() => setFilterSeverity('all')}
            className={`px-3 py-1.5 rounded-lg transition-colors whitespace-nowrap ${
              filterSeverity === 'all'
                ? 'bg-[#111D35] text-white font-semibold'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            {isBangla ? `সব সক্রিয় (${activeNotifications.length})` : `All Active (${activeNotifications.length})`}
          </button>
          <button
            onClick={() => setFilterSeverity('high')}
            className={`px-3 py-1.5 rounded-lg transition-colors whitespace-nowrap ${
              filterSeverity === 'high'
                ? 'bg-rose-500/20 text-rose-300 font-semibold border border-rose-500/30'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            {isBangla ? `🔴 জরুরি (${highPriorityCount})` : `🔴 Urgent (${highPriorityCount})`}
          </button>
          <button
            onClick={() => setFilterSeverity('unread')}
            className={`px-3 py-1.5 rounded-lg transition-colors whitespace-nowrap ${
              filterSeverity === 'unread'
                ? 'bg-teal-500/20 text-teal-300 font-semibold border border-teal-500/30'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            {isBangla ? `অপঠিত (${unreadCount})` : `Unread (${unreadCount})`}
          </button>
          <button
            onClick={() => setFilterSeverity('dismissed')}
            className={`px-3 py-1.5 rounded-lg transition-colors whitespace-nowrap ${
              filterSeverity === 'dismissed'
                ? 'bg-slate-700/40 text-slate-200 font-semibold border border-slate-600'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            {isBangla ? `বাতিলকৃত (${dismissedNotifications.length})` : `Dismissed (${dismissedNotifications.length})`}
          </button>
        </div>

        {/* Category & Search Filter */}
        <div className="flex items-center gap-2">
          <div className="relative">
            <select
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value)}
              className="pl-3 pr-8 py-1.5 rounded-lg bg-[#091122] border border-[#1E3A5F] text-xs text-slate-200 focus:outline-none focus:border-teal-400"
            >
              <option value="all">{isBangla ? 'সব ক্যাটাগরি' : 'All Categories'}</option>
              <option value="overdue_invoice">{isBangla ? 'মেয়াদোত্তীর্ণ চালান (Invoices)' : 'Overdue Invoices'}</option>
              <option value="upcoming_payable">{isBangla ? 'মহাজন দেনা (Vendor Bills)' : 'Supplier Payables'}</option>
              <option value="budget_breach">{isBangla ? 'বাজেট সীমা অতিক্রম (Budgets)' : 'Budget Breaches'}</option>
              <option value="cash_shortage">{isBangla ? 'নগদ তহবিল ঘাটতি (Cashflow)' : 'Cash Shortages'}</option>
              <option value="missing_record">{isBangla ? 'অসম্পূর্ণ হিসাব (Hygiene)' : 'Missing Records'}</option>
              <option value="loan_installment">{isBangla ? 'ঋণ কিস্তি (Loan EMI)' : 'Loan Installments'}</option>
            </select>
          </div>

          <div className="relative w-full md:w-56">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder={isBangla ? 'খুঁজুন...' : 'Search alerts...'}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-[#091122] border border-[#1E3A5F] text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-teal-400"
            />
          </div>
        </div>
      </div>

      {/* Dismissed Archive Controls Banner */}
      {filterSeverity === 'dismissed' && (
        <div className="p-3 rounded-xl bg-slate-900/60 border border-slate-800 flex items-center justify-between text-xs">
          <div className="flex items-center gap-2 text-slate-400">
            <Archive className="w-4 h-4 text-slate-400" />
            <span>
              {isBangla
                ? `বাতিলকৃত সতর্কতা আর্কাইভ (${dismissedNotifications.length}টি)। প্রয়োজন হলে পুনরায় সক্রিয় করতে পারেন।`
                : `Dismissed alerts archive (${dismissedNotifications.length}). You can restore them anytime.`}
            </span>
          </div>
          {dismissedNotifications.length > 0 && (
            <button
              onClick={handleClearAllDismissed}
              className="text-xs font-semibold text-rose-400 hover:text-rose-300 transition-colors"
            >
              {isBangla ? 'আর্কাইভ পরিষ্কার করুন' : 'Clear Archive'}
            </button>
          )}
        </div>
      )}

      {/* 5. Notifications List */}
      <div className="space-y-3">
        {displayedNotifications.length === 0 ? (
          <EmptyState
            icon={Bell}
            title={
              filterSeverity === 'dismissed'
                ? isBangla
                  ? 'কোনো বাতিলকৃত নোটিফিকেশন নেই'
                  : 'No Dismissed Notifications'
                : isBangla
                ? 'কোনো সক্রিয় সতর্কতা নেই'
                : 'No Notifications'
            }
            description={
              filterSeverity === 'dismissed'
                ? isBangla
                  ? 'আপনার কোনো বাতিল করা নোটিফিকেশন সংরক্ষিত নেই।'
                  : 'You have not dismissed any alerts.'
                : isBangla
                ? 'আপনার বাকির খাতা, মহাজন পাওনা, বাজেট ও নগদ তহবিলের অবস্থা সম্পূর্ণ স্বাভাবিক রয়েছে।'
                : 'All receivables, vendor bills, budget limits, and cash reserves are operating within healthy thresholds.'
            }
          />
        ) : (
          displayedNotifications.map((notif) => {
            const isHigh = notif.severity === 'HIGH';
            const isMedium = notif.severity === 'MEDIUM';
            const meta = getCategoryMeta(notif.category);
            const CategoryIcon = meta.icon;

            return (
              <div
                key={notif.id}
                className={`p-4 rounded-xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                  notif.dismissed
                    ? 'bg-[#091122]/40 border-slate-800/60 opacity-60'
                    : notif.read
                    ? 'bg-[#091122]/60 border-[#15233E] opacity-80'
                    : isHigh
                    ? 'bg-rose-950/20 border-rose-800/40 shadow-sm'
                    : isMedium
                    ? 'bg-[#0C1527] border-[#1E3A5F]/60'
                    : 'bg-[#0C1527] border-[#1E3A5F]/40'
                }`}
              >
                <div className="flex items-start gap-3.5">
                  {/* Category & Severity Icon */}
                  <div className={`p-2.5 rounded-xl shrink-0 mt-0.5 border ${meta.color}`}>
                    <CategoryIcon className="w-4 h-4" />
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-bold text-white tracking-tight">
                        {isBangla ? notif.titleBn : notif.title}
                      </span>

                      {!notif.read && !notif.dismissed && (
                        <span className="w-2 h-2 rounded-full bg-teal-400 shrink-0" title="Unread" />
                      )}

                      {/* Category Label Pill */}
                      <span className="text-[10px] font-medium text-slate-400 bg-[#132240] px-2 py-0.5 rounded border border-[#1E3A5F]">
                        {isBangla ? meta.labelBn : meta.labelEn}
                      </span>

                      {/* Severity Pill */}
                      <span
                        className={`text-[10px] font-semibold px-2 py-0.5 rounded ${
                          isHigh
                            ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                            : isMedium
                            ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                            : 'bg-teal-500/10 text-teal-300 border border-teal-500/20'
                        }`}
                      >
                        {isHigh
                          ? isBangla
                            ? '🔴 জরুরি'
                            : 'High Priority'
                          : isMedium
                          ? isBangla
                            ? '🟡 মধ্যম'
                            : 'Medium'
                          : isBangla
                          ? '🟢 সাধারণ'
                          : 'Notice'}
                      </span>
                    </div>

                    <p className="text-xs text-slate-300 leading-relaxed max-w-2xl">
                      {isBangla ? notif.messageBn || notif.message : notif.message}
                    </p>

                    <div className="text-[10px] text-slate-500 font-tabular flex items-center gap-2 pt-0.5">
                      <span>{formatDateBD(notif.date, language)}</span>
                      {notif.amountBDT !== undefined && (
                        <>
                          <span>·</span>
                          <span className="text-slate-300 font-semibold">
                            {formatTaka(notif.amountBDT, language)}
                          </span>
                        </>
                      )}
                      <span>·</span>
                      <span className="text-slate-500 font-mono text-[9px]">
                        ID: {notif.unresolvedEventKey}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Right: Actions */}
                <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                  {/* Primary Tab Action CTA */}
                  {!notif.dismissed && notif.linkTab && notif.actionLabel && (
                    <button
                      onClick={() => handleNotificationAction(notif)}
                      className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-950 bg-teal-400 hover:bg-teal-300 rounded-lg transition-colors whitespace-nowrap shadow-sm"
                    >
                      <span>{isBangla ? notif.actionLabelBn || notif.actionLabel : notif.actionLabel}</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  )}

                  {/* Toggle Read */}
                  {!notif.dismissed && (
                    <button
                      onClick={() => handleToggleRead(notif.id)}
                      className={`p-1.5 rounded-lg border transition-colors ${
                        notif.read
                          ? 'text-slate-500 border-slate-700 hover:text-white hover:bg-[#132240]'
                          : 'text-teal-400 border-teal-500/30 bg-teal-500/10 hover:bg-teal-500/20'
                      }`}
                      title={notif.read ? 'Mark Unread' : 'Mark Read'}
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                  )}

                  {/* Dismiss or Restore Button */}
                  {notif.dismissed ? (
                    <button
                      onClick={() => handleRestore(notif.id)}
                      className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-slate-300 hover:text-white bg-[#111D35] hover:bg-[#152542] border border-[#1E3A5F] rounded-lg transition-colors"
                      title="Restore to active alerts"
                    >
                      <RotateCcw className="w-3 h-3 text-teal-400" />
                      <span>{isBangla ? 'পুনরুদ্ধার' : 'Restore'}</span>
                    </button>
                  ) : (
                    <button
                      onClick={() => handleDismiss(notif.id)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 border border-transparent hover:border-rose-500/20 transition-colors"
                      title={isBangla ? 'বাতিল করুন (Dismiss)' : 'Dismiss alert'}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* =========================================================================
          6. PREFERENCES & CONFIGURABLE THRESHOLDS MODAL / DRAWER
      ========================================================================== */}
      {isPreferencesOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-[#0C1527] border border-[#1E3A5F] rounded-2xl w-full max-w-lg p-6 space-y-6 shadow-2xl animate-in fade-in zoom-in-95">
            {/* Header */}
            <div className="flex items-center justify-between pb-3 border-b border-[#1E3A5F]">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="w-5 h-5 text-teal-400" />
                <h3 className="text-base font-bold text-white">
                  {isBangla ? 'সতর্কবার্তা থ্রেশহোল্ড ও অগ্রাধিকার সেটিংস' : 'Notification Thresholds & Preferences'}
                </h3>
              </div>
              <button
                onClick={() => setIsPreferencesOpen(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-[#132240]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-400">
              {isBangla
                ? 'আপনার ব্যবসার প্রয়োজন অনুসারে প্রতিটি সতর্কবার্তার সংবেদনশীলতা ও থ্রেশহোল্ড নির্ধারণ করুন।'
                : 'Customize evaluation rules and triggers for automated in-app notifications.'}
            </p>

            {/* Threshold Sliders & Numbers */}
            <div className="space-y-4">
              {/* Overdue Grace Days */}
              <div className="p-3.5 rounded-xl bg-[#091122] border border-[#15233E] space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-slate-200">
                    {isBangla ? 'বাকির খাতা গ্রেস পিরিয়ড (দিন)' : 'Overdue Invoices Grace Period'}
                  </label>
                  <span className="text-xs font-bold text-teal-400 font-tabular">
                    {preferences.overdueGraceDays} {isBangla ? 'দিন' : 'days'}
                  </span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="15"
                  step="1"
                  value={preferences.overdueGraceDays}
                  onChange={(e) =>
                    setPreferences({
                      ...preferences,
                      overdueGraceDays: Number(e.target.value),
                    })
                  }
                  className="w-full accent-teal-400 cursor-pointer"
                />
                <p className="text-[11px] text-slate-400">
                  {isBangla
                    ? `প্রতিশ্রুত তারিখের পর ${preferences.overdueGraceDays} দিন পার হলে বকেয়া সতর্কবার্তা আসবে।`
                    : `Alert triggered after ${preferences.overdueGraceDays} days overdue.`}
                </p>
              </div>

              {/* Supplier Advance Notice Days */}
              <div className="p-3.5 rounded-xl bg-[#091122] border border-[#15233E] space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-slate-200">
                    {isBangla ? 'মহাজন পাওনা অগ্রিম সতর্কতা (দিন)' : 'Supplier Advance Notice Window'}
                  </label>
                  <span className="text-xs font-bold text-amber-400 font-tabular">
                    {preferences.supplierAdvanceNoticeDays} {isBangla ? 'দিন' : 'days'}
                  </span>
                </div>
                <input
                  type="range"
                  min="1"
                  max="30"
                  step="1"
                  value={preferences.supplierAdvanceNoticeDays}
                  onChange={(e) =>
                    setPreferences({
                      ...preferences,
                      supplierAdvanceNoticeDays: Number(e.target.value),
                    })
                  }
                  className="w-full accent-amber-400 cursor-pointer"
                />
                <p className="text-[11px] text-slate-400">
                  {isBangla
                    ? `বিল পরিশোধের তারিখের ${preferences.supplierAdvanceNoticeDays} দিন আগে প্রস্তুতি নেওয়ার তাগাদা আসবে।`
                    : `Notice shown ${preferences.supplierAdvanceNoticeDays} days before due date.`}
                </p>
              </div>

              {/* Budget Breach Threshold */}
              <div className="p-3.5 rounded-xl bg-[#091122] border border-[#15233E] space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-slate-200">
                    {isBangla ? 'বাজেট সতর্কতা থ্রেশহোল্ড (%)' : 'Budget Warning Threshold (%)'}
                  </label>
                  <span className="text-xs font-bold text-orange-400 font-tabular">
                    {preferences.budgetThresholdPercent}%
                  </span>
                </div>
                <input
                  type="range"
                  min="50"
                  max="100"
                  step="5"
                  value={preferences.budgetThresholdPercent}
                  onChange={(e) =>
                    setPreferences({
                      ...preferences,
                      budgetThresholdPercent: Number(e.target.value),
                    })
                  }
                  className="w-full accent-orange-400 cursor-pointer"
                />
                <p className="text-[11px] text-slate-400">
                  {isBangla
                    ? `বাজেট বরাদ্দের ${preferences.budgetThresholdPercent}% খরচ হয়ে গেলে সতর্কতা জারি হবে। ১০০% ছাড়িয়ে গেলে জরুরি নোটিশ আসবে।`
                    : `Warning triggered at ${preferences.budgetThresholdPercent}% budget consumption.`}
                </p>
              </div>

              {/* Minimum Cash Runway Months */}
              <div className="p-3.5 rounded-xl bg-[#091122] border border-[#15233E] space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-slate-200">
                    {isBangla ? 'ন্যূনতম নিরাপদ ক্যাশ রানওয়ে (মাস)' : 'Minimum Safe Cash Runway'}
                  </label>
                  <span className="text-xs font-bold text-rose-400 font-tabular">
                    {preferences.minRunwayMonths.toFixed(1)} {isBangla ? 'মাস' : 'months'}
                  </span>
                </div>
                <input
                  type="range"
                  min="0.5"
                  max="6.0"
                  step="0.5"
                  value={preferences.minRunwayMonths}
                  onChange={(e) =>
                    setPreferences({
                      ...preferences,
                      minRunwayMonths: Number(e.target.value),
                    })
                  }
                  className="w-full accent-rose-400 cursor-pointer"
                />
                <p className="text-[11px] text-slate-400">
                  {isBangla
                    ? `বর্তমান তরল নগদ দিয়ে পরিচালন ব্যয় নির্বাহের মেয়াদ ${preferences.minRunwayMonths} মাসের নিচে নামলে ঘাটতি সতর্কতা আসবে।`
                    : `Shortage alert raised when runway drops below ${preferences.minRunwayMonths} months.`}
                </p>
              </div>
            </div>

            {/* Category Activation Checkboxes */}
            <div className="p-3.5 rounded-xl bg-[#091122] border border-[#15233E] space-y-2.5">
              <span className="text-xs font-bold text-white block">
                {isBangla ? 'সক্রিয় সতর্কবার্তা ক্যাটাগরি' : 'Enabled Alert Categories'}
              </span>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                <label className="flex items-center gap-2 text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={preferences.enableOverdueInvoices}
                    onChange={(e) =>
                      setPreferences({
                        ...preferences,
                        enableOverdueInvoices: e.target.checked,
                      })
                    }
                    className="accent-teal-400 rounded"
                  />
                  <span>{isBangla ? 'মেয়াদোত্তীর্ণ চালান' : 'Overdue Invoices'}</span>
                </label>

                <label className="flex items-center gap-2 text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={preferences.enableUpcomingPayables}
                    onChange={(e) =>
                      setPreferences({
                        ...preferences,
                        enableUpcomingPayables: e.target.checked,
                      })
                    }
                    className="accent-teal-400 rounded"
                  />
                  <span>{isBangla ? 'মহাজন পাওনা বিল' : 'Supplier Bills'}</span>
                </label>

                <label className="flex items-center gap-2 text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={preferences.enableBudgetBreaches}
                    onChange={(e) =>
                      setPreferences({
                        ...preferences,
                        enableBudgetBreaches: e.target.checked,
                      })
                    }
                    className="accent-teal-400 rounded"
                  />
                  <span>{isBangla ? 'বাজেট সীমা অতিক্রম' : 'Budget Breaches'}</span>
                </label>

                <label className="flex items-center gap-2 text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={preferences.enableCashShortages}
                    onChange={(e) =>
                      setPreferences({
                        ...preferences,
                        enableCashShortages: e.target.checked,
                      })
                    }
                    className="accent-teal-400 rounded"
                  />
                  <span>{isBangla ? 'নগদ তহবিল ঘাটতি' : 'Cash Shortages'}</span>
                </label>

                <label className="flex items-center gap-2 text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={preferences.enableMissingRecords}
                    onChange={(e) =>
                      setPreferences({
                        ...preferences,
                        enableMissingRecords: e.target.checked,
                      })
                    }
                    className="accent-teal-400 rounded"
                  />
                  <span>{isBangla ? 'অসম্পূর্ণ ভাউচার ও খাতা' : 'Missing Records'}</span>
                </label>

                <label className="flex items-center gap-2 text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={preferences.enableLoanInstallments}
                    onChange={(e) =>
                      setPreferences({
                        ...preferences,
                        enableLoanInstallments: e.target.checked,
                      })
                    }
                    className="accent-teal-400 rounded"
                  />
                  <span>{isBangla ? 'আসন্ন ঋণের কিস্তি' : 'Loan Installments'}</span>
                </label>
              </div>
            </div>

            {/* Bottom Modal Actions */}
            <div className="flex items-center justify-between pt-3 border-t border-[#1E3A5F]">
              <button
                type="button"
                onClick={handleResetPreferences}
                className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-400 hover:text-white transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{isBangla ? 'ডিফল্টে ফিরুন' : 'Reset to Default'}</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsPreferencesOpen(false)}
                  className="px-3.5 py-2 text-xs font-semibold text-slate-400 hover:text-white transition-colors"
                >
                  {isBangla ? 'বাতিল' : 'Cancel'}
                </button>
                <button
                  type="button"
                  onClick={() => handleSavePreferences(preferences)}
                  className="px-4 py-2 text-xs font-semibold text-slate-950 bg-teal-400 hover:bg-teal-300 rounded-lg transition-colors shadow-sm"
                >
                  {isBangla ? 'সংরক্ষণ করুন' : 'Save Changes'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
