-- ============================================================================
-- SME FINANCE COPILOT - PRODUCTION RELATIONAL DATABASE SCHEMA (POSTGRESQL)
-- 
-- Compatible with Cloud SQL (PostgreSQL), Supabase, Neon, AWS RDS, and self-hosted PostgreSQL.
-- Multi-tenant architecture with Business isolation, Row-Level Security readiness,
-- Decimal-safe financial columns (NUMERIC), foreign key referential integrity,
-- strict unique constraints, B-tree indexes, and immutable audit logs.
-- ============================================================================

-- Enable UUID extension if not already enabled
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ----------------------------------------------------------------------------
-- 1. USERS & AUTHENTICATION
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
  id VARCHAR(64) PRIMARY KEY DEFAULT uuid_generate_v4()::text,
  email VARCHAR(255) NOT NULL UNIQUE,
  full_name VARCHAR(255) NOT NULL,
  phone_number VARCHAR(30),
  role VARCHAR(50) NOT NULL DEFAULT 'owner' CHECK (role IN ('superadmin', 'owner', 'accountant', 'viewer')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);

-- ----------------------------------------------------------------------------
-- 2. BUSINESSES (MULTI-TENANT ROOTS)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS businesses (
  id VARCHAR(100) PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  name_bn VARCHAR(255) NOT NULL,
  industry VARCHAR(255) NOT NULL,
  industry_bn VARCHAR(255) NOT NULL,
  location VARCHAR(255) NOT NULL,
  currency VARCHAR(10) NOT NULL DEFAULT 'BDT',
  currency_symbol VARCHAR(10) NOT NULL DEFAULT '৳',
  monthly_revenue_average NUMERIC(15, 2) NOT NULL DEFAULT 0.00,
  monthly_burn_rate NUMERIC(15, 2) NOT NULL DEFAULT 0.00,
  target_reserve_months NUMERIC(5, 2) NOT NULL DEFAULT 2.00,
  daily_sales_average NUMERIC(15, 2) NOT NULL DEFAULT 0.00,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_businesses_demo ON businesses(is_demo);

-- ----------------------------------------------------------------------------
-- 3. MEMBERSHIPS (USER-BUSINESS RBAC JUNCTION)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS memberships (
  id VARCHAR(64) PRIMARY KEY DEFAULT uuid_generate_v4()::text,
  user_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  business_id VARCHAR(100) NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  role VARCHAR(50) NOT NULL CHECK (role IN ('owner', 'admin', 'accountant', 'viewer')),
  permissions JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uq_membership_user_business UNIQUE (user_id, business_id)
);

CREATE INDEX IF NOT EXISTS idx_memberships_user ON memberships(user_id);
CREATE INDEX IF NOT EXISTS idx_memberships_business ON memberships(business_id);

-- ----------------------------------------------------------------------------
-- 4. ACCOUNTS (CASH, BANK, MFS LIQUIDITY CHANNELS)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS accounts (
  id VARCHAR(64) PRIMARY KEY DEFAULT uuid_generate_v4()::text,
  business_id VARCHAR(100) NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  name VARCHAR(100) NOT NULL,
  account_type VARCHAR(50) NOT NULL CHECK (account_type IN ('cash', 'bank', 'bkash', 'nagad', 'rocket', 'other')),
  account_number VARCHAR(100),
  bank_name VARCHAR(100),
  current_balance NUMERIC(15, 2) NOT NULL DEFAULT 0.00,
  is_default BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_accounts_business ON accounts(business_id);
CREATE INDEX IF NOT EXISTS idx_accounts_type ON accounts(business_id, account_type);

-- ----------------------------------------------------------------------------
-- 5. CATEGORIES (INCOME, EXPENSE, OPERATING & NON-OPERATING)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS categories (
  id VARCHAR(64) PRIMARY KEY DEFAULT uuid_generate_v4()::text,
  business_id VARCHAR(100) REFERENCES businesses(id) ON DELETE CASCADE, -- NULL for system-wide defaults
  name VARCHAR(150) NOT NULL,
  name_bn VARCHAR(150) NOT NULL,
  type VARCHAR(50) NOT NULL CHECK (type IN ('income', 'expense', 'transfer', 'financing')),
  is_operating BOOLEAN NOT NULL DEFAULT TRUE,
  is_system BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_categories_business ON categories(business_id);
CREATE INDEX IF NOT EXISTS idx_categories_type ON categories(type);

-- ----------------------------------------------------------------------------
-- 6. CUSTOMERS (DEBTORS / BAKIR KHATA)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS customers (
  id VARCHAR(64) PRIMARY KEY DEFAULT uuid_generate_v4()::text,
  business_id VARCHAR(100) NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  name VARCHAR(255) NOT NULL,
  phone VARCHAR(50) NOT NULL,
  address TEXT,
  credit_limit NUMERIC(15, 2) NOT NULL DEFAULT 0.00,
  total_dues NUMERIC(15, 2) NOT NULL DEFAULT 0.00,
  risk_rating VARCHAR(20) NOT NULL DEFAULT 'LOW' CHECK (risk_rating IN ('LOW', 'MEDIUM', 'HIGH')),
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_customers_business ON customers(business_id);
CREATE INDEX IF NOT EXISTS idx_customers_phone ON customers(business_id, phone);

-- ----------------------------------------------------------------------------
-- 7. SUPPLIERS (CREDITORS / MAHAJON)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS suppliers (
  id VARCHAR(64) PRIMARY KEY DEFAULT uuid_generate_v4()::text,
  business_id VARCHAR(100) NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  name VARCHAR(255) NOT NULL,
  phone VARCHAR(50) NOT NULL,
  category VARCHAR(100),
  payment_terms VARCHAR(255),
  total_payable NUMERIC(15, 2) NOT NULL DEFAULT 0.00,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_suppliers_business ON suppliers(business_id);

-- ----------------------------------------------------------------------------
-- 8. INVOICES (CUSTOMER RECEIVABLES / BAKIR CHALAN)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS invoices (
  id VARCHAR(64) PRIMARY KEY DEFAULT uuid_generate_v4()::text,
  business_id VARCHAR(100) NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  customer_id VARCHAR(64) REFERENCES customers(id) ON DELETE SET NULL,
  customer_name VARCHAR(255) NOT NULL,
  phone VARCHAR(50) NOT NULL,
  invoice_number VARCHAR(100),
  amount_due NUMERIC(15, 2) NOT NULL,
  paid_amount NUMERIC(15, 2) NOT NULL DEFAULT 0.00,
  date_given DATE NOT NULL,
  due_date DATE,
  status VARCHAR(20) NOT NULL DEFAULT 'unpaid' CHECK (status IN ('unpaid', 'partial', 'paid')),
  items_description TEXT,
  notes TEXT,
  reminder_sent_count INTEGER NOT NULL DEFAULT 0,
  risk_rating VARCHAR(20) NOT NULL DEFAULT 'LOW' CHECK (risk_rating IN ('LOW', 'MEDIUM', 'HIGH')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_invoices_business ON invoices(business_id);
CREATE INDEX IF NOT EXISTS idx_invoices_due_date ON invoices(business_id, due_date);
CREATE INDEX IF NOT EXISTS idx_invoices_status ON invoices(business_id, status);

-- ----------------------------------------------------------------------------
-- 9. SUPPLIER PAYABLES (OUTSTANDING BILLS)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS supplier_payables (
  id VARCHAR(64) PRIMARY KEY DEFAULT uuid_generate_v4()::text,
  business_id VARCHAR(100) NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  supplier_id VARCHAR(64) REFERENCES suppliers(id) ON DELETE SET NULL,
  supplier_name VARCHAR(255) NOT NULL,
  phone VARCHAR(50),
  amount NUMERIC(15, 2) NOT NULL,
  paid_amount NUMERIC(15, 2) NOT NULL DEFAULT 0.00,
  due_date DATE NOT NULL,
  category VARCHAR(150) NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'unpaid' CHECK (status IN ('unpaid', 'partial', 'paid')),
  terms VARCHAR(255),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_supplier_payables_business ON supplier_payables(business_id);
CREATE INDEX IF NOT EXISTS idx_supplier_payables_due_date ON supplier_payables(business_id, due_date);
CREATE INDEX IF NOT EXISTS idx_supplier_payables_status ON supplier_payables(business_id, status);

-- ----------------------------------------------------------------------------
-- 10. PAYMENTS (COLLECTIONS & PAYOUTS LOG)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS payments (
  id VARCHAR(64) PRIMARY KEY DEFAULT uuid_generate_v4()::text,
  business_id VARCHAR(100) NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  invoice_id VARCHAR(64) REFERENCES invoices(id) ON DELETE SET NULL,
  supplier_payable_id VARCHAR(64) REFERENCES supplier_payables(id) ON DELETE SET NULL,
  account_id VARCHAR(64) REFERENCES accounts(id) ON DELETE SET NULL,
  payment_type VARCHAR(50) NOT NULL CHECK (payment_type IN ('collection', 'supplier_payment', 'loan_emi', 'expense', 'transfer')),
  amount NUMERIC(15, 2) NOT NULL,
  payment_method VARCHAR(50) NOT NULL,
  payment_date DATE NOT NULL,
  reference_number VARCHAR(100),
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_payments_business ON payments(business_id);
CREATE INDEX IF NOT EXISTS idx_payments_date ON payments(business_id, payment_date);

-- ----------------------------------------------------------------------------
-- 11. TRANSACTIONS (UNIFIED LEDGER FOR CASH FLOW & P&L)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS transactions (
  id VARCHAR(64) PRIMARY KEY DEFAULT uuid_generate_v4()::text,
  business_id VARCHAR(100) NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  account_id VARCHAR(64) REFERENCES accounts(id) ON DELETE SET NULL,
  category_id VARCHAR(64) REFERENCES categories(id) ON DELETE SET NULL,
  category VARCHAR(150) NOT NULL,
  type VARCHAR(20) NOT NULL CHECK (type IN ('inflow', 'outflow')),
  amount NUMERIC(15, 2) NOT NULL,
  payment_method VARCHAR(50) NOT NULL,
  date DATE NOT NULL,
  description TEXT NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'cleared' CHECK (status IN ('cleared', 'pending', 'reconciled')),
  reference_number VARCHAR(100),
  receipt_number VARCHAR(100),
  customer_name VARCHAR(255),
  supplier_name VARCHAR(255),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_transactions_biz_date ON transactions(business_id, date DESC);
CREATE INDEX IF NOT EXISTS idx_transactions_category ON transactions(business_id, category);
CREATE INDEX IF NOT EXISTS idx_transactions_type ON transactions(business_id, type);

-- ----------------------------------------------------------------------------
-- 12. BUDGETS (CATEGORY LIMITS & CONTROLS)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS budgets (
  id VARCHAR(64) PRIMARY KEY DEFAULT uuid_generate_v4()::text,
  business_id VARCHAR(100) NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  month VARCHAR(7) NOT NULL, -- Format: YYYY-MM
  category VARCHAR(150) NOT NULL,
  limit_amount NUMERIC(15, 2) NOT NULL,
  spent_amount NUMERIC(15, 2) NOT NULL DEFAULT 0.00,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uq_budget_biz_month_cat UNIQUE (business_id, month, category)
);

CREATE INDEX IF NOT EXISTS idx_budgets_biz_month ON budgets(business_id, month);

-- ----------------------------------------------------------------------------
-- 13. LOANS (SME FINANCING FACILITIES & EMIS)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS loans (
  id VARCHAR(64) PRIMARY KEY DEFAULT uuid_generate_v4()::text,
  business_id VARCHAR(100) NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  loan_name VARCHAR(255) NOT NULL,
  loan_name_bn VARCHAR(255) NOT NULL,
  bank_name VARCHAR(255) NOT NULL,
  bank_name_bn VARCHAR(255) NOT NULL,
  principal_amount NUMERIC(15, 2) NOT NULL,
  monthly_installment NUMERIC(15, 2) NOT NULL,
  interest_rate NUMERIC(5, 2) NOT NULL,
  tenure_months INTEGER NOT NULL DEFAULT 24,
  remaining_months INTEGER NOT NULL,
  total_outstanding NUMERIC(15, 2) NOT NULL,
  next_due_date DATE NOT NULL,
  disbursement_date DATE,
  status VARCHAR(30) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'closed', 'delinquent')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_loans_business ON loans(business_id);

-- ----------------------------------------------------------------------------
-- 14. FORECASTS (SAVED CASHFLOW PROJECTIONS)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS forecasts (
  id VARCHAR(64) PRIMARY KEY DEFAULT uuid_generate_v4()::text,
  business_id VARCHAR(100) NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  horizon VARCHAR(10) NOT NULL CHECK (horizon IN ('7d', '30d', '90d')),
  scenario VARCHAR(20) NOT NULL CHECK (scenario IN ('base', 'best', 'downside', 'conservative')),
  start_date DATE NOT NULL,
  opening_cash NUMERIC(15, 2) NOT NULL,
  closing_cash NUMERIC(15, 2) NOT NULL,
  minimum_projected_balance NUMERIC(15, 2) NOT NULL,
  has_cash_shortfall BOOLEAN NOT NULL,
  shortfall_dates JSONB NOT NULL DEFAULT '[]'::jsonb,
  assumptions JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_forecasts_biz ON forecasts(business_id, created_at DESC);

-- ----------------------------------------------------------------------------
-- 15. NOTIFICATIONS (SMART FINANCIAL ALERTS)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS notifications (
  id VARCHAR(64) PRIMARY KEY DEFAULT uuid_generate_v4()::text,
  business_id VARCHAR(100) NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  category VARCHAR(50) NOT NULL CHECK (category IN (
    'overdue_invoice', 'upcoming_payable', 'cash_shortage',
    'budget_breach', 'loan_installment', 'missing_record'
  )),
  severity VARCHAR(20) NOT NULL CHECK (severity IN ('critical', 'warning', 'info')),
  title VARCHAR(255) NOT NULL,
  title_bn VARCHAR(255) NOT NULL,
  message TEXT NOT NULL,
  message_bn TEXT NOT NULL,
  entity_type VARCHAR(50),
  entity_id VARCHAR(100),
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  is_dismissed BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_notifications_biz_unread ON notifications(business_id, is_read, is_dismissed);

-- ----------------------------------------------------------------------------
-- 16. AUDIT EVENTS (IMMUTABLE FINANCIAL AUDIT LOG)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS audit_events (
  id VARCHAR(64) PRIMARY KEY DEFAULT uuid_generate_v4()::text,
  business_id VARCHAR(100) NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  user_id VARCHAR(64) REFERENCES users(id) ON DELETE SET NULL,
  action VARCHAR(100) NOT NULL,
  entity_type VARCHAR(50) NOT NULL,
  entity_id VARCHAR(100) NOT NULL,
  old_values JSONB,
  new_values JSONB,
  ip_address VARCHAR(45),
  user_agent TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_audit_biz_created ON audit_events(business_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_entity ON audit_events(entity_type, entity_id);

-- Auto-update updated_at timestamp trigger function
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Attach update triggers
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_users_updated_at') THEN
    CREATE TRIGGER trg_users_updated_at BEFORE UPDATE ON users FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_businesses_updated_at') THEN
    CREATE TRIGGER trg_businesses_updated_at BEFORE UPDATE ON businesses FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_invoices_updated_at') THEN
    CREATE TRIGGER trg_invoices_updated_at BEFORE UPDATE ON invoices FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_transactions_updated_at') THEN
    CREATE TRIGGER trg_transactions_updated_at BEFORE UPDATE ON transactions FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();
  END IF;
END $$;
