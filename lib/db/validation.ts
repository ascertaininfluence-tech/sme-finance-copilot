import { z } from 'zod';

/**
 * SME Finance Copilot - Database Schema Validation Models (Zod)
 * Validates all 15 core entities ensuring financial accuracy, strict type safety,
 * unique identifiers, timestamps, and multi-tenant security.
 */

// 1. Users
export const UserSchema = z.object({
  id: z.string().uuid().or(z.string().min(3)),
  email: z.string().email(),
  fullName: z.string().min(2).max(255),
  phoneNumber: z.string().max(30).optional().nullable(),
  role: z.enum(['superadmin', 'owner', 'accountant', 'viewer']).default('owner'),
  createdAt: z.string().datetime().or(z.date()).optional(),
  updatedAt: z.string().datetime().or(z.date()).optional(),
});
export type UserRecord = z.infer<typeof UserSchema>;

// 2. Businesses
export const BusinessSchema = z.object({
  id: z.string().min(2).max(100),
  name: z.string().min(2).max(255),
  nameBn: z.string().min(2).max(255),
  industry: z.string().max(255),
  industryBn: z.string().max(255),
  location: z.string().max(255),
  currency: z.string().default('BDT'),
  currencySymbol: z.string().default('৳'),
  monthlyRevenueAverage: z.number().nonnegative().default(0),
  monthlyBurnRate: z.number().nonnegative().default(0),
  targetReserveMonths: z.number().nonnegative().default(2),
  dailySalesAverage: z.number().nonnegative().default(0),
  isDemo: z.boolean().default(false),
  createdAt: z.string().datetime().or(z.date()).optional(),
  updatedAt: z.string().datetime().or(z.date()).optional(),
});
export type BusinessRecord = z.infer<typeof BusinessSchema>;

// 3. Memberships (Multi-tenant RBAC)
export const MembershipSchema = z.object({
  id: z.string().uuid().or(z.string().min(3)),
  userId: z.string(),
  businessId: z.string(),
  role: z.enum(['owner', 'admin', 'accountant', 'viewer']),
  permissions: z.array(z.string()).default([]),
  createdAt: z.string().datetime().or(z.date()).optional(),
  updatedAt: z.string().datetime().or(z.date()).optional(),
});
export type MembershipRecord = z.infer<typeof MembershipSchema>;

// 4. Accounts (Cash, Bank, Mobile Financial Services)
export const AccountSchema = z.object({
  id: z.string().uuid().or(z.string().min(3)),
  businessId: z.string(),
  name: z.string().min(2).max(100),
  accountType: z.enum(['cash', 'bank', 'bkash', 'nagad', 'rocket', 'other']),
  accountNumber: z.string().max(100).optional().nullable(),
  bankName: z.string().max(100).optional().nullable(),
  currentBalance: z.number().default(0),
  isDefault: z.boolean().default(false),
  createdAt: z.string().datetime().or(z.date()).optional(),
  updatedAt: z.string().datetime().or(z.date()).optional(),
});
export type AccountRecord = z.infer<typeof AccountSchema>;

// 5. Categories
export const CategorySchema = z.object({
  id: z.string().uuid().or(z.string().min(3)),
  businessId: z.string().nullable().optional(), // null = system default
  name: z.string().min(2).max(100),
  nameBn: z.string().min(2).max(100),
  type: z.enum(['income', 'expense', 'transfer', 'financing']),
  isOperating: z.boolean().default(true),
  isSystem: z.boolean().default(false),
  createdAt: z.string().datetime().or(z.date()).optional(),
});
export type CategoryRecord = z.infer<typeof CategorySchema>;

// 6. Customers (Bakir Khata / Debtors)
export const CustomerSchema = z.object({
  id: z.string().uuid().or(z.string().min(3)),
  businessId: z.string(),
  name: z.string().min(2).max(255),
  phone: z.string().max(50),
  address: z.string().optional().nullable(),
  creditLimit: z.number().nonnegative().default(0),
  totalDues: z.number().nonnegative().default(0),
  riskRating: z.enum(['LOW', 'MEDIUM', 'HIGH']).default('LOW'),
  notes: z.string().optional().nullable(),
  createdAt: z.string().datetime().or(z.date()).optional(),
  updatedAt: z.string().datetime().or(z.date()).optional(),
});
export type CustomerRecord = z.infer<typeof CustomerSchema>;

// 7. Suppliers (Creditors / Mahajon)
export const SupplierSchema = z.object({
  id: z.string().uuid().or(z.string().min(3)),
  businessId: z.string(),
  name: z.string().min(2).max(255),
  phone: z.string().max(50),
  category: z.string().max(100).optional().nullable(),
  paymentTerms: z.string().max(255).optional().nullable(),
  totalPayable: z.number().nonnegative().default(0),
  createdAt: z.string().datetime().or(z.date()).optional(),
  updatedAt: z.string().datetime().or(z.date()).optional(),
});
export type SupplierRecord = z.infer<typeof SupplierSchema>;

// 8. Invoices (Receivable Dues)
export const InvoiceSchema = z.object({
  id: z.string().uuid().or(z.string().min(3)),
  businessId: z.string(),
  customerId: z.string().optional().nullable(),
  customerName: z.string().min(2).max(255),
  phone: z.string().max(50),
  invoiceNumber: z.string().max(100).optional().nullable(),
  amountDue: z.number().positive(),
  paidAmount: z.number().nonnegative().default(0),
  dateGiven: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable(),
  status: z.enum(['unpaid', 'partial', 'paid']),
  itemsDescription: z.string().max(500).optional().nullable(),
  notes: z.string().max(500).optional().nullable(),
  reminderSentCount: z.number().int().nonnegative().default(0),
  riskRating: z.enum(['LOW', 'MEDIUM', 'HIGH']).default('LOW'),
  createdAt: z.string().datetime().or(z.date()).optional(),
  updatedAt: z.string().datetime().or(z.date()).optional(),
});
export type InvoiceRecord = z.infer<typeof InvoiceSchema>;

// 9. Payments (Collections & Disbursements)
export const PaymentSchema = z.object({
  id: z.string().uuid().or(z.string().min(3)),
  businessId: z.string(),
  invoiceId: z.string().optional().nullable(),
  supplierPayableId: z.string().optional().nullable(),
  accountId: z.string().optional().nullable(),
  paymentType: z.enum(['collection', 'supplier_payment', 'loan_emi', 'expense', 'transfer']),
  amount: z.number().positive(),
  paymentMethod: z.string().max(50),
  paymentDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  referenceNumber: z.string().max(100).optional().nullable(),
  notes: z.string().optional().nullable(),
  createdAt: z.string().datetime().or(z.date()).optional(),
});
export type PaymentRecord = z.infer<typeof PaymentSchema>;

// 10. Transactions (Unified Cashbook Ledger)
export const TransactionSchema = z.object({
  id: z.string().min(3),
  businessId: z.string().default('shobuj_mart'),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  description: z.string().min(1).max(500),
  category: z.string().max(150),
  type: z.enum(['inflow', 'outflow']),
  amount: z.number().positive(),
  paymentMethod: z.string().max(50),
  status: z.enum(['cleared', 'pending', 'reconciled']).default('cleared'),
  referenceNumber: z.string().max(100).optional().nullable(),
  receiptNumber: z.string().max(100).optional().nullable(),
  customerName: z.string().max(255).optional().nullable(),
  supplierName: z.string().max(255).optional().nullable(),
  createdAt: z.string().datetime().or(z.date()).optional(),
  updatedAt: z.string().datetime().or(z.date()).optional(),
});
export type TransactionRecord = z.infer<typeof TransactionSchema>;

// 11. Budgets (Category limits per month)
export const BudgetSchema = z.object({
  id: z.string().uuid().or(z.string().min(3)),
  businessId: z.string(),
  month: z.string().regex(/^\d{4}-\d{2}$/),
  category: z.string().max(150),
  limitAmount: z.number().nonnegative(),
  spentAmount: z.number().nonnegative().default(0),
  createdAt: z.string().datetime().or(z.date()).optional(),
  updatedAt: z.string().datetime().or(z.date()).optional(),
});
export type BudgetRecord = z.infer<typeof BudgetSchema>;

// 12. Loans (SME Term Loans & Facilities)
export const LoanSchema = z.object({
  id: z.string().uuid().or(z.string().min(3)),
  businessId: z.string(),
  loanName: z.string().min(2).max(255),
  loanNameBn: z.string().min(2).max(255),
  bankName: z.string().min(2).max(255),
  bankNameBn: z.string().min(2).max(255),
  principalAmount: z.number().positive(),
  monthlyInstallment: z.number().positive(),
  interestRate: z.number().nonnegative(),
  tenureMonths: z.number().int().positive().default(24),
  remainingMonths: z.number().int().nonnegative(),
  totalOutstanding: z.number().nonnegative(),
  nextDueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  disbursementDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable(),
  status: z.enum(['active', 'closed', 'delinquent']).default('active'),
  createdAt: z.string().datetime().or(z.date()).optional(),
  updatedAt: z.string().datetime().or(z.date()).optional(),
});
export type LoanRecord = z.infer<typeof LoanSchema>;

// 13. Forecasts (Saved scenario projections)
export const ForecastSchema = z.object({
  id: z.string().uuid().or(z.string().min(3)),
  businessId: z.string(),
  horizon: z.enum(['7d', '30d', '90d']),
  scenario: z.enum(['base', 'best', 'downside', 'conservative']),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  openingCash: z.number(),
  closingCash: z.number(),
  minimumProjectedBalance: z.number(),
  hasCashShortfall: z.boolean(),
  shortfallDates: z.array(z.string()).default([]),
  assumptions: z.record(z.string(), z.any()),
  createdAt: z.string().datetime().or(z.date()).optional(),
});
export type ForecastRecord = z.infer<typeof ForecastSchema>;

// 14. Notifications (Smart Financial Alerts)
export const NotificationSchema = z.object({
  id: z.string().uuid().or(z.string().min(3)),
  businessId: z.string(),
  category: z.enum([
    'overdue_invoice',
    'upcoming_payable',
    'cash_shortage',
    'budget_breach',
    'loan_installment',
    'missing_record',
  ]),
  severity: z.enum(['critical', 'warning', 'info']),
  title: z.string().max(255),
  titleBn: z.string().max(255),
  message: z.string(),
  messageBn: z.string(),
  entityType: z.string().max(50).optional().nullable(),
  entityId: z.string().max(100).optional().nullable(),
  isRead: z.boolean().default(false),
  isDismissed: z.boolean().default(false),
  createdAt: z.string().datetime().or(z.date()).optional(),
});
export type NotificationRecord = z.infer<typeof NotificationSchema>;

// 15. Audit Events (Immutable Financial Audit Trail)
export const AuditEventSchema = z.object({
  id: z.string().uuid().or(z.string().min(3)),
  businessId: z.string(),
  userId: z.string().optional().nullable(),
  action: z.string().max(100),
  entityType: z.string().max(50),
  entityId: z.string().max(100),
  oldValues: z.record(z.string(), z.any()).optional().nullable(),
  newValues: z.record(z.string(), z.any()).optional().nullable(),
  ipAddress: z.string().max(45).optional().nullable(),
  userAgent: z.string().optional().nullable(),
  createdAt: z.string().datetime().or(z.date()).optional(),
});
export type AuditEventRecord = z.infer<typeof AuditEventSchema>;
