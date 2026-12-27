'use client';

import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { CustomerDue, BusinessProfile, PaymentRecord } from '@/lib/types';
import { Language, formatTaka, formatDateBD } from '@/lib/i18n';
import { exportInvoiceOrReceiptToPDF, attemptPrintWithPdfFallback } from '@/lib/pdf-export';
import { Printer, X, Download, FileText, CheckCircle2 } from 'lucide-react';

interface ModalInvoiceReceiptProps {
  isOpen: boolean;
  mode: 'invoice' | 'receipt';
  customerDue: CustomerDue | null;
  paymentRecord?: PaymentRecord | null;
  profile: BusinessProfile;
  language: Language;
  onClose: () => void;
}

export function ModalInvoiceReceipt({
  isOpen,
  mode,
  customerDue,
  paymentRecord,
  profile,
  language,
  onClose,
}: ModalInvoiceReceiptProps) {
  const printRef = useRef<HTMLDivElement>(null);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [printFeedback, setPrintFeedback] = useState<string | null>(null);

  useEffect(() => {
    const cleanupPrintClass = () => {
      if (typeof document !== 'undefined') {
        document.body.classList.remove('printing-modal');
      }
    };
    if (typeof window !== 'undefined') {
      window.addEventListener('afterprint', cleanupPrintClass);
    }
    return () => {
      cleanupPrintClass();
      if (typeof window !== 'undefined') {
        window.removeEventListener('afterprint', cleanupPrintClass);
      }
    };
  }, []);

  if (!isOpen || !customerDue || typeof document === 'undefined') return null;

  const isBangla = language === 'bn';
  const remaining = Math.max(0, customerDue.amountDue - (customerDue.paidAmount || 0));
  const isPaid = customerDue.status === 'paid';

  const invoiceNumber = customerDue.invoiceNumber || `INV-${customerDue.id.replace('due-', '2026-')}`;
  const receiptNumber = paymentRecord?.receiptNumber || `MR-${customerDue.id.replace('due-', '2026-')}`;
  const receiptDate = paymentRecord?.date || customerDue.dateGiven || '2026-10-12';
  const receiptAmount = paymentRecord?.amount || customerDue.paidAmount || 0;
  const paymentMethodLabel = paymentRecord?.paymentMethod
    ? paymentRecord.paymentMethod.toUpperCase().replace('_', ' ')
    : 'CASH';

  const handleDownloadPdf = async () => {
    if (isExportingPdf) return '';
    setIsExportingPdf(true);
    try {
      const filename = await exportInvoiceOrReceiptToPDF({
        mode,
        customerDue,
        paymentRecord,
        profile,
        language,
      });
      setPrintFeedback(isBangla ? `PDF ডাউনলোড সম্পন্ন (${filename})` : `PDF downloaded (${filename})`);
      setTimeout(() => setPrintFeedback(null), 4000);
      return filename;
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handlePrint = async () => {
    setPrintFeedback(null);
    document.body.classList.add('printing-modal');
    try {
      const res = await attemptPrintWithPdfFallback(handleDownloadPdf);
      if (res.usedFallback) {
        setPrintFeedback(
          isBangla
            ? `প্রিভিউ ফ্রেমে প্রিন্ট সীমাবদ্ধ থাকায় প্রিন্ট-রেডি PDF ডাউনলোড হয়েছে (${res.filename})`
            : `Print restricted in preview — downloaded print-ready PDF (${res.filename})`
        );
        setTimeout(() => setPrintFeedback(null), 6000);
      }
    } finally {
      setTimeout(() => {
        document.body.classList.remove('printing-modal');
      }, 1000);
    }
  };

  const modalMarkup = (
    <div className="printable-modal-root fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-sm overflow-y-auto print:p-0 print:bg-white">
      {/* Printable Container */}
      <div className="w-full max-w-2xl bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl flex flex-col overflow-hidden max-h-[92vh] print:max-h-none print:h-auto print:border-none print:shadow-none print:rounded-none print:bg-white print:text-black">
        {/* Action Header (Hidden in Print) */}
        <div className="px-6 py-3.5 border-b border-slate-800 bg-[#0C1527] flex items-center justify-between print:hidden">
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-teal-400" />
            <span className="text-sm font-semibold text-white">
              {mode === 'invoice'
                ? isBangla ? 'চালান ইনভয়েস প্রিভিউ ও প্রিন্ট' : 'Invoice Preview & Print'
                : isBangla ? 'টাকা প্রাপ্তি রসিদ প্রিভিউ ও প্রিন্ট' : 'Money Receipt Preview & Print'}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={isExportingPdf}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-teal-400 hover:bg-teal-300 text-slate-950 text-xs font-semibold rounded-lg transition-colors shadow-sm disabled:opacity-60"
            >
              <Download className="w-3.5 h-3.5" />
              <span>
                {isExportingPdf
                  ? isBangla
                    ? 'তৈরি হচ্ছে...'
                    : 'Saving...'
                  : isBangla
                  ? 'PDF ডাউনলোড'
                  : 'Download PDF'}
              </span>
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-[#15233E] hover:bg-[#1E3A5F] text-slate-200 text-xs font-semibold rounded-lg border border-[#1E3A5F] transition-colors shadow-sm"
            >
              <Printer className="w-3.5 h-3.5 text-teal-400" />
              <span>{isBangla ? 'প্রিন্ট' : 'Print'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-white rounded-lg transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {printFeedback && (
          <div className="px-6 py-2 bg-teal-500/15 border-b border-teal-500/30 text-teal-200 text-xs font-medium flex items-center gap-2 print:hidden">
            <CheckCircle2 className="w-3.5 h-3.5 text-teal-400 shrink-0" />
            <span>{printFeedback}</span>
          </div>
        )}

        {/* Printable Paper Document Sheet */}
        <div className="p-6 sm:p-8 overflow-y-auto flex-1 bg-white text-slate-900 font-sans print:p-8 print:overflow-visible">
          <div ref={printRef} className="space-y-6">
            {/* Header / Brand */}
            <div className="border-b-2 border-slate-900 pb-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
              <div>
                <h1 className="text-2xl font-black text-slate-900 tracking-tight">
                  {profile.nameBn || profile.name}
                </h1>
                <p className="text-sm font-medium text-slate-600 mt-0.5">{profile.name}</p>
                <p className="text-xs text-slate-500 mt-1">
                  {profile.location} · {profile.industryBn || profile.industry}
                </p>
                <p className="text-xs text-slate-500 font-mono">
                  {isBangla ? 'যোগাযোগ / বিকাশ' : 'Helpline / MFS'}:{' '}
                  {profile.phone || profile.bkashNumber || '01700-000000'}
                  {profile.nagadNumber ? ` · Nagad: ${profile.nagadNumber}` : ''}
                </p>
                {(profile.binOrTin || profile.ownerName) && (
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {profile.ownerName ? `${isBangla ? 'স্বত্বাধিকারী' : 'Proprietor'}: ${profile.ownerName}` : ''}
                    {profile.ownerName && profile.binOrTin ? ' · ' : ''}
                    {profile.binOrTin ? `BIN/TIN: ${profile.binOrTin}` : ''}
                  </p>
                )}
              </div>

              <div className="sm:text-right">
                <span className="print-solid-dark inline-block px-3 py-1 bg-slate-900 text-white text-xs font-black uppercase tracking-widest rounded">
                  {mode === 'invoice'
                    ? (isBangla ? 'চালান / ইনভয়েস' : 'TAX INVOICE')
                    : (isBangla ? 'টাকা প্রাপ্তি রসিদ' : 'MONEY RECEIPT')}
                </span>
                <div className="mt-2 text-xs space-y-0.5 font-mono text-slate-700">
                  <p>
                    <span className="font-semibold">{mode === 'invoice' ? 'Invoice #:' : 'Receipt #:'}</span>{' '}
                    {mode === 'invoice' ? invoiceNumber : receiptNumber}
                  </p>
                  <p>
                    <span className="font-semibold">{isBangla ? 'তারিখ:' : 'Date:'}</span>{' '}
                    {formatDateBD(mode === 'invoice' ? customerDue.dateGiven : receiptDate, language)}
                  </p>
                  {mode === 'invoice' && (
                    <p>
                      <span className="font-semibold">{isBangla ? 'মেয়াদ:' : 'Due Date:'}</span>{' '}
                      {formatDateBD(customerDue.dueDate, language)}
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* Bill To & Customer Info */}
            <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 flex flex-col sm:flex-row justify-between gap-3 text-xs">
              <div>
                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                  {isBangla ? 'গ্রাহকের বিবরণ (Customer)' : 'Bill To Customer'}
                </span>
                <p className="font-bold text-sm text-slate-900">{customerDue.customerName}</p>
                <p className="text-slate-600 font-mono mt-0.5">{customerDue.phone}</p>
                {customerDue.customerAddress && (
                  <p className="text-slate-500 mt-0.5">{customerDue.customerAddress}</p>
                )}
              </div>

              <div className="sm:text-right">
                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                  {isBangla ? 'পেমেন্ট স্ট্যাটাস' : 'Payment Status'}
                </span>
                {isPaid ? (
                  <span className="inline-flex items-center gap-1 font-bold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded border border-emerald-200">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {isBangla ? 'সম্পূর্ণ পরিশোধিত' : 'PAID IN FULL'}
                  </span>
                ) : remaining < customerDue.amountDue ? (
                  <span className="font-bold text-amber-700 bg-amber-50 px-2.5 py-0.5 rounded border border-amber-200">
                    {isBangla ? 'আংশিক পরিশোধিত' : 'PARTIALLY PAID'}
                  </span>
                ) : (
                  <span className="font-bold text-rose-700 bg-rose-50 px-2.5 py-0.5 rounded border border-rose-200">
                    {isBangla ? 'বকেয়া' : 'UNPAID'}
                  </span>
                )}
              </div>
            </div>

            {/* Document Content - Invoice vs Receipt */}
            {mode === 'invoice' ? (
              <div className="space-y-4">
                <table className="w-full text-left text-xs border border-slate-200">
                  <thead className="bg-slate-100 text-slate-700 font-bold uppercase text-[11px] border-b border-slate-200">
                    <tr>
                      <th className="py-2.5 px-3">#</th>
                      <th className="py-2.5 px-3">{isBangla ? 'মালের বিবরণ' : 'Item Description'}</th>
                      <th className="py-2.5 px-3 text-center">{isBangla ? 'পরিমাণ' : 'Qty'}</th>
                      <th className="py-2.5 px-3 text-right">{isBangla ? 'দর' : 'Rate'}</th>
                      <th className="py-2.5 px-3 text-right">{isBangla ? 'মোট টাকা' : 'Total (BDT)'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 font-tabular">
                    {customerDue.items && customerDue.items.length > 0 ? (
                      customerDue.items.map((item, idx) => (
                        <tr key={item.id || idx}>
                          <td className="py-2.5 px-3 text-slate-500">{idx + 1}</td>
                          <td className="py-2.5 px-3 font-medium text-slate-900">{item.description}</td>
                          <td className="py-2.5 px-3 text-center font-mono">{item.quantity}</td>
                          <td className="py-2.5 px-3 text-right font-mono">{formatTaka(item.unitPrice, language)}</td>
                          <td className="py-2.5 px-3 text-right font-bold text-slate-900">
                            {formatTaka(item.total, language)}
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td className="py-3 px-3 text-slate-500">1</td>
                        <td className="py-3 px-3 font-medium text-slate-900">
                          {customerDue.itemsDescription || (isBangla ? 'সাধারণ পণ্যসামগ্রী' : 'General Merchandise')}
                        </td>
                        <td className="py-3 px-3 text-center font-mono">1</td>
                        <td className="py-3 px-3 text-right font-mono">{formatTaka(customerDue.amountDue, language)}</td>
                        <td className="py-3 px-3 text-right font-bold text-slate-900">
                          {formatTaka(customerDue.amountDue, language)}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>

                {/* Calculation summary */}
                <div className="flex justify-end font-tabular">
                  <div className="w-64 space-y-1.5 text-xs border-t border-slate-200 pt-3">
                    <div className="flex justify-between text-slate-600">
                      <span>{isBangla ? 'মোট ইনভয়েস মূল্য:' : 'Subtotal:'}</span>
                      <span className="font-semibold text-slate-900">{formatTaka(customerDue.amountDue, language)}</span>
                    </div>
                    <div className="flex justify-between text-slate-600">
                      <span>{isBangla ? 'পরিশোধিত টাকা:' : 'Amount Paid:'}</span>
                      <span className="font-semibold text-emerald-600">- {formatTaka(customerDue.paidAmount || 0, language)}</span>
                    </div>
                    <div className="flex justify-between text-sm font-bold text-slate-950 border-t-2 border-slate-900 pt-2">
                      <span>{isBangla ? 'অবশিষ্ট বকেয়া:' : 'Net Due Balance:'}</span>
                      <span className="text-rose-600">{formatTaka(remaining, language)}</span>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              /* Receipt Specific View */
              <div className="p-5 rounded-xl border border-slate-200 bg-slate-50/70 space-y-4">
                <div className="text-xs space-y-2 text-slate-800 leading-relaxed font-sans">
                  <p>
                    {isBangla ? 'শ্রদ্ধেয়' : 'Received with thanks from'}{' '}
                    <span className="font-bold underline text-slate-950">{customerDue.customerName}</span>{' '}
                    ({customerDue.phone}){' '}
                    {isBangla ? 'এর কাছ থেকে চালান নং' : 'on account of Invoice'}{' '}
                    <span className="font-mono font-semibold">{invoiceNumber}</span>{' '}
                    {isBangla ? 'বাবদ নগদ/অনলাইনে সর্বমোট' : 'the sum of'}
                  </p>
                  <div className="p-3 bg-white border border-slate-300 rounded-lg flex items-center justify-between font-tabular">
                    <span className="text-xs font-semibold text-slate-500">
                      {isBangla ? 'প্রাপ্ত টাকার পরিমাণ:' : 'Received Amount:'}
                    </span>
                    <span className="text-xl font-black text-emerald-700">
                      {formatTaka(receiptAmount, language)}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-3 text-xs pt-1">
                    <div>
                      <span className="font-semibold text-slate-500 block">{isBangla ? 'পেমেন্ট মাধ্যম:' : 'Payment Mode:'}</span>
                      <span className="font-bold text-slate-900">{paymentMethodLabel}</span>
                    </div>
                    <div>
                      <span className="font-semibold text-slate-500 block">{isBangla ? 'বর্তমান বকেয়া স্থিতি:' : 'Remaining Balance Due:'}</span>
                      <span className="font-bold text-rose-600">{formatTaka(remaining, language)}</span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Notes & Footer signature lines */}
            <div className="pt-6 border-t border-slate-200 grid grid-cols-2 gap-4 text-xs text-slate-500">
              <div>
                <p className="font-semibold text-slate-700 mb-0.5">{isBangla ? 'শর্তাবলী ও নির্দেশিকা:' : 'Terms & Remarks:'}</p>
                <p className="text-[11px] leading-relaxed">
                  {customerDue.notes ||
                    profile.invoiceFooterNote ||
                    (isBangla
                      ? 'বিক্রিত মাল ফেরত বা পরিবর্তনযোগ্য নয়। বাকি বিল সময়মতো পরিশোধ করে ব্যবসায়িক আস্থা বজায় রাখুন।'
                      : 'Thank you for your business. Please clear pending dues on or before the due date.')}
                </p>
              </div>

              <div className="flex flex-col items-end justify-end">
                <div className="w-36 border-t border-slate-900 text-center pt-1 font-semibold text-[11px] text-slate-800">
                  {isBangla ? 'কর্তৃপক্ষের স্বাক্ষর ও সিল' : 'Authorized Signatory'}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  return createPortal(modalMarkup, document.body);
}
