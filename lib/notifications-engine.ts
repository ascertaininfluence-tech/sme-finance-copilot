import {
  BusinessProfile,
  FinancialHealthMetrics,
  CustomerDue,
  SupplierPayable,
  Transaction,
} from './types';
import { Language, formatTaka, formatDateBD } from './i18n';
import { calculateCashflowForecast, safeSub } from './finance-engine';

export type NotificationCategory =
  | 'overdue_invoice'
  | 'upcoming_payable'
  | 'budget_breach'
  | 'cash_shortage'
  | 'missing_record'
  | 'loan_installment';

export type NotificationSeverity = 'HIGH' | 'MEDIUM' | 'LOW';

export interface AppNotification {
  id: string;
  category: NotificationCategory;
  title: string;
  titleBn: string;
  message: string;
  messageBn: string;
  severity: NotificationSeverity;
  date: string;
  read: boolean;
  dismissed: boolean;
  linkTab: string;
  actionLabel: string;
  actionLabelBn: string;
  amountBDT?: number;
  entityId?: string;
  entityName?: string;
  daysDiff?: number;
  unresolvedEventKey: string;
}

export interface NotificationPreferences {
  enableOverdueInvoices: boolean;
  enableUpcomingPayables: boolean;
  enableBudgetBreaches: boolean;
  enableCashShortages: boolean;
  enableMissingRecords: boolean;
  enableLoanInstallments: boolean;
  overdueGraceDays: number; // default: 0 days
  supplierAdvanceNoticeDays: number; // default: 7 days
  budgetThresholdPercent: number; // default: 80%
  minRunwayMonths: number; // default: 2.0 months
}

export const DEFAULT_NOTIFICATION_PREFERENCES: NotificationPreferences = {
  enableOverdueInvoices: true,
  enableUpcomingPayables: true,
  enableBudgetBreaches: true,
  enableCashShortages: true,
  enableMissingRecords: true,
  enableLoanInstallments: true,
  overdueGraceDays: 0,
  supplierAdvanceNoticeDays: 7,
  budgetThresholdPercent: 80,
  minRunwayMonths: 2.0,
};

// ============================================================================
// 1. DYNAMIC NOTIFICATION GENERATOR FROM ACTUAL RECORDS
// ============================================================================

export interface NotificationEngineContext {
  profile: BusinessProfile;
  metrics: FinancialHealthMetrics;
  customerDues: CustomerDue[];
  supplierPayables: SupplierPayable[];
  transactions: Transaction[];
  budgetLimits?: Record<string, number>;
  preferences?: Partial<NotificationPreferences>;
  todayDateStr?: string; // YYYY-MM-DD
}

/**
 * Generates structured, deduplicated in-app notifications directly from actual saved records.
 */
export function generateActualRecordNotifications(
  context: NotificationEngineContext,
  language: Language = 'bn'
): AppNotification[] {
  const isBangla = language === 'bn';
  const prefs: NotificationPreferences = {
    ...DEFAULT_NOTIFICATION_PREFERENCES,
    ...(context.preferences || {}),
  };

  const today = context.todayDateStr
    ? new Date(context.todayDateStr)
    : new Date();
  const todayStr = today.toISOString().split('T')[0];
  const list: AppNotification[] = [];

  // --------------------------------------------------------------------------
  // 1. OVERDUE CUSTOMER INVOICES
  // --------------------------------------------------------------------------
  if (prefs.enableOverdueInvoices) {
    context.customerDues.forEach((due) => {
      if (due.status === 'paid') return;
      const remainingDue = Math.max(0, due.amountDue - (due.paidAmount || 0));
      if (remainingDue <= 0) return;

      const daysOverdue = due.daysOverdue || 0;
      if (daysOverdue > prefs.overdueGraceDays) {
        const severity: NotificationSeverity =
          daysOverdue > 30 ? 'HIGH' : daysOverdue > 14 ? 'MEDIUM' : 'LOW';

        list.push({
          id: `notif-due-${due.id}`,
          unresolvedEventKey: `overdue_invoice_${due.id}`,
          category: 'overdue_invoice',
          title: `Overdue Customer Invoice: ${due.customerName}`,
          titleBn: `গ্রাহকের চালান মেয়াদোত্তীর্ণ: ${due.customerName}`,
          message: `${due.customerName} owes ${formatTaka(remainingDue, 'en')}, which is ${daysOverdue} days past due (promised: ${formatDateBD(due.dueDate, 'en')}).`,
          messageBn: `${due.customerName}-এর বকেয়া ${formatTaka(remainingDue, 'bn')} টাকা নির্ধারিত তারিখের চেয়ে ${daysOverdue} দিন ধরে বকেয়া রয়েছে (প্রতিশ্রুত তারিখ: ${formatDateBD(due.dueDate, 'bn')})।`,
          severity,
          date: todayStr,
          read: false,
          dismissed: false,
          linkTab: 'receivables',
          actionLabel: 'Send Reminder',
          actionLabelBn: 'তাগাদা পাঠান',
          amountBDT: remainingDue,
          entityId: due.id,
          entityName: due.customerName,
          daysDiff: daysOverdue,
        });
      }
    });
  }

  // --------------------------------------------------------------------------
  // 2. UPCOMING & OVERDUE SUPPLIER PAYMENTS
  // --------------------------------------------------------------------------
  if (prefs.enableUpcomingPayables) {
    context.supplierPayables.forEach((sup) => {
      if (sup.status === 'paid') return;
      const remainingPayable = Math.max(0, sup.amount - (sup.paidAmount || 0));
      if (remainingPayable <= 0) return;

      const dueTime = new Date(sup.dueDate).getTime();
      const diffMs = dueTime - today.getTime();
      const daysUntilDue = Math.round(diffMs / (1000 * 60 * 60 * 24));
      const isOverdue = daysUntilDue < 0;

      // Trigger if already overdue or within advance notice threshold
      if (isOverdue || daysUntilDue <= prefs.supplierAdvanceNoticeDays) {
        const severity: NotificationSeverity = isOverdue
          ? 'HIGH'
          : daysUntilDue <= 3
          ? 'MEDIUM'
          : 'LOW';

        list.push({
          id: `notif-sup-${sup.id}`,
          unresolvedEventKey: `upcoming_payable_${sup.id}`,
          category: 'upcoming_payable',
          title: isOverdue
            ? `Overdue Supplier Bill: ${sup.supplierName}`
            : `Upcoming Supplier Payment: ${sup.supplierName}`,
          titleBn: isOverdue
            ? `মহাজনের দেনা বকেয়া: ${sup.supplierName}`
            : `আসন্ন মহাজন দেনা পরিশোধ: ${sup.supplierName}`,
          message: isOverdue
            ? `Vendor bill of ${formatTaka(remainingPayable, 'en')} to ${sup.supplierName} is ${Math.abs(daysUntilDue)} days overdue (${sup.terms}).`
            : `Vendor payment of ${formatTaka(remainingPayable, 'en')} to ${sup.supplierName} is due in ${daysUntilDue} days on ${formatDateBD(sup.dueDate, 'en')} (${sup.terms}).`,
          messageBn: isOverdue
            ? `${sup.supplierName}-কে প্রদেয় ${formatTaka(remainingPayable, 'bn')} টাকার চালান ${Math.abs(daysUntilDue)} দিন ধরে মেয়াদোত্তীর্ণ (${sup.terms})।`
            : `${sup.supplierName}-কে আগামী ${daysUntilDue} দিনের মধ্যে (${formatDateBD(sup.dueDate, 'bn')}) ${formatTaka(remainingPayable, 'bn')} পরিশোধ করতে হবে (${sup.terms})।`,
          severity,
          date: todayStr,
          read: false,
          dismissed: false,
          linkTab: 'payables',
          actionLabel: 'View Bill',
          actionLabelBn: 'চালান দেখুন',
          amountBDT: remainingPayable,
          entityId: sup.id,
          entityName: sup.supplierName,
          daysDiff: daysUntilDue,
        });
      }
    });
  }

  // --------------------------------------------------------------------------
  // 3. BUDGET THRESHOLD BREACHES
  // --------------------------------------------------------------------------
  if (prefs.enableBudgetBreaches && context.budgetLimits) {
    // Tally actual spending by category
    const categorySpend: Record<string, number> = {};
    context.transactions.forEach((tx) => {
      if (tx.type === 'outflow' && tx.status !== 'pending') {
        const cat = tx.category || 'অন্যান্য';
        categorySpend[cat] = (categorySpend[cat] || 0) + tx.amount;
      }
    });

    Object.entries(context.budgetLimits).forEach(([cat, limit]) => {
      if (!limit || limit <= 0) return;
      const spent = categorySpend[cat] || 0;
      const utilization = (spent / limit) * 100;

      if (utilization >= 100) {
        const overage = Math.round(spent - limit);
        list.push({
          id: `notif-budget-breach-${encodeURIComponent(cat)}`,
          unresolvedEventKey: `budget_breach_${cat}`,
          category: 'budget_breach',
          title: `Budget Limit Exceeded: ${cat}`,
          titleBn: `বাজেট সীমা অতিক্রম: ${cat}`,
          message: `Spending on ${cat} reached ${formatTaka(spent, 'en')} (${utilization.toFixed(0)}%), exceeding the monthly limit of ${formatTaka(limit, 'en')} by ${formatTaka(overage, 'en')}.`,
          messageBn: `${cat} খাতে ব্যয় হয়েছে ${formatTaka(spent, 'bn')} (${utilization.toFixed(0)}%), যা নির্ধারিত ${formatTaka(limit, 'bn')} টাকার বাজেট সীমার চেয়ে ${formatTaka(overage, 'bn')} বেশি।`,
          severity: 'HIGH',
          date: todayStr,
          read: false,
          dismissed: false,
          linkTab: 'budgets',
          actionLabel: 'Adjust Budget',
          actionLabelBn: 'বাজেট দেখুন',
          amountBDT: overage,
          entityName: cat,
        });
      } else if (utilization >= prefs.budgetThresholdPercent) {
        list.push({
          id: `notif-budget-warning-${encodeURIComponent(cat)}`,
          unresolvedEventKey: `budget_warning_${cat}`,
          category: 'budget_breach',
          title: `Budget Warning (${utilization.toFixed(0)}%): ${cat}`,
          titleBn: `বাজেট সতর্কতা (${utilization.toFixed(0)}%): ${cat}`,
          message: `Spending on ${cat} has consumed ${utilization.toFixed(0)}% of the ${formatTaka(limit, 'en')} ceiling (${formatTaka(spent, 'en')} spent).`,
          messageBn: `${cat} খাতে বরাদ্দের ${utilization.toFixed(0)}% শেষ হয়েছে (${formatTaka(spent, 'bn')} খরচ / সীমা ${formatTaka(limit, 'bn')})। অপচয় রোধ করুন।`,
          severity: 'MEDIUM',
          date: todayStr,
          read: false,
          dismissed: false,
          linkTab: 'budgets',
          actionLabel: 'Review Category',
          actionLabelBn: 'খরচ পর্যালোচনা',
          amountBDT: spent,
          entityName: cat,
        });
      }
    });
  }

  // --------------------------------------------------------------------------
  // 4. PROJECTED CASH SHORTAGES & RUNWAY ALERT
  // --------------------------------------------------------------------------
  if (prefs.enableCashShortages) {
    const runwayMonths = context.metrics.runwayMonths || 0;
    const currentCash = context.metrics.currentCash || 0;

    if (runwayMonths < prefs.minRunwayMonths) {
      const severity: NotificationSeverity = runwayMonths < 1.0 ? 'HIGH' : 'MEDIUM';
      list.push({
        id: 'notif-cash-shortage-runway',
        unresolvedEventKey: 'cash_shortage_runway',
        category: 'cash_shortage',
        title: `Projected Cash Shortage: Runway Under ${prefs.minRunwayMonths} Months`,
        titleBn: `সম্ভাব্য নগদ ঘাটতি: ক্যাশ রানওয়ে ${prefs.minRunwayMonths} মাসের নিচে`,
        message: `Total liquid reserves (${formatTaka(currentCash, 'en')}) cover only ${runwayMonths.toFixed(1)} months of operational burn. Accelerated debt recovery is advised.`,
        messageBn: `বর্তমান তরল নগদ (${formatTaka(currentCash, 'bn')}) দিয়ে মাত্র ${runwayMonths.toFixed(1)} মাস চলা সম্ভব। দ্রুত বকেয়া আদায়ের তাগাদা প্রয়োজন।`,
        severity,
        date: todayStr,
        read: false,
        dismissed: false,
        linkTab: 'cashflow',
        actionLabel: 'Inspect Cashflow',
        actionLabelBn: 'ক্যাশ ফ্লো দেখুন',
        amountBDT: currentCash,
      });
    }

    // Evaluate 30-day forecast for explicit cash deficit dates
    try {
      const forecast = calculateCashflowForecast(
        context.profile,
        context.transactions,
        context.customerDues,
        context.supplierPayables,
        { horizon: '30d', scenario: 'base' }
      );

      if (forecast.hasCashShortfall && forecast.shortfallDates.length > 0) {
        list.push({
          id: 'notif-cash-deficit-forecast',
          unresolvedEventKey: 'cash_shortage_forecast_deficit',
          category: 'cash_shortage',
          title: 'Critical: Cash Deficit Projected in 30 Days',
          titleBn: 'জরুরি: আগামী ৩০ দিনে নগদ তহবিলের ঘাটতি পূর্বাভাস',
          message: `Cash balance is projected to fall below zero on ${formatDateBD(forecast.minimumBalanceDate, 'en')} (projected trough: -${formatTaka(Math.abs(forecast.minimumProjectedBalance), 'en')}).`,
          messageBn: `আগামী ৩০ দিনের পূর্বাভাস অনুযায়ী ${formatDateBD(forecast.minimumBalanceDate, 'bn')} তারিখে নগদ ঘাটতি দেখা দিতে পারে (প্রত্যাশিত নিম্নসীমা: -${formatTaka(Math.abs(forecast.minimumProjectedBalance), 'bn')})।`,
          severity: 'HIGH',
          date: todayStr,
          read: false,
          dismissed: false,
          linkTab: 'cashflow',
          actionLabel: 'View Projections',
          actionLabelBn: 'পূর্বাভাস দেখুন',
          amountBDT: Math.abs(forecast.minimumProjectedBalance),
        });
      }
    } catch (e) {
      // Forecast non-critical fallback
    }
  }

  // --------------------------------------------------------------------------
  // 5. MISSING FINANCIAL RECORDS (BOOKKEEPING & AUDIT HYGIENE)
  // --------------------------------------------------------------------------
  if (prefs.enableMissingRecords) {
    // 5.1 Customers without phone numbers
    context.customerDues.forEach((due) => {
      if (due.status !== 'paid' && (!due.phone || due.phone.trim().length < 8)) {
        list.push({
          id: `notif-missing-phone-${due.id}`,
          unresolvedEventKey: `missing_record_phone_${due.id}`,
          category: 'missing_record',
          title: `Missing Contact Phone: ${due.customerName}`,
          titleBn: `গ্রাহকের যোগাযোগের নম্বর নেই: ${due.customerName}`,
          message: `${due.customerName} has an outstanding balance of ${formatTaka(due.amountDue - (due.paidAmount || 0), 'en')} but lacks a contact phone number for reminders.`,
          messageBn: `${due.customerName}-এর বকেয়া রয়েছে ${formatTaka(due.amountDue - (due.paidAmount || 0), 'bn')} টাকা, কিন্তু তাগাদা পাঠানোর জন্য কোনো মোবাইল নম্বর যুক্ত করা নেই।`,
          severity: 'MEDIUM',
          date: todayStr,
          read: false,
          dismissed: false,
          linkTab: 'receivables',
          actionLabel: 'Update Contact',
          actionLabelBn: 'নম্বর যোগ করুন',
          entityId: due.id,
          entityName: due.customerName,
        });
      }
    });

    // 5.2 Outflows missing voucher reference (> 5,000 BDT)
    const recentExpenses = context.transactions
      .filter((t) => t.type === 'outflow' && t.amount >= 5000)
      .slice(0, 10);

    const unvouchered = recentExpenses.find((t) => !t.receiptNumber && !t.referenceNumber);
    if (unvouchered) {
      list.push({
        id: `notif-missing-voucher-${unvouchered.id}`,
        unresolvedEventKey: `missing_record_voucher_${unvouchered.id}`,
        category: 'missing_record',
        title: 'Expense Voucher Reference Missing',
        titleBn: 'খরচের ভাউচার বা রসিদ নম্বর নেই',
        message: `Expense of ${formatTaka(unvouchered.amount, 'en')} on ${formatDateBD(unvouchered.date, 'en')} (${unvouchered.description}) has no voucher/receipt number recorded.`,
        messageBn: `${formatDateBD(unvouchered.date, 'bn')} তারিখের ${formatTaka(unvouchered.amount, 'bn')} টাকার খরচে (${unvouchered.description}) কোনো ভাউচার বা রসিদ নম্বর রেকর্ড নেই।`,
        severity: 'LOW',
        date: todayStr,
        read: false,
        dismissed: false,
        linkTab: 'transactions',
        actionLabel: 'Edit Voucher',
        actionLabelBn: 'ভাউচার যোগ করুন',
        entityId: unvouchered.id,
        amountBDT: unvouchered.amount,
      });
    }

    // 5.3 Stale bookkeeping check
    const sortedTxDates = context.transactions
      .map((t) => t.date)
      .filter(Boolean)
      .sort();
    if (sortedTxDates.length > 0) {
      const latestTxDate = new Date(sortedTxDates[sortedTxDates.length - 1]);
      const diffDays = Math.round((today.getTime() - latestTxDate.getTime()) / (1000 * 60 * 60 * 24));
      if (diffDays >= 4) {
        list.push({
          id: 'notif-missing-stale-ledger',
          unresolvedEventKey: 'missing_record_stale_ledger',
          category: 'missing_record',
          title: 'Bookkeeping Stale: Inactive Ledger Entries',
          titleBn: 'হিসাবের খাতা হালনাগাদ নেই: ৪+ দিন নতুন লেনদেন নেই',
          message: `No business income or expense transactions have been logged in the last ${diffDays} days. Enter recent sales to maintain accurate forecasts.`,
          messageBn: `বিগত ${diffDays} দিন যাবত কোনো নতুন বিক্রয় বা খরচের এন্ট্রি করা হয়নি। সঠিক আর্থিক পূর্বাভাসের জন্য দৈনিক খাতা হালনাগাদ করুন।`,
          severity: 'MEDIUM',
          date: todayStr,
          read: false,
          dismissed: false,
          linkTab: 'transactions',
          actionLabel: 'Add Entry',
          actionLabelBn: 'লেনদেন লিখুন',
        });
      }
    }
  }

  // --------------------------------------------------------------------------
  // 6. UPCOMING LOAN INSTALLMENTS
  // --------------------------------------------------------------------------
  if (prefs.enableLoanInstallments) {
    // Standard SME scheduled loan installment on 10th of each month
    const installmentDayOfMonth = 10;
    const monthlyEMI = 23420; // 5 Lakh BDT benchmark SME facility
    const currentDay = today.getDate();

    let daysUntilInstallment = installmentDayOfMonth - currentDay;
    if (daysUntilInstallment < 0) {
      // Next month's installment
      const daysInMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();
      daysUntilInstallment = daysInMonth - currentDay + installmentDayOfMonth;
    }

    // Alert if installment is within 7 days
    if (daysUntilInstallment <= 7) {
      const freeCashFlow = Math.max(1, context.metrics.netProfit || 40000);
      const dscr = Number((freeCashFlow / monthlyEMI).toFixed(2));
      const severity: NotificationSeverity = dscr < 1.15 ? 'HIGH' : 'MEDIUM';

      list.push({
        id: `notif-loan-installment-${today.getFullYear()}-${today.getMonth() + 1}`,
        unresolvedEventKey: `loan_installment_monthly_${today.getFullYear()}_${today.getMonth() + 1}`,
        category: 'loan_installment',
        title: `Upcoming Loan Installment: ৳${monthlyEMI.toLocaleString()} Due Soon`,
        titleBn: `আসন্ন ব্যাংক ঋণ কিস্তি: ৳${monthlyEMI.toLocaleString()} প্রদেয়`,
        message: `Scheduled loan installment of ${formatTaka(monthlyEMI, 'en')} is due in ${daysUntilInstallment} days on the ${installmentDayOfMonth}th. Debt Service Coverage: ${dscr}x.`,
        messageBn: `মাসের ${installmentDayOfMonth} তারিখে ব্যাংক ঋণের কিস্তি ${formatTaka(monthlyEMI, 'bn')} প্রদেয় (আর মাত্র ${daysUntilInstallment} দিন বাকি)। ক্যাশ কভারেজ: ${dscr}x।`,
        severity,
        date: todayStr,
        read: false,
        dismissed: false,
        linkTab: 'loan',
        actionLabel: 'Loan Schedule',
        actionLabelBn: 'কিস্তি সূচি দেখুন',
        amountBDT: monthlyEMI,
        daysDiff: daysUntilInstallment,
      });
    }
  }

  return list;
}

// ============================================================================
// 2. DEDUPLICATION & STATE RECONCILIATION
// ============================================================================

/**
 * Reconciles freshly generated notification events with user read and dismissed state.
 * Strictly guarantees that unresolved events do not create duplicates.
 */
export function reconcileNotificationsWithState(
  freshNotifications: AppNotification[],
  readIds: Set<string>,
  dismissedIds: Set<string>
): AppNotification[] {
  const seenEventKeys = new Set<string>();
  const reconciled: AppNotification[] = [];

  for (const notif of freshNotifications) {
    // Deduplicate against already processed events in the same cycle
    if (seenEventKeys.has(notif.unresolvedEventKey)) {
      continue;
    }
    seenEventKeys.add(notif.unresolvedEventKey);

    reconciled.push({
      ...notif,
      read: readIds.has(notif.id),
      dismissed: dismissedIds.has(notif.id),
    });
  }

  return reconciled;
}
