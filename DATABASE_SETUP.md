# SME Finance Copilot — Persistent Relational Database Architecture

This document details the database architecture, schema design, environment configuration, and setup steps for **SME Finance Copilot**.

---

## 1. Storage Modes & Security Disclosure

> ⚠️ **Transparent Storage Disclosure**:
> When `DATABASE_URL` is not configured, the application runs in **Fictional Demo / Local Fallback Mode**. Browser `localStorage` and the in-memory server cache provide a frictionless zero-setup demo experience for exploring analytics and forecasts. 
> 
> **Browser localStorage is NOT a secure production database.** For real SME financial records, multi-user role-based access (RBAC), multi-device synchronization, and financial compliance, a dedicated PostgreSQL database must be connected.

| Feature | Fictional Demo / Local Fallback | Live PostgreSQL Database |
| :--- | :--- | :--- |
| **Backend** | In-Memory Server Cache + Browser Storage | PostgreSQL 15+ / Cloud SQL / Supabase / Neon |
| **Persistence** | Resets on browser cache clear / container restart | Permanent ACID storage with point-in-time backups |
| **Multi-Tenancy** | Single device sandbox | Multi-user, multi-branch, role-based access control |
| **Audit Trails** | Transient in-memory log | Immutable `audit_events` relational table with timestamps |
| **Financial Decimal Safety** | Minor-unit integer arithmetic | PostgreSQL `NUMERIC(15, 2)` column precision |

---

## 2. Relational Schema Architecture (15 Core Tables)

The production schema (`db/schema.sql`) implements 15 normalized tables with foreign keys, cascaded deletions, indexes, and automatic timestamp triggers:

1. **`users`**: System users, email identifiers, authentication credentials, and system-wide roles (`superadmin`, `owner`, `accountant`, `viewer`).
2. **`businesses`**: Multi-tenant business entities (e.g., `shobuj_mart`), industry classifications, baseline burn rates, and currency configurations.
3. **`memberships`**: User-to-business authorization junction enforcing Row-Level Security (RLS) and granular permissions.
4. **`accounts`**: Liquidity channels (Cash in Hand, bKash Merchant, Nagad Wallet, Bank Current Accounts) tracking real-time reconciled balances.
5. **`categories`**: Chart of accounts separating operating revenue/OpEx from non-operating financing (loans, equity draws).
6. **`customers`**: Customer debtor records (Bakir Khata), contact details, risk ratings, and credit limits.
7. **`suppliers`**: Wholesale distributors, payment terms (e.g., Net 10), and contact information.
8. **`invoices`**: Customer credit sales (Bakir Chalan) with status (`unpaid`, `partial`, `paid`), due dates, and itemized descriptions.
9. **`supplier_payables`**: Distributor bills and pending payables tracking maturities and aging.
10. **`payments`**: Payment execution log tracking collections from customers or payouts to suppliers with payment method and reference numbers.
11. **`transactions`**: Unified double-entry cashbook ledger recording all inflows, outflows, and internal account transfers.
12. **`budgets`**: Monthly expense caps per category with threshold monitoring (70%, 90%, 100%).
13. **`loans`**: SME term facilities, banks, principal amounts, interest rates, tenures, and monthly EMI schedules.
14. **`forecasts`**: Stored multi-horizon (7d, 30d, 90d) scenario projections and detected cash-shortfall dates.
15. **`notifications`**: Rule-based alerts for overdue invoices, upcoming bills, budget overruns, and loan maturities.
16. **`audit_events`**: Immutable audit logs capturing user actions, previous values, new values, IP addresses, and timestamps.

---

## 3. Environment Variables Reference

Add the following to your server environment or `.env.local`:

```bash
# Database Connection String (PostgreSQL)
# Format: postgresql://[user]:[password]@[host]:[port]/[database]?sslmode=require
DATABASE_URL="postgresql://postgres:your_secure_password@localhost:5432/sme_finance_copilot?sslmode=disable"

# Optional Cloud SQL or Provider Specific Variables
# PGHOST="localhost"
# PGPORT="5432"
# PGUSER="postgres"
# PGDATABASE="sme_finance_copilot"
# PGPASSWORD="your_secure_password"
```

---

## 4. Setup & Migration Guide

### Step 1: Provision a PostgreSQL Database
You can use:
- **Google Cloud SQL (PostgreSQL)**
- **Supabase** (Free tier available)
- **Neon Serverless PostgreSQL**
- **Local Docker PostgreSQL**:
  ```bash
  docker run --name sme-postgres -e POSTGRES_PASSWORD=secret -e POSTGRES_DB=sme_finance_copilot -p 5432:5432 -d postgres:16
  ```

### Step 2: Run the Schema Migration
Apply the schema DDL using `psql` or your database GUI:
```bash
psql $DATABASE_URL -f db/schema.sql
```

### Step 3: Seed Default Categories and Shobuj Mart Demo Data
```bash
psql $DATABASE_URL -f db/seed.sql
```

### Step 4: Verify Connectivity
Launch the development server:
```bash
npm run dev
```
Navigate to the app and click the **Database Status badge** in the top navigation bar. It will verify connectivity, display table counts, and confirm live PostgreSQL storage mode.
