'use client';

import React, { useState } from 'react';
import { Transaction, PaymentMethod, ExpenseCategory } from '@/lib/types';
import { Language, DICTIONARY } from '@/lib/i18n';
import { X, Plus, DollarSign } from 'lucide-react';

interface ModalAddTransactionProps {
  isOpen: boolean;
  language: Language;
  onClose: () => void;
  onAddTransaction: (transaction: Transaction) => void;
}

const TRANSACTION_TYPE_OPTIONS: {
  value: ExpenseCategory;
  labelEn: string;
  labelBn: string;
  flow: 'inflow' | 'outflow';
}[] = [
  { value: 'বিক্রি (Sales / Revenue)', labelEn: 'Sales Revenue', labelBn: 'বিক্রি (Sales Revenue)', flow: 'inflow' },
  { value: 'মালের ক্রয়মূল্য (COGS / Stock Purchase)', labelEn: 'Inventory / Stock Purchases', labelBn: 'মালের ক্রয়মূল্য (Inventory Purchases)', flow: 'outflow' },
  { value: 'কর্মচারীর বেতন (Staff Salary)', labelEn: 'Operating Expense - Staff Salary', labelBn: 'কর্মচারীর বেতন (Operating Expense)', flow: 'outflow' },
  { value: 'দোকান ভাড়া ও বিদ্যুৎ (Shop Rent & Electricity)', labelEn: 'Operating Expense - Rent & Utilities', labelBn: 'দোকান ভাড়া ও বিদ্যুৎ (Operating Expense)', flow: 'outflow' },
  { value: 'কুরিয়ার ও ডেলিভারি (Courier & Delivery)', labelEn: 'Operating Expense - Delivery & Logistics', labelBn: 'কুরিয়ার ও ডেলিভারি (Operating Expense)', flow: 'outflow' },
  { value: 'অন্যান্য খরচ (Miscellaneous)', labelEn: 'Operating Expense - Miscellaneous', labelBn: 'অন্যান্য খরচ (Operating Expense)', flow: 'outflow' },
  { value: 'মালিকের মূলধন বিনিয়োগ (Owner Contribution)', labelEn: 'Owner Contribution (Capital Inflow)', labelBn: 'মালিকের মূলধন বিনিয়োগ (Owner Contribution)', flow: 'inflow' },
  { value: 'মালিকের নগদ উত্তোলন (Owner Withdrawal)', labelEn: 'Owner Withdrawal (Drawings)', labelBn: 'মালিকের নগদ উত্তোলন (Owner Withdrawal)', flow: 'outflow' },
  { value: 'ঋণ গ্রহণ (Loan Disbursement)', labelEn: 'Loan Disbursement (Bank / MFI)', labelBn: 'ঋণ গ্রহণ (Loan Disbursement)', flow: 'inflow' },
  { value: 'ঋণ পরিশোধ (Loan Repayment)', labelEn: 'Loan Repayment / EMI', labelBn: 'ঋণ পরিশোধ (Loan Repayment)', flow: 'outflow' },
  { value: 'অ্যাকাউন্ট ট্রান্সফার (Account Transfer)', labelEn: 'Account Transfer', labelBn: 'অ্যাকাউন্ট ট্রান্সফার (Account Transfer)', flow: 'outflow' },
  { value: 'সমন্বয় (Adjustment)', labelEn: 'Adjustment / Reconciliation', labelBn: 'হিসাব সমন্বয় (Adjustment)', flow: 'outflow' },
];

export function ModalAddTransaction({
  isOpen,
  language,
  onClose,
  onAddTransaction,
}: ModalAddTransactionProps) {
  const isBangla = language === 'bn';
  const t = DICTIONARY[language];

  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [type, setType] = useState<'inflow' | 'outflow'>('inflow');
  const [category, setCategory] = useState<ExpenseCategory>('বিক্রি (Sales / Revenue)');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [account, setAccount] = useState('Cash Drawer');
  const [referenceNumber, setReferenceNumber] = useState('');
  const [date, setDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [errorMsg, setErrorMsg] = useState('');

  if (!isOpen) return null;

  const handleCategorySelect = (selectedCat: ExpenseCategory) => {
    setCategory(selectedCat);
    const item = TRANSACTION_TYPE_OPTIONS.find((opt) => opt.value === selectedCat);
    if (item) {
      setType(item.flow);
    }
  };

  const handleTypeToggle = (targetType: 'inflow' | 'outflow') => {
    setType(targetType);
    if (targetType === 'inflow') {
      setCategory('বিক্রি (Sales / Revenue)');
    } else {
      setCategory('মালের ক্রয়মূল্য (COGS / Stock Purchase)');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    const numAmount = parseFloat(amount);
    if (!description.trim()) {
      setErrorMsg(isBangla ? 'অনুগ্রহ করে লেনদেনের বিবরণ লিখুন।' : 'Please enter transaction description.');
      return;
    }
    if (isNaN(numAmount) || numAmount <= 0) {
      setErrorMsg(isBangla ? 'সঠিক টাকার পরিমাণ দিন (০ এর বেশি)।' : 'Please enter a valid positive amount.');
      return;
    }

    const newTx: Transaction = {
      id: `tx-${Date.now()}`,
      date,
      description: description.trim(),
      amount: numAmount,
      type,
      paymentMethod,
      category,
      account: account || (paymentMethod === 'cash' ? 'Cash' : paymentMethod.includes('bkash') ? 'bKash' : paymentMethod === 'nagad' ? 'Nagad' : 'Bank'),
      referenceNumber: referenceNumber.trim() || undefined,
      status: 'cleared',
    };

    onAddTransaction(newTx);
    onClose();
  };

  const filteredCategories = TRANSACTION_TYPE_OPTIONS.filter((c) => c.flow === type);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm overflow-y-auto">
      <div className="w-full max-w-lg rounded-2xl bg-slate-900 border border-slate-800 shadow-2xl p-6 font-sans my-8">
        <div className="flex items-center justify-between pb-4 border-b border-slate-800">
          <div>
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <Plus className="w-4 h-4 text-emerald-400" />
              <span>{isBangla ? 'নতুন লেনদেনের হিসাব যুক্ত করুন' : 'Record New Transaction'}</span>
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              {isBangla
                ? 'বিক্রি, পরিচালন ব্যয়, ঋণ, মালিকের মূলধন বা উত্তোলন নিখুঁতভাবে রেকর্ড করুন।'
                : 'Capture sales, operating expenses, inventory, owner equity, or loan flows.'}
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded text-slate-400 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {errorMsg && (
          <div className="mt-3 p-2.5 rounded-lg bg-rose-950/70 border border-rose-800/80 text-rose-300 text-xs">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {/* Flow Direction Toggle */}
          <div className="grid grid-cols-2 gap-2 bg-slate-950 p-1 rounded-lg border border-slate-800">
            <button
              type="button"
              onClick={() => handleTypeToggle('inflow')}
              className={`py-2 text-xs font-semibold rounded-md transition-colors ${
                type === 'inflow'
                  ? 'bg-emerald-950/80 text-emerald-300 border border-emerald-800/60 shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {isBangla ? 'জমা / আয় (Cash Inflow)' : 'Cash Inflow (Income / Capital)'}
            </button>
            <button
              type="button"
              onClick={() => handleTypeToggle('outflow')}
              className={`py-2 text-xs font-semibold rounded-md transition-colors ${
                type === 'outflow'
                  ? 'bg-rose-950/80 text-rose-300 border border-rose-800/60 shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {isBangla ? 'খরচ / প্রদেয় (Cash Outflow)' : 'Cash Outflow (Expense / Withdrawal)'}
            </button>
          </div>

          {/* Transaction Type / Category selector */}
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              {isBangla ? 'লেনদেনের ধরন ও ক্যাটাগরি *' : 'Transaction Type & Category *'}
            </label>
            <select
              value={category}
              onChange={(e) => handleCategorySelect(e.target.value as ExpenseCategory)}
              className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white focus:outline-none focus:border-emerald-400"
            >
              {filteredCategories.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {isBangla ? opt.labelBn : opt.labelEn}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              {isBangla ? 'লেনদেনের বিবরণ *' : 'Description *'}
            </label>
            <input
              type="text"
              required
              placeholder={
                type === 'inflow'
                  ? isBangla
                    ? 'যেমন: ক্যাশ কাউন্টারে সারাদিনের বিক্রি / নতুন মূলধন'
                    : 'e.g. Daily store sales / Owner capital injection'
                  : isBangla
                  ? 'যেমন: মিনিকেট চাল ৫০ বস্তা নগদ ক্রয় / কর্মচারীর বেতন'
                  : 'e.g. Stock purchase / Staff monthly salary'
              }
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
                placeholder="2500"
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

          {/* Account and Payment Method */}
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
                <option value="bkash_merchant">{t.paymentMethods.bkash_merchant}</option>
                <option value="bkash_personal">{t.paymentMethods.bkash_personal}</option>
                <option value="nagad">{t.paymentMethods.nagad}</option>
                <option value="rocket">{t.paymentMethods.rocket}</option>
                <option value="bank">{t.paymentMethods.bank}</option>
                <option value="pos_card">{t.paymentMethods.pos_card}</option>
              </select>
            </div>
          </div>

          {/* Reference / Voucher Number */}
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              {isBangla ? 'রেফারেন্স / ভাউচার / ট্রানজেকশন নম্বর (ঐচ্ছিক)' : 'Reference / Voucher No. (Optional)'}
            </label>
            <input
              type="text"
              placeholder={isBangla ? 'যেমন: INV-1029 / TrxID-98A72B' : 'e.g. INV-1029 / TrxID-98A72B'}
              value={referenceNumber}
              onChange={(e) => setReferenceNumber(e.target.value)}
              className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm text-white focus:outline-none focus:border-emerald-400 font-mono"
            />
          </div>

          <div className="pt-2 flex items-center justify-end gap-3 border-t border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-400 hover:text-white transition-colors"
            >
              {isBangla ? 'বাতিল' : 'Cancel'}
            </button>
            <button
              type="submit"
              className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 rounded-lg transition-colors shadow-sm"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{isBangla ? 'লেনদেন সংরক্ষণ করুন' : 'Save Transaction'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
