import { describe, it, expect } from 'vitest';
import {
  generateActualRecordNotifications,
  reconcileNotificationsWithState,
  DEFAULT_NOTIFICATION_PREFERENCES,
  NotificationEngineContext,
} from './notifications-engine';
import { PRESETS } from './presets';
import { calculateFinancialHealth } from './finance-engine';
import { BusinessProfile, CustomerDue, SupplierPayable, Transaction } from './types';

describe('Notifications Engine - In-App Notification Center', () => {
  const preset = PRESETS.bhai_bhai_store;
  const profile: BusinessProfile = preset.profile;
  const transactions: Transaction[] = preset.transactions;
  const customerDues: CustomerDue[] = preset.customerDues;
  const supplierPayables: SupplierPayable[] = preset.supplierPayables;
  const metrics = calculateFinancialHealth(profile, transactions, customerDues, supplierPayables);

  const budgetLimits: Record<string, number> = {
    'মালামাল ক্রয় (Inventory/Stock)': 200000,
    'দোকান ভাড়া ও বিদ্যুৎ (Shop Rent & Electricity)': 30000,
    'কর্মচারীর বেতন (Staff Salary)': 25000,
    'কুরিয়ার ও ডেলিভারি (Courier & Delivery)': 5000,
  };

  const baseContext: NotificationEngineContext = {
    profile,
    metrics,
    customerDues,
    supplierPayables,
    transactions,
    budgetLimits,
    todayDateStr: '2026-10-15',
  };

  it('generates notifications for overdue customer invoices from actual records', () => {
    const notifs = generateActualRecordNotifications(baseContext, 'bn');
    const overdueNotifs = notifs.filter((n) => n.category === 'overdue_invoice');

    expect(overdueNotifs.length).toBeGreaterThan(0);
    for (const n of overdueNotifs) {
      expect(n.unresolvedEventKey).toContain('overdue_invoice_');
      expect(n.amountBDT).toBeGreaterThan(0);
      expect(n.linkTab).toBe('receivables');
      expect(n.severity).toBeDefined();
    }
  });

  it('generates notifications for upcoming supplier payments within advance notice threshold', () => {
    const notifs = generateActualRecordNotifications(baseContext, 'en');
    const payableNotifs = notifs.filter((n) => n.category === 'upcoming_payable');

    expect(payableNotifs.length).toBeGreaterThan(0);
    for (const n of payableNotifs) {
      expect(n.unresolvedEventKey).toContain('upcoming_payable_');
      expect(n.linkTab).toBe('payables');
    }
  });

  it('generates notifications for budget threshold breaches and warnings', () => {
    // Add transaction to exceed budget
    const highSpendTxs: Transaction[] = [
      ...transactions,
      {
        id: 'tx-extra-spend',
        date: '2026-10-12',
        description: 'Extra bulk inventory order',
        category: 'মালামাল ক্রয় (Inventory/Stock)',
        type: 'outflow',
        amount: 250000,
        paymentMethod: 'bank',
        status: 'cleared',
      },
    ];

    const notifs = generateActualRecordNotifications(
      {
        ...baseContext,
        transactions: highSpendTxs,
      },
      'bn'
    );

    const budgetNotifs = notifs.filter((n) => n.category === 'budget_breach');
    expect(budgetNotifs.length).toBeGreaterThan(0);
    const breach = budgetNotifs.find((n) => n.severity === 'HIGH');
    expect(breach).toBeDefined();
    expect(breach?.linkTab).toBe('budgets');
  });

  it('generates notifications for projected cash shortages when runway is low', () => {
    const lowCashMetrics = {
      ...metrics,
      runwayMonths: 1.2,
      currentCash: 45000,
    };

    const notifs = generateActualRecordNotifications(
      {
        ...baseContext,
        metrics: lowCashMetrics,
      },
      'en'
    );

    const cashNotifs = notifs.filter((n) => n.category === 'cash_shortage');
    expect(cashNotifs.length).toBeGreaterThan(0);
    expect(cashNotifs[0].linkTab).toBe('cashflow');
  });

  it('detects missing financial records (e.g. missing customer phone, unvouchered expenses)', () => {
    const duesWithMissingPhone: CustomerDue[] = [
      ...customerDues,
      {
        id: 'due-no-phone',
        customerName: 'সেলিম মোল্লা',
        phone: '', // missing phone
        amountDue: 8500,
        paidAmount: 0,
        dateGiven: '2026-10-01',
        dueDate: '2026-10-20',
        daysOverdue: 0,
        status: 'unpaid',
        itemsDescription: 'সয়াবিন তেল ও মসলা',
        reminderSentCount: 0,
        riskRating: 'LOW',
      },
    ];

    const notifs = generateActualRecordNotifications(
      {
        ...baseContext,
        customerDues: duesWithMissingPhone,
      },
      'bn'
    );

    const missingRecordNotifs = notifs.filter((n) => n.category === 'missing_record');
    expect(missingRecordNotifs.length).toBeGreaterThan(0);
    const phoneNotif = missingRecordNotifs.find((n) => n.id.includes('due-no-phone'));
    expect(phoneNotif).toBeDefined();
  });

  it('generates notification for upcoming monthly loan installment', () => {
    const notifs = generateActualRecordNotifications(
      {
        ...baseContext,
        todayDateStr: '2026-10-06', // 4 days before the 10th
      },
      'en'
    );

    const loanNotifs = notifs.filter((n) => n.category === 'loan_installment');
    expect(loanNotifs.length).toBe(1);
    expect(loanNotifs[0].linkTab).toBe('loan');
    expect(loanNotifs[0].amountBDT).toBe(23420);
  });

  it('strictly avoids duplicate alerts for the same unresolved event', () => {
    const notifs = generateActualRecordNotifications(baseContext, 'en');
    const readIds = new Set<string>(['notif-due-due-01']);
    const dismissedIds = new Set<string>(['notif-cash-shortage-runway']);

    const reconciled = reconcileNotificationsWithState(notifs, readIds, dismissedIds);

    // Verify deduplication
    const eventKeys = reconciled.map((n) => n.unresolvedEventKey);
    const uniqueKeys = new Set(eventKeys);
    expect(uniqueKeys.size).toBe(eventKeys.length);

    // Verify preserved read/dismissed state
    const readItem = reconciled.find((n) => n.id === 'notif-due-due-01');
    if (readItem) {
      expect(readItem.read).toBe(true);
    }

    const dismissedItem = reconciled.find((n) => n.id === 'notif-cash-shortage-runway');
    if (dismissedItem) {
      expect(dismissedItem.dismissed).toBe(true);
    }
  });

  it('respects user preferences when categories are disabled', () => {
    const notifs = generateActualRecordNotifications(
      {
        ...baseContext,
        preferences: {
          ...DEFAULT_NOTIFICATION_PREFERENCES,
          enableOverdueInvoices: false,
          enableLoanInstallments: false,
        },
      },
      'bn'
    );

    const overdue = notifs.filter((n) => n.category === 'overdue_invoice');
    const loan = notifs.filter((n) => n.category === 'loan_installment');

    expect(overdue.length).toBe(0);
    expect(loan.length).toBe(0);
  });
});
