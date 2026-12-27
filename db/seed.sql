-- ============================================================================
-- SME FINANCE COPILOT - DEFAULT SEED SCRIPT
-- Populates default standard Bangladeshi SME categories and Shobuj Mart demo business.
-- ============================================================================

-- 1. Standard System Categories (Operating & Non-Operating)
INSERT INTO categories (id, business_id, name, name_bn, type, is_operating, is_system)
VALUES
  ('cat-sys-01', NULL, 'বিক্রি (Sales / Revenue)', 'বিক্রি (Sales / Revenue)', 'income', true, true),
  ('cat-sys-02', NULL, 'মালের ক্রয়মূল্য (COGS / Stock Purchase)', 'মালের ক্রয়মূল্য (COGS / Stock Purchase)', 'expense', true, true),
  ('cat-sys-03', NULL, 'কর্মচারীর বেতন (Staff Salary)', 'কর্মচারীর বেতন (Staff Salary)', 'expense', true, true),
  ('cat-sys-04', NULL, 'দোকান ভাড়া ও বিদ্যুৎ (Shop Rent & Electricity)', 'দোকান ভাড়া ও বিদ্যুৎ (Shop Rent & Electricity)', 'expense', true, true),
  ('cat-sys-05', NULL, 'কুরিয়ার ও ডেলিভারি (Courier & Delivery)', 'কুরিয়ার ও ডেলিভারি (Courier & Delivery)', 'expense', true, true),
  ('cat-sys-06', NULL, 'বিকাশ/নগদ ক্যাশআউট চার্জ (MFS Fees)', 'বিকাশ/নগদ ক্যাশআউট চার্জ (MFS Fees)', 'expense', true, true),
  ('cat-sys-07', NULL, 'প্যাকেজিং খরচ (Packaging)', 'প্যাকেজিং খরচ (Packaging)', 'expense', true, true),
  ('cat-sys-08', NULL, 'ফেসবুক বুস্টিং ও বিজ্ঞাপন (Marketing & Ads)', 'ফেসবুক বুস্টিং ও বিজ্ঞাপন (Marketing & Ads)', 'expense', true, true),
  ('cat-sys-09', NULL, 'মহাজন/সাপ্লায়ারের দেনা (Supplier Repayment)', 'মহাজন/সাপ্লায়ারের দেনা (Supplier Repayment)', 'expense', false, true),
  ('cat-sys-10', NULL, 'অন্যান্য খরচ (Miscellaneous)', 'অন্যান্য খরচ (Miscellaneous)', 'expense', true, true),
  ('cat-sys-11', NULL, 'মালিকের মূলধন বিনিয়োগ (Owner Contribution)', 'মালিকের মূলধন বিনিয়োগ (Owner Contribution)', 'financing', false, true),
  ('cat-sys-12', NULL, 'মালিকের নগদ উত্তোলন (Owner Withdrawal)', 'মালিকের নগদ উত্তোলন (Owner Withdrawal)', 'financing', false, true),
  ('cat-sys-13', NULL, 'ঋণ গ্রহণ (Loan Disbursement)', 'ঋণ গ্রহণ (Loan Disbursement)', 'financing', false, true),
  ('cat-sys-14', NULL, 'ঋণ পরিশোধ (Loan Repayment)', 'ঋণ পরিশোধ (Loan Repayment)', 'financing', false, true),
  ('cat-sys-15', NULL, 'অ্যাকাউন্ট ট্রান্সফার (Account Transfer)', 'অ্যাকাউন্ট ট্রান্সফার (Account Transfer)', 'transfer', false, true),
  ('cat-sys-16', NULL, 'গ্রাহকের বাকি আদায় (Receivable Collection)', 'গ্রাহকের বাকি আদায় (Receivable Collection)', 'income', false, true)
ON CONFLICT (id) DO NOTHING;

-- 2. Seed Fictional Business: Shobuj Mart
INSERT INTO businesses (
  id, name, name_bn, industry, industry_bn, location, currency, currency_symbol,
  monthly_revenue_average, monthly_burn_rate, target_reserve_months, daily_sales_average, is_demo
) VALUES (
  'shobuj_mart',
  'Shobuj Mart (Fictional Demo)',
  'সবুজ মার্ট (কাল্পনিক ডেমো সুপারমার্কেট)',
  'Supermarket & Agro Retail (Fictional Demo Workspace)',
  'সুপারমার্কেট ও অর্গানিক গ্রোসারি (কাল্পনিক ডেমো)',
  'Road 27, Dhanmondi, Dhaka',
  'BDT',
  '৳',
  520000.00,
  440000.00,
  2.50,
  17500.00,
  TRUE
) ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  monthly_revenue_average = EXCLUDED.monthly_revenue_average;

-- 3. Seed Accounts for Shobuj Mart
INSERT INTO accounts (id, business_id, name, account_type, account_number, bank_name, current_balance, is_default)
VALUES
  ('acc-sm-01', 'shobuj_mart', 'Counter Cash in Hand', 'cash', NULL, NULL, 24000.00, true),
  ('acc-sm-02', 'shobuj_mart', 'bKash Merchant 01711-XXXXXX', 'bkash', '01711-XXXXXX', 'bKash Limited', 26500.00, false),
  ('acc-sm-03', 'shobuj_mart', 'Nagad Wallet 01819-XXXXXX', 'nagad', '01819-XXXXXX', 'Nagad Bangladesh', 14000.00, false),
  ('acc-sm-04', 'shobuj_mart', 'BRAC Bank Current A/C', 'bank', '150120XXXXXXX', 'BRAC Bank PLC (Dhanmondi Branch)', 28000.00, false)
ON CONFLICT (id) DO NOTHING;

-- 4. Seed Active Loan for Shobuj Mart
INSERT INTO loans (
  id, business_id, loan_name, loan_name_bn, bank_name, bank_name_bn,
  principal_amount, monthly_installment, interest_rate, tenure_months, remaining_months,
  total_outstanding, next_due_date, status
) VALUES (
  'loan-sm-01',
  'shobuj_mart',
  'BRAC Bank SME Tarunno Term Loan',
  'ব্র্যাক ব্যাংক এসএমই তারুণ্য চলতি মূলধন ঋণ',
  'BRAC Bank PLC (Dhanmondi Branch)',
  'ব্র্যাক ব্যাংক পিএলসি (ধানমন্ডি শাখা)',
  500000.00,
  23500.00,
  11.50,
  24,
  18,
  385000.00,
  '2026-11-10',
  'active'
) ON CONFLICT (id) DO NOTHING;
