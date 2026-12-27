import { executeQuery, getPostgresPool } from './client';
import {
  BusinessSchema,
  BusinessRecord,
  TransactionSchema,
  TransactionRecord,
  InvoiceSchema,
  InvoiceRecord,
  SupplierSchema,
  CustomerSchema,
  CustomerRecord,
  BudgetSchema,
  BudgetRecord,
  LoanSchema,
  LoanRecord,
  NotificationSchema,
  NotificationRecord,
  AuditEventSchema,
  AuditEventRecord,
} from './validation';
import { PRESETS } from '../presets';

/**
 * In-memory server-side persistent store for fallback mode.
 * Preserves changes across requests even when DATABASE_URL is not configured.
 */
interface ServerDataStore {
  businesses: Map<string, BusinessRecord>;
  transactions: Map<string, TransactionRecord[]>;
  invoices: Map<string, InvoiceRecord[]>;
  customers: Map<string, CustomerRecord[]>;
  budgets: Map<string, BudgetRecord[]>;
  loans: Map<string, LoanRecord[]>;
  notifications: Map<string, NotificationRecord[]>;
  auditEvents: AuditEventRecord[];
}

// Global server memory store
const serverStore: ServerDataStore = {
  businesses: new Map(),
  transactions: new Map(),
  invoices: new Map(),
  customers: new Map(),
  budgets: new Map(),
  loans: new Map(),
  notifications: new Map(),
  auditEvents: [],
};

// Seed serverStore from PRESETS on startup
function ensureStoreInitialized(businessId: string = 'shobuj_mart') {
  if (!serverStore.businesses.has(businessId)) {
    const preset = PRESETS[businessId] || PRESETS.shobuj_mart;
    const validatedBiz = BusinessSchema.parse({
      ...preset.profile,
      isDemo: true,
    });
    serverStore.businesses.set(businessId, validatedBiz);

    const txs: TransactionRecord[] = preset.transactions.map((t) =>
      TransactionSchema.parse({
        ...t,
        businessId,
      })
    );
    serverStore.transactions.set(businessId, txs);

    const invs: InvoiceRecord[] = preset.customerDues.map((d) =>
      InvoiceSchema.parse({
        ...d,
        businessId,
      })
    );
    serverStore.invoices.set(businessId, invs);

    if (preset.budgetLimits) {
      const bRecs: BudgetRecord[] = Object.entries(preset.budgetLimits).map(([cat, limit], i) =>
        BudgetSchema.parse({
          id: `bgt-${businessId}-${i}`,
          businessId,
          month: '2026-10',
          category: cat,
          limitAmount: limit,
          spentAmount: 0,
        })
      );
      serverStore.budgets.set(businessId, bRecs);
    }

    if (preset.sampleLoan) {
      const loanRec = LoanSchema.parse({
        id: `loan-${businessId}-01`,
        businessId,
        ...preset.sampleLoan,
      });
      serverStore.loans.set(businessId, [loanRec]);
    }

    // Initial audit event
    serverStore.auditEvents.push(
      AuditEventSchema.parse({
        id: `audit-init-${businessId}`,
        businessId,
        action: 'system.initialized',
        entityType: 'business',
        entityId: businessId,
        newValues: { name: preset.profile.name },
        createdAt: new Date().toISOString(),
      })
    );
  }
}

// ============================================================================
// DATABASE REPOSITORY
// ============================================================================

export const DatabaseRepository = {
  /**
   * 1. Businesses
   */
  async getBusiness(businessId: string): Promise<BusinessRecord | null> {
    const pool = getPostgresPool();
    if (pool) {
      try {
        const res = await executeQuery(
          'SELECT * FROM businesses WHERE id = $1',
          [businessId]
        );
        if (res && res.rows.length > 0) {
          const row = res.rows[0];
          return BusinessSchema.parse({
            id: row.id,
            name: row.name,
            nameBn: row.name_bn,
            industry: row.industry,
            industryBn: row.industry_bn,
            location: row.location,
            currency: row.currency,
            currencySymbol: row.currency_symbol,
            monthlyRevenueAverage: Number(row.monthly_revenue_average),
            monthlyBurnRate: Number(row.monthly_burn_rate),
            targetReserveMonths: Number(row.target_reserve_months),
            dailySalesAverage: Number(row.daily_sales_average),
            isDemo: Boolean(row.is_demo),
            createdAt: row.created_at,
            updatedAt: row.updated_at,
          });
        }
      } catch (e) {
        console.warn('Postgres query getBusiness failed, falling back to memory store:', e);
      }
    }

    ensureStoreInitialized(businessId);
    return serverStore.businesses.get(businessId) || null;
  },

  async upsertBusiness(business: BusinessRecord): Promise<BusinessRecord> {
    const validated = BusinessSchema.parse(business);
    const pool = getPostgresPool();

    if (pool) {
      try {
        await executeQuery(
          `INSERT INTO businesses (
            id, name, name_bn, industry, industry_bn, location, currency, currency_symbol,
            monthly_revenue_average, monthly_burn_rate, target_reserve_months, daily_sales_average, is_demo
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
          ON CONFLICT (id) DO UPDATE SET
            name = EXCLUDED.name,
            name_bn = EXCLUDED.name_bn,
            industry = EXCLUDED.industry,
            location = EXCLUDED.location,
            monthly_revenue_average = EXCLUDED.monthly_revenue_average,
            monthly_burn_rate = EXCLUDED.monthly_burn_rate,
            daily_sales_average = EXCLUDED.daily_sales_average,
            updated_at = CURRENT_TIMESTAMP;`,
          [
            validated.id,
            validated.name,
            validated.nameBn,
            validated.industry,
            validated.industryBn,
            validated.location,
            validated.currency,
            validated.currencySymbol,
            validated.monthlyRevenueAverage,
            validated.monthlyBurnRate,
            validated.targetReserveMonths,
            validated.dailySalesAverage,
            validated.isDemo,
          ]
        );
      } catch (e) {
        console.warn('Postgres upsertBusiness failed, persisting to memory store:', e);
      }
    }

    serverStore.businesses.set(validated.id, validated);
    return validated;
  },

  /**
   * 2. Transactions
   */
  async getTransactions(businessId: string): Promise<TransactionRecord[]> {
    const pool = getPostgresPool();
    if (pool) {
      try {
        const res = await executeQuery(
          'SELECT * FROM transactions WHERE business_id = $1 ORDER BY date DESC, created_at DESC',
          [businessId]
        );
        if (res && res.rows.length > 0) {
          return res.rows.map((row) =>
            TransactionSchema.parse({
              id: row.id,
              businessId: row.business_id,
              date: row.date instanceof Date ? row.date.toISOString().slice(0, 10) : String(row.date),
              description: row.description,
              category: row.category,
              type: row.type,
              amount: Number(row.amount),
              paymentMethod: row.payment_method,
              status: row.status,
              referenceNumber: row.reference_number,
              receiptNumber: row.receipt_number,
              customerName: row.customer_name,
              supplierName: row.supplier_name,
              createdAt: row.created_at,
              updatedAt: row.updated_at,
            })
          );
        }
      } catch (e) {
        console.warn('Postgres getTransactions failed, falling back to memory store:', e);
      }
    }

    ensureStoreInitialized(businessId);
    return serverStore.transactions.get(businessId) || [];
  },

  async addTransaction(tx: TransactionRecord): Promise<TransactionRecord> {
    const validated = TransactionSchema.parse(tx);
    const pool = getPostgresPool();

    if (pool) {
      try {
        await executeQuery(
          `INSERT INTO transactions (
            id, business_id, date, description, category, type, amount, payment_method,
            status, reference_number, receipt_number, customer_name, supplier_name
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
          ON CONFLICT (id) DO UPDATE SET
            description = EXCLUDED.description,
            amount = EXCLUDED.amount,
            category = EXCLUDED.category,
            updated_at = CURRENT_TIMESTAMP;`,
          [
            validated.id,
            validated.businessId,
            validated.date,
            validated.description,
            validated.category,
            validated.type,
            validated.amount,
            validated.paymentMethod,
            validated.status,
            validated.referenceNumber || null,
            validated.receiptNumber || null,
            validated.customerName || null,
            validated.supplierName || null,
          ]
        );
      } catch (e) {
        console.warn('Postgres addTransaction failed, writing to memory store:', e);
      }
    }

    ensureStoreInitialized(validated.businessId);
    const current = serverStore.transactions.get(validated.businessId) || [];
    serverStore.transactions.set(validated.businessId, [validated, ...current]);

    // Record audit event
    await this.recordAuditEvent({
      id: `audit-tx-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      businessId: validated.businessId,
      action: 'transaction.created',
      entityType: 'transaction',
      entityId: validated.id,
      newValues: {
        amount: validated.amount,
        type: validated.type,
        category: validated.category,
        date: validated.date,
      },
      createdAt: new Date().toISOString(),
    });

    return validated;
  },

  /**
   * 3. Invoices (Customer Dues / Bakir Khata)
   */
  async getInvoices(businessId: string): Promise<InvoiceRecord[]> {
    const pool = getPostgresPool();
    if (pool) {
      try {
        const res = await executeQuery(
          'SELECT * FROM invoices WHERE business_id = $1 ORDER BY date_given DESC',
          [businessId]
        );
        if (res && res.rows.length > 0) {
          return res.rows.map((row) =>
            InvoiceSchema.parse({
              id: row.id,
              businessId: row.business_id,
              customerId: row.customer_id,
              customerName: row.customer_name,
              phone: row.phone,
              invoiceNumber: row.invoice_number,
              amountDue: Number(row.amount_due),
              paidAmount: Number(row.paid_amount),
              dateGiven: row.date_given instanceof Date ? row.date_given.toISOString().slice(0, 10) : String(row.date_given),
              dueDate: row.due_date ? (row.due_date instanceof Date ? row.due_date.toISOString().slice(0, 10) : String(row.due_date)) : null,
              status: row.status,
              itemsDescription: row.items_description,
              notes: row.notes,
              reminderSentCount: Number(row.reminder_sent_count),
              riskRating: row.risk_rating,
              createdAt: row.created_at,
              updatedAt: row.updated_at,
            })
          );
        }
      } catch (e) {
        console.warn('Postgres getInvoices failed, falling back to memory store:', e);
      }
    }

    ensureStoreInitialized(businessId);
    return serverStore.invoices.get(businessId) || [];
  },

  async addInvoice(inv: InvoiceRecord): Promise<InvoiceRecord> {
    const validated = InvoiceSchema.parse(inv);
    const pool = getPostgresPool();

    if (pool) {
      try {
        await executeQuery(
          `INSERT INTO invoices (
            id, business_id, customer_id, customer_name, phone, invoice_number,
            amount_due, paid_amount, date_given, due_date, status,
            items_description, notes, reminder_sent_count, risk_rating
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
          ON CONFLICT (id) DO UPDATE SET
            paid_amount = EXCLUDED.paid_amount,
            status = EXCLUDED.status,
            reminder_sent_count = EXCLUDED.reminder_sent_count,
            updated_at = CURRENT_TIMESTAMP;`,
          [
            validated.id,
            validated.businessId,
            validated.customerId || null,
            validated.customerName,
            validated.phone,
            validated.invoiceNumber || null,
            validated.amountDue,
            validated.paidAmount,
            validated.dateGiven,
            validated.dueDate || null,
            validated.status,
            validated.itemsDescription || null,
            validated.notes || null,
            validated.reminderSentCount,
            validated.riskRating,
          ]
        );
      } catch (e) {
        console.warn('Postgres addInvoice failed, writing to memory store:', e);
      }
    }

    ensureStoreInitialized(validated.businessId);
    const current = serverStore.invoices.get(validated.businessId) || [];
    serverStore.invoices.set(validated.businessId, [validated, ...current]);

    // Record audit event
    await this.recordAuditEvent({
      id: `audit-inv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      businessId: validated.businessId,
      action: 'invoice.created',
      entityType: 'invoice',
      entityId: validated.id,
      newValues: {
        customerName: validated.customerName,
        amountDue: validated.amountDue,
        dueDate: validated.dueDate,
      },
      createdAt: new Date().toISOString(),
    });

    return validated;
  },

  /**
   * 4. Audit Events
   */
  async recordAuditEvent(event: AuditEventRecord): Promise<void> {
    const validated = AuditEventSchema.parse({
      ...event,
      createdAt: event.createdAt || new Date().toISOString(),
    });

    const pool = getPostgresPool();
    if (pool) {
      try {
        await executeQuery(
          `INSERT INTO audit_events (
            id, business_id, user_id, action, entity_type, entity_id,
            old_values, new_values, ip_address, user_agent
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10);`,
          [
            validated.id,
            validated.businessId,
            validated.userId || null,
            validated.action,
            validated.entityType,
            validated.entityId,
            validated.oldValues ? JSON.stringify(validated.oldValues) : null,
            validated.newValues ? JSON.stringify(validated.newValues) : null,
            validated.ipAddress || null,
            validated.userAgent || null,
          ]
        );
      } catch (e) {
        console.warn('Postgres recordAuditEvent failed:', e);
      }
    }

    serverStore.auditEvents.unshift(validated);
    // Keep max 200 audit events in memory
    if (serverStore.auditEvents.length > 200) {
      serverStore.auditEvents = serverStore.auditEvents.slice(0, 200);
    }
  },

  async getAuditEvents(businessId: string, limit: number = 20): Promise<AuditEventRecord[]> {
    const pool = getPostgresPool();
    if (pool) {
      try {
        const res = await executeQuery(
          'SELECT * FROM audit_events WHERE business_id = $1 ORDER BY created_at DESC LIMIT $2',
          [businessId, limit]
        );
        if (res && res.rows.length > 0) {
          return res.rows.map((row) =>
            AuditEventSchema.parse({
              id: row.id,
              businessId: row.business_id,
              userId: row.user_id,
              action: row.action,
              entityType: row.entity_type,
              entityId: row.entity_id,
              oldValues: row.old_values,
              newValues: row.new_values,
              ipAddress: row.ip_address,
              userAgent: row.user_agent,
              createdAt: row.created_at,
            })
          );
        }
      } catch (e) {
        console.warn('Postgres getAuditEvents failed, falling back to memory store:', e);
      }
    }

    ensureStoreInitialized(businessId);
    return serverStore.auditEvents
      .filter((e) => e.businessId === businessId)
      .slice(0, limit);
  },

  /**
   * 5. Reset to Demo Business
   */
  async resetBusinessToPreset(businessId: string): Promise<void> {
    const preset = PRESETS[businessId] || PRESETS.shobuj_mart;
    const validatedBiz = BusinessSchema.parse({
      ...preset.profile,
      isDemo: true,
    });

    serverStore.businesses.set(businessId, validatedBiz);
    serverStore.transactions.set(
      businessId,
      preset.transactions.map((t) => TransactionSchema.parse({ ...t, businessId }))
    );
    serverStore.invoices.set(
      businessId,
      preset.customerDues.map((d) => InvoiceSchema.parse({ ...d, businessId }))
    );

    await this.recordAuditEvent({
      id: `audit-reset-${Date.now()}`,
      businessId,
      action: 'preset.reset',
      entityType: 'business',
      entityId: businessId,
      newValues: { preset: businessId, name: preset.profile.name },
      createdAt: new Date().toISOString(),
    });
  },
};
