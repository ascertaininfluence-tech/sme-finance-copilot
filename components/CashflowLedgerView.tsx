'use client';

import React, { useState } from 'react';
import { Transaction, BusinessProfile, PaymentMethod, ExpenseCategory } from '@/lib/types';
import { Language, DICTIONARY, formatTaka } from '@/lib/i18n';
import {
  Plus,
  Search,
  Download,
  UploadCloud,
  FileSpreadsheet,
  Wallet,
  Building,
  Receipt,
  Eye,
  Edit3,
  Trash2,
  X,
  AlertCircle,
  ArrowUpDown,
  Calendar,
  Tag,
  CheckCircle2,
} from 'lucide-react';
import { downloadTransactionsCSV, downloadSampleCSVTemplate } from '@/lib/csv-engine';
import { ModalCSVImport } from '@/components/ModalCSVImport';

interface CashflowLedgerViewProps {
  transactions: Transaction[];
  profile: BusinessProfile;
  language: Language;
  onOpenAddTransactionModal: () => void;
  onEditTransaction: (tx: Transaction) => void;
  onDeleteTransaction: (txId: string) => void;
  onImportTransactions?: (imported: Transaction[]) => void;
}

const CATEGORIES_ALL: ExpenseCategory[] = [
  'বিক্রি (Sales / Revenue)',
  'মালের ক্রয়মূল্য (COGS / Stock Purchase)',
  'কর্মচারীর বেতন (Staff Salary)',
  'দোকান ভাড়া ও বিদ্যুৎ (Shop Rent & Electricity)',
  'কুরিয়ার ও ডেলিভারি (Courier & Delivery)',
  'বিকাশ/নগদ ক্যাশআউট চার্জ (MFS Fees)',
  'প্যাকেজিং খরচ (Packaging)',
  'ফেসবুক বুস্টিং ও বিজ্ঞাপন (Marketing & Ads)',
  'মহাজন/সাপ্লায়ারের দেনা (Supplier Repayment)',
  'অন্যান্য খরচ (Miscellaneous)',
  'মালিকের মূলধন বিনিয়োগ (Owner Contribution)',
  'মালিকের নগদ উত্তোলন (Owner Withdrawal)',
  'ঋণ গ্রহণ (Loan Disbursement)',
  'ঋণ পরিশোধ (Loan Repayment)',
  'অ্যাকাউন্ট ট্রান্সফার (Account Transfer)',
  'সমন্বয় (Adjustment)',
];

export function CashflowLedgerView({
  transactions,
  profile,
  language,
  onOpenAddTransactionModal,
  onEditTransaction,
  onDeleteTransaction,
  onImportTransactions,
}: CashflowLedgerViewProps) {
  const t = DICTIONARY[language];
  const isBangla = language === 'bn';

  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState<'all' | 'inflow' | 'outflow'>('all');
  const [filterMethod, setFilterMethod] = useState<string>('all');
  const [filterCategory, setFilterCategory] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'date_desc' | 'date_asc' | 'amount_desc' | 'amount_asc'>('date_desc');
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  // Modals state for details, edit, delete, and CSV import
  const [viewTx, setViewTx] = useState<Transaction | null>(null);
  const [editTx, setEditTx] = useState<Transaction | null>(null);
  const [deleteTxId, setDeleteTxId] = useState<string | null>(null);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [toastFeedback, setToastFeedback] = useState<string | null>(null);

  // Auto-clear toast
  React.useEffect(() => {
    if (!toastFeedback) return;
    const timer = setTimeout(() => setToastFeedback(null), 3500);
    return () => clearTimeout(timer);
  }, [toastFeedback]);

  // Filter & sort logic
  const filteredTransactions = transactions.filter((tx) => {
    if (filterType !== 'all' && tx.type !== filterType) return false;
    if (filterMethod !== 'all' && tx.paymentMethod !== filterMethod) return false;
    if (filterCategory !== 'all' && tx.category !== filterCategory) return false;

    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      return (
        tx.description.toLowerCase().includes(q) ||
        tx.category.toLowerCase().includes(q) ||
        (tx.referenceNumber && tx.referenceNumber.toLowerCase().includes(q))
      );
    }
    return true;
  }).sort((a, b) => {
    if (sortBy === 'date_desc') return new Date(b.date).getTime() - new Date(a.date).getTime();
    if (sortBy === 'date_asc') return new Date(a.date).getTime() - new Date(b.date).getTime();
    if (sortBy === 'amount_desc') return b.amount - a.amount;
    if (sortBy === 'amount_asc') return a.amount - b.amount;
    return 0;
  });

  const totalPages = Math.ceil(filteredTransactions.length / itemsPerPage) || 1;
  const paginatedTransactions = filteredTransactions.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  // Export strictly filtered transactions with formula sanitization & UTF-8 BOM
  const handleExportFilteredCSV = () => {
    const filename = `SME-Finance-Copilot-Ledger-${profile.id}.csv`;
    downloadTransactionsCSV(filteredTransactions, filename);
    setToastFeedback(
      isBangla
        ? `${filteredTransactions.length}টি ফিল্টারকৃত লেনদেন সফলভাবে CSV ফাইলে ডাউনলোড হয়েছে (ফর্মুলা ইনজেকশন মুক্ত)।`
        : `Exported ${filteredTransactions.length} filtered transactions to CSV (formula injection sanitized).`
    );
  };

  const handleImportSuccess = (imported: Transaction[]) => {
    if (onImportTransactions) {
      onImportTransactions(imported);
    }
    setToastFeedback(
      isBangla
        ? `সফলভাবে ${imported.length}টি নতুন লেনদেন লেজারে যুক্ত হয়েছে!`
        : `Successfully imported ${imported.length} transactions into Cash Ledger!`
    );
  };

  const totalInflows = transactions
    .filter((tx) => tx.type === 'inflow')
    .reduce((sum, tx) => sum + tx.amount, 0);

  const totalOutflows = transactions
    .filter((tx) => tx.type === 'outflow')
    .reduce((sum, tx) => sum + tx.amount, 0);

  return (
    <div className="space-y-6">
      {/* Toast Feedback */}
      {toastFeedback && (
        <div className="fixed top-16 right-4 z-50 p-3 bg-teal-950 border border-teal-500 text-teal-200 text-xs font-semibold rounded-xl shadow-2xl flex items-center gap-2 animate-in fade-in slide-in-from-top-2">
          <CheckCircle2 className="w-4 h-4 text-teal-400" />
          <span>{toastFeedback}</span>
        </div>
      )}

      {/* Header */}
      <div className="p-5 rounded-xl bg-slate-900/60 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Receipt className="w-5 h-5 text-emerald-400" />
            <h2 className="text-lg font-bold text-white tracking-tight">
              {isBangla ? 'দৈনন্দিন ক্যাশ ফ্লো ও জাবেদা খাতা (Cash Ledger)' : 'Daily Cash Flow & General Ledger'}
            </h2>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            {isBangla
              ? 'নগদ ক্যাশ, বিকাশ, নগদ MFS ও ব্যাংক অ্যাকাউন্টের সকল লেনদেন নিখুঁতভাবে পরিচালনা করুন।'
              : 'Complete transaction management with multi-account support, filters, search, and CSV import/export.'}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          {/* Download Sample CSV */}
          <button
            onClick={() => downloadSampleCSVTemplate()}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-300 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg transition-colors"
            title={isBangla ? 'নমুনা CSV টেমপ্লেট ডাউনলোড' : 'Download Sample CSV Template'}
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-teal-400" />
            <span className="hidden sm:inline">{isBangla ? 'নমুনা টেমপ্লেট' : 'Sample CSV'}</span>
          </button>

          {/* Import CSV */}
          <button
            onClick={() => setIsImportModalOpen(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-300 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg transition-colors"
            title={isBangla ? 'CSV ফাইল থেকে লেনদেন ইমপোর্ট' : 'Import transactions from CSV'}
          >
            <UploadCloud className="w-3.5 h-3.5 text-teal-400" />
            <span>{isBangla ? 'CSV ইমপোর্ট' : 'Import CSV'}</span>
          </button>

          {/* Export Filtered CSV */}
          <button
            onClick={handleExportFilteredCSV}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-300 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg transition-colors"
            title={isBangla ? 'ফিল্টারকৃত লেনদেন CSV এক্সপোর্ট' : 'Export filtered transactions'}
          >
            <Download className="w-3.5 h-3.5 text-teal-400" />
            <span>{isBangla ? 'CSV এক্সপোর্ট' : 'Export CSV'}</span>
            <span className="text-[10px] text-teal-300 font-mono font-bold">({filteredTransactions.length})</span>
          </button>

          {/* Record Entry */}
          <button
            onClick={onOpenAddTransactionModal}
            className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-slate-950 bg-teal-400 hover:bg-teal-300 rounded-lg transition-colors whitespace-nowrap shadow-sm"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5 font-tabular">
        <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800">
          <div className="text-xs text-slate-400 mb-1 flex items-center justify-between font-sans">
            <span>{isBangla ? 'মোট জমা (Inflows)' : 'Total Inflows'}</span>
            <span className="text-emerald-400 font-bold">+</span>
          </div>
          <div className="text-xl font-bold text-emerald-400">
            {formatTaka(totalInflows, language)}
          </div>
          <div className="text-[11px] text-slate-500 mt-1 font-sans">
            {isBangla ? 'বিক্রি ও মূলধন জমা' : 'Sales & Capital'}
          </div>
        </div>

        <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800">
          <div className="text-xs text-slate-400 mb-1 flex items-center justify-between font-sans">
            <span>{isBangla ? 'মোট খরচ (Outflows)' : 'Total Outflows'}</span>
            <span className="text-rose-400 font-bold">-</span>
          </div>
          <div className="text-xl font-bold text-rose-400">
            {formatTaka(totalOutflows, language)}
          </div>
          <div className="text-[11px] text-slate-500 mt-1 font-sans">
            {isBangla ? 'ক্রয় ও পরিচালন ব্যয়' : 'Purchases & Expenses'}
          </div>
        </div>

        <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800">
          <div className="text-xs text-slate-400 mb-1 flex items-center justify-between font-sans">
            <span>{isBangla ? 'হাতে নগদ ও ব্যাংক' : 'Total Liquid Balance'}</span>
            <Wallet className="w-3.5 h-3.5 text-cyan-400" />
          </div>
          <div className="text-xl font-bold text-white">
            {formatTaka(profile.cashInHand + profile.bkashBalance + profile.nagadBalance + profile.bankBalance, language)}
          </div>
          <div className="text-[11px] text-slate-500 mt-1 font-sans">
            {isBangla ? 'সকল ওয়ালেট মিলিয়ে' : 'Combined accounts'}
          </div>
        </div>

        <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800">
          <div className="text-xs text-slate-400 mb-1 flex items-center justify-between font-sans">
            <span>{isBangla ? 'মোট এন্ট্রি' : 'Total Entries'}</span>
            <Receipt className="w-3.5 h-3.5 text-slate-400" />
          </div>
          <div className="text-xl font-bold text-white">
            {transactions.length}
          </div>
          <div className="text-[11px] text-slate-500 mt-1 font-sans">
            {isBangla ? 'রেকর্ডকৃত লেনদেন' : 'Recorded records'}
          </div>
        </div>
      </div>

      {/* Ledger Table & Filters */}
      <div className="rounded-xl bg-slate-900/60 border border-slate-800 overflow-hidden font-tabular">
        <div className="p-4 border-b border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-3 font-sans">
          {/* Type filters */}
          <div className="flex items-center gap-1.5 p-1 bg-slate-950 rounded-lg border border-slate-800 text-xs font-medium">
            <button
              onClick={() => { setFilterType('all'); setCurrentPage(1); }}
              className={`px-3 py-1.5 rounded transition-colors ${
                filterType === 'all'
                  ? 'bg-slate-800 text-white font-semibold'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {isBangla ? 'সবগুলো' : 'All'}
            </button>
            <button
              onClick={() => { setFilterType('inflow'); setCurrentPage(1); }}
              className={`px-3 py-1.5 rounded transition-colors ${
                filterType === 'inflow'
                  ? 'bg-emerald-950/60 text-emerald-300 font-semibold'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {isBangla ? 'জমা (Inflow)' : 'Inflows'}
            </button>
            <button
              onClick={() => { setFilterType('outflow'); setCurrentPage(1); }}
              className={`px-3 py-1.5 rounded transition-colors ${
                filterType === 'outflow'
                  ? 'bg-rose-950/60 text-rose-300 font-semibold'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {isBangla ? 'খরচ (Outflow)' : 'Outflows'}
            </button>
          </div>

          {/* Payment Method, Category, Search, Sort */}
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={filterMethod}
              onChange={(e) => { setFilterMethod(e.target.value); setCurrentPage(1); }}
              className="px-2.5 py-1.5 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white"
            >
              <option value="all">{isBangla ? 'সকল মাধ্যম' : 'All Methods'}</option>
              <option value="cash">{t.paymentMethods.cash}</option>
              <option value="bkash_merchant">bKash Merchant</option>
              <option value="bkash_personal">bKash Personal</option>
              <option value="nagad">Nagad</option>
              <option value="bank">Bank</option>
              <option value="pos_card">POS Card</option>
            </select>

            <select
              value={filterCategory}
              onChange={(e) => { setFilterCategory(e.target.value); setCurrentPage(1); }}
              className="px-2.5 py-1.5 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white max-w-[160px] truncate"
            >
              <option value="all">{isBangla ? 'সকল ক্যাটাগরি' : 'All Categories'}</option>
              {CATEGORIES_ALL.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="px-2.5 py-1.5 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white"
            >
              <option value="date_desc">{isBangla ? 'তারিখ: নতুন আগে' : 'Date: Newest First'}</option>
              <option value="date_asc">{isBangla ? 'তারিখ: পুরানো আগে' : 'Date: Oldest First'}</option>
              <option value="amount_desc">{isBangla ? 'পরিমাণ: বেশি থেকে কম' : 'Amount: High to Low'}</option>
              <option value="amount_asc">{isBangla ? 'পরিমাণ: কম থেকে বেশি' : 'Amount: Low to High'}</option>
            </select>

            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-500" />
              <input
                type="text"
                placeholder={isBangla ? 'বিবরণ খুঁজুন...' : 'Search description...'}
                value={searchQuery}
                onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1); }}
                className="pl-8 pr-3 py-1.5 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-400 w-40 sm:w-48"
              />
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          {paginatedTransactions.length === 0 ? (
            <div className="p-12 text-center font-sans">
              <AlertCircle className="w-10 h-10 text-slate-600 mx-auto mb-3" />
              <h3 className="text-sm font-bold text-white">
                {isBangla ? 'কোনো লেনদেন পাওয়া যায়নি' : 'No transactions found'}
              </h3>
              <p className="text-xs text-slate-400 mt-1">
                {isBangla
                  ? 'আপনার সার্চ বা ফিল্টার পরিবর্তন করুন অথবা নতুন লেনদেন যুক্ত করুন।'
                  : 'Try adjusting your search query or filters, or record a new entry.'}
              </p>
              <button
                onClick={onOpenAddTransactionModal}
                className="mt-4 px-4 py-2 text-xs font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 rounded-lg transition-colors inline-flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{isBangla ? 'প্রথম লেনদেন রেকর্ড করুন' : 'Record First Transaction'}</span>
              </button>
            </div>
          ) : (
            <table className="w-full text-left text-xs text-slate-300">
              <thead className="bg-slate-950/80 text-slate-400 border-b border-slate-800 uppercase text-[11px] tracking-wider font-semibold font-sans">
                <tr>
                  <th className="py-2.5 px-3">{isBangla ? 'তারিখ' : 'Date'}</th>
                  <th className="py-2.5 px-3">{isBangla ? 'বিবরণ' : 'Description'}</th>
                  <th className="py-2.5 px-3">{isBangla ? 'ক্যাটাগরি' : 'Category'}</th>
                  <th className="py-2.5 px-3">{isBangla ? 'মাধ্যম' : 'Method'}</th>
                  <th className="py-2.5 px-3 text-center">{isBangla ? 'ধরন' : 'Type'}</th>
                  <th className="py-2.5 px-3 text-right">{isBangla ? 'টাকার পরিমাণ' : 'Amount'}</th>
                  <th className="py-2.5 px-3 text-center">{isBangla ? 'অ্যাকশন' : 'Actions'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 font-tabular">
                {paginatedTransactions.map((tx) => (
                  <tr key={tx.id} className="hover:bg-slate-800/40 transition-colors">
                    <td className="py-2.5 px-3 font-mono text-slate-400">{tx.date}</td>
                    <td className="py-2.5 px-3 font-medium text-white">
                      {tx.description}
                      {tx.referenceNumber && (
                        <span className="block text-[10px] text-slate-500 font-mono">
                          Ref: {tx.referenceNumber}
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-slate-400 font-sans truncate max-w-[180px]">{tx.category}</td>
                    <td className="py-2.5 px-3 font-sans">
                      <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 text-[11px]">
                        {t.paymentMethods[tx.paymentMethod as keyof typeof t.paymentMethods] || tx.paymentMethod}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-center font-sans">
                      <span
                        className={`text-[11px] px-2 py-0.5 rounded ${
                          tx.type === 'inflow'
                            ? 'bg-emerald-950/50 text-emerald-300 border border-emerald-800/40'
                            : 'bg-rose-950/50 text-rose-300 border border-rose-800/40'
                        }`}
                      >
                        {tx.type === 'inflow' ? (isBangla ? 'জমা' : 'Inflow') : (isBangla ? 'খরচ' : 'Outflow')}
                      </span>
                    </td>
                    <td
                      className={`py-2.5 px-3 text-right font-bold text-sm ${
                        tx.type === 'inflow' ? 'text-emerald-400' : 'text-slate-200'
                      }`}
                    >
                      {tx.type === 'inflow' ? '+' : '-'}{formatTaka(tx.amount, language)}
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      <div className="flex items-center justify-center gap-1">
                        <button
                          onClick={() => setViewTx(tx)}
                          title="View Details"
                          className="p-1 rounded text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => setEditTx(tx)}
                          title="Edit"
                          className="p-1 rounded text-slate-400 hover:text-emerald-400 hover:bg-slate-800 transition-colors"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => setDeleteTxId(tx.id)}
                          title="Delete"
                          className="p-1 rounded text-slate-400 hover:text-rose-400 hover:bg-slate-800 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* Pagination Footer */}
        {totalPages > 1 && (
          <div className="p-3.5 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400 font-sans">
            <div>
              {isBangla
                ? `পৃষ্ঠা ${currentPage} এর ${totalPages} (মোট ${filteredTransactions.length} টি লেনদেন)`
                : `Page ${currentPage} of ${totalPages} (${filteredTransactions.length} total entries)`}
            </div>
            <div className="flex items-center gap-2">
              <button
                disabled={currentPage === 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                className="px-3 py-1 bg-slate-950 border border-slate-800 rounded disabled:opacity-40 hover:text-white transition-colors"
              >
                {isBangla ? 'পূর্ববর্তী' : 'Previous'}
              </button>
              <button
                disabled={currentPage === totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                className="px-3 py-1 bg-slate-950 border border-slate-800 rounded disabled:opacity-40 hover:text-white transition-colors"
              >
                {isBangla ? 'পরবর্তী' : 'Next'}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Transaction Details Modal */}
      {viewTx && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-slate-900 border border-slate-800 shadow-2xl p-6 font-sans">
            <div className="flex items-center justify-between pb-4 border-b border-slate-800">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Receipt className="w-4 h-4 text-emerald-400" />
                <span>{isBangla ? 'লেনদেনের বিস্তারিত বিবরণ' : 'Transaction Details'}</span>
              </h3>
              <button onClick={() => setViewTx(null)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-4 space-y-3 font-tabular text-xs">
              <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 flex justify-between">
                <span className="text-slate-400">{isBangla ? 'লেনদেন আইডি' : 'Transaction ID'}</span>
                <span className="font-mono text-white">{viewTx.id}</span>
              </div>
              <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 flex justify-between">
                <span className="text-slate-400">{isBangla ? 'তারিখ' : 'Date'}</span>
                <span className="text-white">{viewTx.date}</span>
              </div>
              <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 flex justify-between">
                <span className="text-slate-400">{isBangla ? 'বিবরণ' : 'Description'}</span>
                <span className="font-semibold text-white text-right max-w-[200px]">{viewTx.description}</span>
              </div>
              <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 flex justify-between">
                <span className="text-slate-400">{isBangla ? 'ক্যাটাগরি' : 'Category'}</span>
                <span className="text-white text-right">{viewTx.category}</span>
              </div>
              <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 flex justify-between">
                <span className="text-slate-400">{isBangla ? 'লেনদেনের মাধ্যম' : 'Payment Method'}</span>
                <span className="text-cyan-300">{viewTx.paymentMethod}</span>
              </div>
              <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 flex justify-between">
                <span className="text-slate-400">{isBangla ? 'অ্যাকাউন্ট' : 'Account'}</span>
                <span className="text-purple-300">{viewTx.account || (viewTx.paymentMethod === 'cash' ? 'Cash Drawer' : viewTx.paymentMethod.includes('bkash') ? 'bKash MFS' : viewTx.paymentMethod === 'nagad' ? 'Nagad MFS' : 'Bank Account')}</span>
              </div>
              <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 flex justify-between">
                <span className="text-slate-400">{isBangla ? 'ধরন' : 'Type'}</span>
                <span className={viewTx.type === 'inflow' ? 'text-emerald-400 font-bold' : 'text-rose-400 font-bold'}>
                  {viewTx.type.toUpperCase()}
                </span>
              </div>
              <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 flex justify-between text-sm font-bold">
                <span className="text-slate-300">{isBangla ? 'পরিমাণ' : 'Amount'}</span>
                <span className={viewTx.type === 'inflow' ? 'text-emerald-400' : 'text-rose-400'}>
                  {viewTx.type === 'inflow' ? '+' : '-'}{formatTaka(viewTx.amount, language)}
                </span>
              </div>
              {viewTx.referenceNumber && (
                <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 flex justify-between font-mono">
                  <span className="text-slate-400">{isBangla ? 'রেফারেন্স / ভাউচার' : 'Reference / Voucher'}</span>
                  <span className="text-amber-300">{viewTx.referenceNumber}</span>
                </div>
              )}
            </div>

            <div className="mt-6 flex justify-end">
              <button
                onClick={() => setViewTx(null)}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold rounded-lg transition-colors"
              >
                {isBangla ? 'বন্ধ করুন' : 'Close'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Transaction Modal */}
      {editTx && (
        <EditTransactionModal
          transaction={editTx}
          language={language}
          onClose={() => setEditTx(null)}
          onSave={(updated) => {
            onEditTransaction(updated);
            setEditTx(null);
          }}
        />
      )}

      {/* Delete Confirmation Dialog */}
      {deleteTxId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl bg-slate-900 border border-slate-800 shadow-2xl p-6 font-sans text-center">
            <div className="w-12 h-12 rounded-full bg-rose-950/80 border border-rose-800 flex items-center justify-center mx-auto mb-3">
              <Trash2 className="w-6 h-6 text-rose-400" />
            </div>
            <h3 className="text-base font-bold text-white">
              {isBangla ? 'লেনদেন মুছে ফেলতে চান?' : 'Delete Transaction?'}
            </h3>
            <p className="text-xs text-slate-400 mt-1">
              {isBangla
                ? 'এই লেনদেন মুছে ফেললে অ্যাকাউন্ট ব্যালেন্স স্বয়ংক্রিয়ভাবে সামঞ্জস্য করা হবে।'
                : 'Deleting this entry will automatically revert its balance impact on your accounts.'}
            </p>
            <div className="mt-6 flex items-center justify-center gap-3">
              <button
                onClick={() => setDeleteTxId(null)}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold rounded-lg transition-colors"
              >
                {isBangla ? 'বাতিল' : 'Cancel'}
              </button>
              <button
                onClick={() => {
                  onDeleteTransaction(deleteTxId);
                  setDeleteTxId(null);
                }}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold rounded-lg transition-colors shadow-sm"
              >
                {isBangla ? 'হ্যাঁ, ডিলিট করুন' : 'Yes, Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CSV Import Modal */}
      <ModalCSVImport
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        existingTransactions={transactions}
        onImportTransactions={handleImportSuccess}
        language={language}
      />
    </div>
  );
}

interface EditTransactionModalProps {
  transaction: Transaction;
  language: Language;
  onClose: () => void;
  onSave: (tx: Transaction) => void;
}

function EditTransactionModal({ transaction, language, onClose, onSave }: EditTransactionModalProps) {
  const isBangla = language === 'bn';
  const t = DICTIONARY[language];

  const [description, setDescription] = useState(transaction.description);
  const [amount, setAmount] = useState(String(transaction.amount));
  const [type, setType] = useState<'inflow' | 'outflow'>(transaction.type);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(transaction.paymentMethod);
  const [category, setCategory] = useState<ExpenseCategory>(transaction.category);
  const [account, setAccount] = useState<string>(transaction.account || (transaction.paymentMethod === 'cash' ? 'Cash Drawer' : transaction.paymentMethod.includes('bkash') ? 'bKash Merchant' : transaction.paymentMethod === 'nagad' ? 'Nagad MFS' : 'Bank Account'));
  const [date, setDate] = useState(transaction.date);
  const [referenceNumber, setReferenceNumber] = useState(transaction.referenceNumber || '');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numAmount = parseFloat(amount);
    if (!description || isNaN(numAmount) || numAmount <= 0) return;

    onSave({
      ...transaction,
      description,
      amount: numAmount,
      type,
      paymentMethod,
      category,
      account,
      date,
      referenceNumber,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl bg-slate-900 border border-slate-800 shadow-2xl p-6 font-sans">
        <div className="flex items-center justify-between pb-4 border-b border-slate-800">
          <h3 className="text-base font-bold text-white">
            {isBangla ? 'লেনদেন সম্পাদনা করুন' : 'Edit Transaction'}
          </h3>
          <button onClick={onClose} className="text-slate-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div className="grid grid-cols-2 gap-2 bg-slate-950 p-1 rounded-lg border border-slate-800">
            <button
              type="button"
              onClick={() => setType('inflow')}
              className={`py-1.5 text-xs font-semibold rounded transition-colors ${
                type === 'inflow' ? 'bg-emerald-950/80 text-emerald-300 border border-emerald-800' : 'text-slate-400'
              }`}
            >
              {isBangla ? 'জমা (Inflow)' : 'Inflow'}
            </button>
            <button
              type="button"
              onClick={() => setType('outflow')}
              className={`py-1.5 text-xs font-semibold rounded transition-colors ${
                type === 'outflow' ? 'bg-rose-950/80 text-rose-300 border border-rose-800' : 'text-slate-400'
              }`}
            >
              {isBangla ? 'খরচ (Outflow)' : 'Outflow'}
            </button>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              {isBangla ? 'বিবরণ *' : 'Description *'}
            </label>
            <input
              type="text"
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm text-white focus:outline-none focus:border-emerald-400"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                {isBangla ? 'টাকার পরিমাণ (BDT) *' : 'Amount (BDT) *'}
              </label>
              <input
                type="number"
                required
                min="1"
                step="any"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm text-white font-tabular focus:outline-none focus:border-emerald-400"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                {isBangla ? 'তারিখ' : 'Date'}
              </label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm text-white focus:outline-none focus:border-emerald-400"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                {isBangla ? 'অ্যাকাউন্ট টাইপ' : 'Account'}
              </label>
              <select
                value={account}
                onChange={(e) => {
                  setAccount(e.target.value);
                  if (e.target.value === 'Cash Drawer') setPaymentMethod('cash');
                  else if (e.target.value === 'bKash Merchant') setPaymentMethod('bkash_merchant');
                  else if (e.target.value === 'Nagad MFS') setPaymentMethod('nagad');
                  else if (e.target.value === 'Bank Account') setPaymentMethod('bank');
                }}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white focus:outline-none focus:border-emerald-400"
              >
                <option value="Cash Drawer">{isBangla ? 'নগদ ক্যাশ ড্রয়ার' : 'Cash Drawer'}</option>
                <option value="bKash Merchant">{isBangla ? 'বিকাশ (MFS)' : 'bKash (MFS)'}</option>
                <option value="Nagad MFS">{isBangla ? 'নগদ (MFS)' : 'Nagad (MFS)'}</option>
                <option value="Bank Account">{isBangla ? 'ব্যাংক একাউন্ট (Bank)' : 'Bank Account'}</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                {isBangla ? 'লেনদেনের মাধ্যম' : 'Payment Method'}
              </label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white focus:outline-none focus:border-emerald-400"
              >
                <option value="cash">{t.paymentMethods.cash}</option>
                <option value="bkash_merchant">bKash Merchant</option>
                <option value="bkash_personal">bKash Personal</option>
                <option value="nagad">Nagad</option>
                <option value="rocket">Rocket</option>
                <option value="bank">Bank</option>
                <option value="pos_card">POS Card</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              {isBangla ? 'ক্যাটাগরি' : 'Category'}
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
              className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm text-white focus:outline-none focus:border-emerald-400"
            >
              {CATEGORIES_ALL.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              {isBangla ? 'রেফারেন্স / ভাউচার নম্বর' : 'Reference / Voucher No.'}
            </label>
            <input
              type="text"
              placeholder="e.g. INV-9021"
              value={referenceNumber}
              onChange={(e) => setReferenceNumber(e.target.value)}
              className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm text-white focus:outline-none focus:border-emerald-400"
            />
          </div>

          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-400 hover:text-white"
            >
              {isBangla ? 'বাতিল' : 'Cancel'}
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 rounded-lg transition-colors"
            >
              {isBangla ? 'সংরক্ষণ করুন' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
