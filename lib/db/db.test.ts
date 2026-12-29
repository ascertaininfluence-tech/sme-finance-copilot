import { describe, it, expect, vi } from 'vitest';
import {
  UserSchema,
  BusinessSchema,
  MembershipSchema,
  AccountSchema,
  CategorySchema,
  CustomerSchema,
  SupplierSchema,
  InvoiceSchema,
  PaymentSchema,
  TransactionSchema,
  BudgetSchema,
  LoanSchema,
  ForecastSchema,
  NotificationSchema,
  AuditEventSchema,
} from './validation';
import { DatabaseRepository } from './repository';
import { checkDatabaseStatus } from './client';
import {
  authorizeBusinessAccess,
  getWorkspaceDataModeMeta,
  isSimulatedDemoWorkspace,
} from './auth-helper';

describe('SME Finance Copilot - Database Architecture & Validation', () => {
  // --------------------------------------------------------------------------
  // 1. ZOD SCHEMA VALIDATION FOR ALL 15 RELATIONAL ENTITIES
  // --------------------------------------------------------------------------
  describe('Schema Validation (15 Entities)', () => {
    it('validates 1. users schema correctly', () => {
      const validUser = {
        id: 'usr-101',
        email: 'owner@shobujmart.com',
        fullName: 'Tanvir Hossain',
        phoneNumber: '01711223344',
        role: 'owner' as const,
      };
      expect(() => UserSchema.parse(validUser)).not.toThrow();

      // Invalid email
      expect(() => UserSchema.parse({ ...validUser, email: 'not-an-email' })).toThrow();
    });

    it('validates 2. businesses schema correctly', () => {
      const validBiz = {
        id: 'shobuj_mart',
        name: 'Shobuj Mart (Fictional Demo)',
        nameBn: 'সবুজ মার্ট (কাল্পনিক ডেমো)',
        industry: 'Supermarket & Agro',
        industryBn: 'সুপারমার্কেট',
        location: 'Dhanmondi, Dhaka',
        currency: 'BDT',
        currencySymbol: '৳',
        monthlyRevenueAverage: 520000,
        monthlyBurnRate: 440000,
        targetReserveMonths: 2.5,
        dailySalesAverage: 17500,
        isDemo: true,
      };
      expect(() => BusinessSchema.parse(validBiz)).not.toThrow();

      // Negative burn rate rejected
      expect(() => BusinessSchema.parse({ ...validBiz, monthlyBurnRate: -500 })).toThrow();
    });

    it('validates 3. memberships schema (RBAC)', () => {
      const validMembership = {
        id: 'mem-101',
        userId: 'usr-101',
        businessId: 'shobuj_mart',
        role: 'accountant' as const,
        permissions: ['read', 'write_transactions'],
      };
      expect(() => MembershipSchema.parse(validMembership)).not.toThrow();
    });

    it('validates 4. accounts schema', () => {
      const validAccount = {
        id: 'acc-01',
        businessId: 'shobuj_mart',
        name: 'BRAC Bank Current A/C',
        accountType: 'bank' as const,
        accountNumber: '1501201234567',
        bankName: 'BRAC Bank PLC',
        currentBalance: 28000,
        isDefault: true,
      };
      expect(() => AccountSchema.parse(validAccount)).not.toThrow();
    });

    it('validates 5. categories schema', () => {
      const validCategory = {
        id: 'cat-01',
        businessId: null,
        name: 'Staff Salary',
        nameBn: 'কর্মচারীর বেতন (Staff Salary)',
        type: 'expense' as const,
        isOperating: true,
        isSystem: true,
      };
      expect(() => CategorySchema.parse(validCategory)).not.toThrow();
    });

    it('validates 6. customers schema', () => {
      const validCustomer = {
        id: 'cust-01',
        businessId: 'shobuj_mart',
        name: 'Dhanmondi Lakeview Cafe',
        phone: '01711889900',
        creditLimit: 100000,
        totalDues: 63000,
        riskRating: 'HIGH' as const,
      };
      expect(() => CustomerSchema.parse(validCustomer)).not.toThrow();
    });

    it('validates 7. suppliers schema', () => {
      const validSupplier = {
        id: 'sup-01',
        businessId: 'shobuj_mart',
        name: 'North Bengal Agro Farm',
        phone: '01712998877',
        category: 'COGS',
        paymentTerms: 'Net 10 Days',
        totalPayable: 72000,
      };
      expect(() => SupplierSchema.parse(validSupplier)).not.toThrow();
    });

    it('validates 8. invoices schema with strict date validation', () => {
      const validInvoice = {
        id: 'inv-01',
        businessId: 'shobuj_mart',
        customerName: 'Green Delta Corporate',
        phone: '01819334455',
        amountDue: 52000,
        paidAmount: 10000,
        dateGiven: '2026-09-05',
        dueDate: '2026-09-22',
        status: 'partial' as const,
        itemsDescription: 'Eggs and milk',
        reminderSentCount: 2,
        riskRating: 'HIGH' as const,
      };
      expect(() => InvoiceSchema.parse(validInvoice)).not.toThrow();

      // Negative amount due rejected
      expect(() => InvoiceSchema.parse({ ...validInvoice, amountDue: -100 })).toThrow();
    });

    it('validates 9. payments schema', () => {
      const validPayment = {
        id: 'pay-01',
        businessId: 'shobuj_mart',
        paymentType: 'collection' as const,
        amount: 15000,
        paymentMethod: 'bank',
        paymentDate: '2026-09-15',
        referenceNumber: 'REF-7711',
      };
      expect(() => PaymentSchema.parse(validPayment)).not.toThrow();
    });

    it('validates 10. transactions schema', () => {
      const validTx = {
        id: 'tx-test-01',
        businessId: 'shobuj_mart',
        date: '2026-10-15',
        description: 'Supermarket daily sales',
        category: 'বিক্রি (Sales / Revenue)',
        type: 'inflow' as const,
        amount: 48000,
        paymentMethod: 'cash',
        status: 'cleared' as const,
      };
      expect(() => TransactionSchema.parse(validTx)).not.toThrow();
    });

    it('validates 11. budgets schema', () => {
      const validBudget = {
        id: 'bgt-01',
        businessId: 'shobuj_mart',
        month: '2026-10',
        category: 'Shop Rent & Electricity',
        limitAmount: 42000,
        spentAmount: 44000,
      };
      expect(() => BudgetSchema.parse(validBudget)).not.toThrow();
    });

    it('validates 12. loans schema', () => {
      const validLoan = {
        id: 'loan-01',
        businessId: 'shobuj_mart',
        loanName: 'BRAC Bank SME Tarunno',
        loanNameBn: 'ব্র্যাক ব্যাংক তারুণ্য ঋণ',
        bankName: 'BRAC Bank PLC',
        bankNameBn: 'ব্র্যাক ব্যাংক',
        principalAmount: 500000,
        monthlyInstallment: 23500,
        interestRate: 11.5,
        tenureMonths: 24,
        remainingMonths: 18,
        totalOutstanding: 385000,
        nextDueDate: '2026-11-10',
        status: 'active' as const,
      };
      expect(() => LoanSchema.parse(validLoan)).not.toThrow();
    });

    it('validates 13. forecasts schema', () => {
      const validForecast = {
        id: 'fc-01',
        businessId: 'shobuj_mart',
        horizon: '30d' as const,
        scenario: 'downside' as const,
        startDate: '2026-10-17',
        openingCash: 87200,
        closingCash: -149735,
        minimumProjectedBalance: -149735,
        hasCashShortfall: true,
        shortfallDates: ['2026-10-22'],
        assumptions: { receivableCollectionRatePercent: 0 },
      };
      expect(() => ForecastSchema.parse(validForecast)).not.toThrow();
    });

    it('validates 14. notifications schema', () => {
      const validNotif = {
        id: 'notif-01',
        businessId: 'shobuj_mart',
        category: 'overdue_invoice' as const,
        severity: 'critical' as const,
        title: 'Overdue invoice alert',
        titleBn: 'বকেয়া বিল তাগাদা',
        message: 'Lakeview cafe owes 63,000 BDT',
        messageBn: 'লেকভিউ ক্যাফে ৬৩,০০০ টাকা বকেয়া',
        isRead: false,
      };
      expect(() => NotificationSchema.parse(validNotif)).not.toThrow();
    });

    it('validates 15. audit_events schema for financial integrity', () => {
      const validAudit = {
        id: 'audit-01',
        businessId: 'shobuj_mart',
        action: 'transaction.created',
        entityType: 'transaction',
        entityId: 'tx-sm-01',
        newValues: { amount: 48500 },
        createdAt: new Date().toISOString(),
      };
      expect(() => AuditEventSchema.parse(validAudit)).not.toThrow();
    });
  });

  // --------------------------------------------------------------------------
  // 2. REPOSITORY & PERSISTENCE
  // --------------------------------------------------------------------------
  describe('DatabaseRepository Operations', () => {
    it('retrieves business profile and transactions with Zod validation', async () => {
      const biz = await DatabaseRepository.getBusiness('shobuj_mart');
      expect(biz).toBeDefined();
      expect(biz?.id).toBe('shobuj_mart');
      expect(biz?.name).toContain('Shobuj Mart');

      const txs = await DatabaseRepository.getTransactions('shobuj_mart');
      expect(txs.length).toBeGreaterThanOrEqual(20);
      expect(txs[0].amount).toBeGreaterThan(0);
    });

    it('adds transactions and automatically captures audit events', async () => {
      const initialAuditCount = (await DatabaseRepository.getAuditEvents('shobuj_mart', 100)).length;

      const newTx = await DatabaseRepository.addTransaction({
        id: `tx-audit-test-${Date.now()}`,
        businessId: 'shobuj_mart',
        date: '2026-10-17',
        description: 'Audit trail test transaction',
        category: 'বিক্রি (Sales / Revenue)',
        type: 'inflow',
        amount: 15500,
        paymentMethod: 'cash',
        status: 'cleared',
      });

      expect(newTx.id).toBeDefined();

      const auditEvents = await DatabaseRepository.getAuditEvents('shobuj_mart', 10);
      expect(auditEvents.length).toBeGreaterThan(initialAuditCount);
      expect(auditEvents[0].action).toBe('transaction.created');
      expect(auditEvents[0].entityId).toBe(newTx.id);
    });

    it('persists customer invoices and validates constraints', async () => {
      const newInvoice = await DatabaseRepository.addInvoice({
        id: `inv-test-${Date.now()}`,
        businessId: 'shobuj_mart',
        customerName: 'Test Corporation Ltd',
        phone: '01999887766',
        amountDue: 25000,
        paidAmount: 5000,
        dateGiven: '2026-10-10',
        dueDate: '2026-10-25',
        status: 'partial',
        itemsDescription: 'Corporate pantry supplies',
      });

      expect(newInvoice.customerName).toBe('Test Corporation Ltd');

      const allInvoices = await DatabaseRepository.getInvoices('shobuj_mart');
      const found = allInvoices.find((i) => i.id === newInvoice.id);
      expect(found).toBeDefined();
      expect(found?.amountDue).toBe(25000);
    });

    it('checks database status and provides transparent disclosure when DATABASE_URL is not set', async () => {
      vi.stubEnv('DATABASE_URL', '');
      
      const status = await checkDatabaseStatus();
      
      expect(status).toBeDefined();
      expect(status.mode).toBe('demo_fallback');
      expect(status.isConfigured).toBe(false);
      expect(status.message.toLowerCase()).toContain('demo');
      
      vi.unstubAllEnvs();
    });

    it('falls back safely when DATABASE_URL is malformed without exposing the raw value', async () => {
      vi.stubEnv('DATABASE_URL', 'invalid-secret-value');

      const status = await checkDatabaseStatus();
      const events = await DatabaseRepository.getAuditEvents('shobuj_mart', 5);

      expect(status.mode).toBe('demo_fallback');
      expect(status.isConfigured).toBe(false);
      expect(status.isConnected).toBe(false);
      expect(status.message.toLowerCase()).toContain('invalid');
      expect(status.message).not.toContain('invalid-secret-value');
      expect(events.length).toBeGreaterThan(0);

      vi.unstubAllEnvs();
    });

    it('marks shobuj_mart as Simulated Demo Data and scopes demo authorization strictly', async () => {
      expect(isSimulatedDemoWorkspace('shobuj_mart')).toBe(true);
      expect(isSimulatedDemoWorkspace('custom_biz_123')).toBe(false);

      const demoMeta = getWorkspaceDataModeMeta('shobuj_mart');
      expect(demoMeta.isSimulatedDemo).toBe(true);
      expect(demoMeta.isPrimaryDemo).toBe(true);
      expect(demoMeta.badgeLabelEn).toBe('Simulated Demo Data');

      const customMeta = getWorkspaceDataModeMeta('custom_biz_123');
      expect(customMeta.isSimulatedDemo).toBe(false);
      expect(customMeta.accessScope).toBe('auth_required');

      const dummyReq = {} as any;
      expect(await authorizeBusinessAccess(dummyReq, 'shobuj_mart')).toBe(true);
      expect(await authorizeBusinessAccess(dummyReq, 'custom_biz_123')).toBe(false);
      expect(await authorizeBusinessAccess(dummyReq, '')).toBe(false);
    });
  });
});
