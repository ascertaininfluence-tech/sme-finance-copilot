'use client';

import React, { useState } from 'react';
import { CustomerDue, PaymentMethod } from '@/lib/types';
import { Language } from '@/lib/i18n';
import { X, Plus, FileText, Calendar, DollarSign, Layers } from 'lucide-react';

interface ModalAddDueProps {
  isOpen: boolean;
  language: Language;
  defaultCreditTermsDays?: number;
  onClose: () => void;
  onAddDue: (due: CustomerDue) => void;
}

function getDefaultDueDateIso(days: number): string {
  const safeDays = Math.max(1, Math.round(days || 14));
  return new Date(Date.now() + safeDays * 86400000).toISOString().split('T')[0];
}

export function ModalAddDue({
  isOpen,
  language,
  defaultCreditTermsDays = 14,
  onClose,
  onAddDue,
}: ModalAddDueProps) {
  const isBangla = language === 'bn';

  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');
  const [amount, setAmount] = useState('');
  const [initialPaid, setInitialPaid] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [dueDate, setDueDate] = useState(() => getDefaultDueDateIso(defaultCreditTermsDays));
  const [itemsDescription, setItemsDescription] = useState('');
  const [notes, setNotes] = useState('');

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numAmount = parseFloat(amount);
    if (!customerName || isNaN(numAmount) || numAmount <= 0) return;

    const numPaid = parseFloat(initialPaid) || 0;
    const todayStr = new Date().toISOString().split('T')[0];

    let diffDays = 0;
    if (dueDate) {
      const due = new Date(dueDate);
      const today = new Date(todayStr);
      diffDays = Math.round((today.getTime() - due.getTime()) / (1000 * 60 * 60 * 24));
    }

    const isFullyPaid = numPaid >= numAmount;
    const isPartial = numPaid > 0 && numPaid < numAmount;
    const status: 'unpaid' | 'partial' | 'paid' = isFullyPaid ? 'paid' : isPartial ? 'partial' : 'unpaid';

    const newDue: CustomerDue = {
      id: `due-${Date.now()}`,
      invoiceNumber: invoiceNumber.trim() || `INV-${Date.now().toString().slice(-5)}`,
      customerName: customerName.trim(),
      phone: phone.trim() || '01XXXXXXXXX',
      customerAddress: customerAddress.trim() || undefined,
      amountDue: numAmount,
      paidAmount: Math.min(numAmount, numPaid),
      dateGiven: todayStr,
      dueDate: dueDate || getDefaultDueDateIso(defaultCreditTermsDays),
      daysOverdue: Math.max(0, diffDays),
      status,
      itemsDescription: itemsDescription.trim() || (isBangla ? 'সাধারণ পণ্যসামগ্রী' : 'General Merchandise'),
      notes: notes.trim() || undefined,
      reminderSentCount: 0,
      riskRating: diffDays > 30 ? 'HIGH' : diffDays > 0 ? 'MEDIUM' : 'LOW',
      paymentHistory: numPaid > 0 ? [
        {
          id: `pay-${Date.now()}`,
          date: todayStr,
          amount: numPaid,
          paymentMethod,
          receiptNumber: `MR-${Date.now().toString().slice(-5)}`,
          notes: isBangla ? 'চালানের সময় প্রাথমিক জমা' : 'Down payment at invoicing',
        }
      ] : [],
    };

    onAddDue(newDue);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm overflow-y-auto">
      <div className="w-full max-w-lg rounded-2xl bg-slate-900 border border-slate-800 shadow-2xl p-6 my-6">
        <div className="flex items-center justify-between pb-4 border-b border-slate-800">
          <div className="flex items-center gap-2">
            <FileText className="w-5 h-5 text-teal-400" />
            <div>
              <h2 className="text-base font-bold text-white">
                {isBangla ? 'নতুন ইনভয়েস ও বাকির চালান তৈরি করুন' : 'Create New Invoice & Credit Receivable'}
              </h2>
              <p className="text-xs text-slate-400">
                {isBangla ? 'গ্রাহকের বাকির হিসাব ও ইনভয়েস তৈরি' : 'Record customer invoice, due date & initial collection'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded text-slate-400 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4 text-xs font-sans">
          {/* Invoice # and Due Date */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-slate-300 mb-1">
                {isBangla ? 'ইনভয়েস / চালান নং' : 'Invoice Number'}
              </label>
              <input
                type="text"
                value={invoiceNumber}
                onChange={(e) => setInvoiceNumber(e.target.value)}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white font-mono focus:outline-none focus:border-teal-400"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-300 mb-1">
                {isBangla ? 'পরিশোধের শেষ তারিখ (Due Date) *' : 'Payment Due Date *'}
              </label>
              <input
                type="date"
                required
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white focus:outline-none focus:border-teal-400"
              />
            </div>
          </div>

          {/* Customer Details */}
          <div>
            <label className="block font-medium text-slate-300 mb-1">
              {isBangla ? 'গ্রাহকের নাম (Customer Profile Name) *' : 'Customer Name *'}
            </label>
            <input
              type="text"
              required
              placeholder={isBangla ? 'যেমন: করিম সাহেব (বাড়িওয়ালা)' : 'e.g. Karim Ahmed'}
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm text-white focus:outline-none focus:border-teal-400"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-slate-300 mb-1">
                {isBangla ? 'মোবাইল নম্বর *' : 'Phone Number *'}
              </label>
              <input
                type="text"
                required
                placeholder="017XXXXXXXX"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white font-mono focus:outline-none focus:border-teal-400"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-300 mb-1">
                {isBangla ? 'ঠিকানা / এলাকা (ঐচ্ছিক)' : 'Customer Location (Optional)'}
              </label>
              <input
                type="text"
                placeholder={isBangla ? 'মিরপুর-১০, ঢাকা' : 'Mirpur-10, Dhaka'}
                value={customerAddress}
                onChange={(e) => setCustomerAddress(e.target.value)}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white focus:outline-none focus:border-teal-400"
              />
            </div>
          </div>

          {/* Financials: Invoice Total & Initial Paid */}
          <div className="grid grid-cols-2 gap-3 p-3 rounded-xl bg-slate-950/70 border border-slate-800">
            <div>
              <label className="block font-semibold text-slate-200 mb-1">
                {isBangla ? 'মোট ইনভয়েস মূল্য (টাকা) *' : 'Total Invoice Amount (BDT) *'}
              </label>
              <input
                type="number"
                required
                min="1"
                step="any"
                placeholder="12500"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-sm text-white font-bold font-tabular focus:outline-none focus:border-teal-400"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-300 mb-1">
                {isBangla ? 'অগ্রিম/নগদ জমা (যদি থাকে)' : 'Down Payment Paid (If Any)'}
              </label>
              <input
                type="number"
                min="0"
                step="any"
                placeholder="0"
                value={initialPaid}
                onChange={(e) => setInitialPaid(e.target.value)}
                className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-sm text-emerald-400 font-bold font-tabular focus:outline-none focus:border-teal-400"
              />
            </div>
          </div>

          {parseFloat(initialPaid) > 0 && (
            <div>
              <label className="block font-medium text-slate-300 mb-1">
                {isBangla ? 'অগ্রিম জমার মাধ্যম' : 'Down Payment Method'}
              </label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white focus:outline-none focus:border-teal-400"
              >
                <option value="cash">{isBangla ? 'নগদ ক্যাশ (Cash Drawer)' : 'Cash'}</option>
                <option value="bkash_merchant">{isBangla ? 'বিকাশ মার্চেন্ট (bKash Merchant)' : 'bKash Merchant'}</option>
                <option value="nagad">{isBangla ? 'নগদ (Nagad)' : 'Nagad'}</option>
                <option value="bank">{isBangla ? 'ব্যাংক ট্রান্সফার (Bank Deposit)' : 'Bank Transfer'}</option>
              </select>
            </div>
          )}

          {/* Items Description */}
          <div>
            <label className="block font-medium text-slate-300 mb-1">
              {isBangla ? 'পণ্যের বিবরণ / আইটেম লিস্ট' : 'Itemized Merchandise Description'}
            </label>
            <input
              type="text"
              placeholder={isBangla ? 'যেমন: চাল ৫০ কেজি, সয়াবিন তেল ৫ লিটার' : 'e.g. Miniket Rice 50kg, Soybean Oil 5L'}
              value={itemsDescription}
              onChange={(e) => setItemsDescription(e.target.value)}
              className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white focus:outline-none focus:border-teal-400"
            />
          </div>

          {/* Notes */}
          <div>
            <label className="block font-medium text-slate-300 mb-1">
              {isBangla ? 'বিশেষ নোট ও বাকির শর্তাবলী' : 'Notes & Credit Terms'}
            </label>
            <textarea
              rows={2}
              placeholder={isBangla ? 'যেমন: আগামী মাসের শুরুতে সম্পূর্ণ বকেয়া পরিশোধ করবেন' : 'e.g. Promised clearance at month start'}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white focus:outline-none focus:border-teal-400"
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
              className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-950 bg-teal-400 hover:bg-teal-300 rounded-lg transition-colors shadow-sm"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{isBangla ? 'ইনভয়েস সংরক্ষণ করুন' : 'Save Invoice'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
