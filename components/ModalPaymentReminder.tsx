'use client';

import React, { useState } from 'react';
import { CustomerDue, BusinessProfile } from '@/lib/types';
import { generateBakirKhataReminder } from '@/lib/finance-engine';
import { Language, formatTaka } from '@/lib/i18n';
import { X, Copy, Check, MessageSquare, Send } from 'lucide-react';

interface ModalPaymentReminderProps {
  customer: CustomerDue | null;
  profile: BusinessProfile;
  language: Language;
  isOpen: boolean;
  onClose: () => void;
}

export function ModalPaymentReminder({
  customer,
  profile,
  language,
  isOpen,
  onClose,
}: ModalPaymentReminderProps) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [draftLang, setDraftLang] = useState<'bn' | 'en'>(language === 'bn' ? 'bn' : 'en');

  if (!isOpen || !customer) return null;

  const contactNumber = profile.bkashNumber || profile.phone;
  const reminders = generateBakirKhataReminder(
    customer,
    profile.nameBn || profile.name,
    contactNumber
  );
  const remaining = customer.amountDue - (customer.paidAmount || 0);

  const copyText = (key: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const getCleanPhone = (phone: string) => {
    const digits = phone.replace(/\D/g, '');
    if (digits.startsWith('0')) {
      return `88${digits}`;
    }
    return digits;
  };

  const openWhatsApp = (msg: string) => {
    const cleanPhone = getCleanPhone(customer.phone);
    const url = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(msg)}`;
    window.open(url, '_blank');
  };

  const activePolite = draftLang === 'bn' ? reminders.polite : reminders.politeEn;
  const activeRegular = draftLang === 'bn' ? reminders.regular : reminders.regularEn;
  const activeUrgent = draftLang === 'bn' ? reminders.urgent : reminders.urgentEn;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
      <div className="w-full max-w-2xl max-h-[90vh] rounded-2xl bg-slate-900 border border-slate-800 shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-400">
              <MessageSquare className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white">
                {language === 'bn' ? 'বাকির তাগাদা বার্তা ড্রাফট' : 'Payment Reminder Notice Draft'}
              </h2>
              <p className="text-xs text-slate-400">
                {language === 'bn' ? 'গ্রাহক' : 'Customer'}: {customer.customerName} ({customer.phone}) · {language === 'bn' ? 'বকেয়া' : 'Due'}: {formatTaka(remaining, language)}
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

        {/* Language Tabs & Advisory */}
        <div className="px-6 pt-3 pb-1 border-b border-slate-800/60 bg-slate-950/40 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex items-center gap-1 p-1 bg-slate-950 rounded-lg border border-slate-800 text-xs font-medium">
            <button
              onClick={() => setDraftLang('bn')}
              className={`px-3 py-1 rounded transition-colors ${
                draftLang === 'bn'
                  ? 'bg-emerald-500/20 text-emerald-300 font-semibold border border-emerald-500/30'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              বাংলা ড্রাফট (Bangla)
            </button>
            <button
              onClick={() => setDraftLang('en')}
              className={`px-3 py-1 rounded transition-colors ${
                draftLang === 'en'
                  ? 'bg-emerald-500/20 text-emerald-300 font-semibold border border-emerald-500/30'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              English Draft
            </button>
          </div>

          <span className="text-[11px] text-amber-400/90 font-medium bg-amber-950/40 border border-amber-800/40 px-2.5 py-1 rounded">
            {language === 'bn'
              ? 'বার্তা স্বয়ংক্রিয়ভাবে পাঠানো হয় না (কপি করে যাচাই করে পাঠান)'
              : 'Messages are draft-only (not sent automatically)'}
          </span>
        </div>

        {/* Content body with 3 Tiers of Courteous Reminders */}
        <div className="p-6 overflow-y-auto space-y-5 flex-1">
          {/* Tier 1: Polite & Courteous */}
          <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-emerald-400">
                {draftLang === 'bn' ? '১. ভদ্র ও নিয়মিত তাগাদা (Polite & Courteous)' : '1. Courteous & Gentle Reminder'}
              </span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => copyText('polite', activePolite)}
                  className="flex items-center gap-1 px-2.5 py-1 text-xs text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 rounded transition-colors"
                >
                  {copiedKey === 'polite' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedKey === 'polite' ? (language === 'bn' ? 'কপি হয়েছে' : 'Copied') : (language === 'bn' ? 'কপি করুন' : 'Copy')}</span>
                </button>
                <button
                  onClick={() => openWhatsApp(activePolite)}
                  className="flex items-center gap-1 px-2.5 py-1 text-xs text-slate-950 font-semibold bg-emerald-400 hover:bg-emerald-300 rounded transition-colors"
                >
                  <Send className="w-3 h-3" />
                  <span>WhatsApp</span>
                </button>
              </div>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed bg-slate-900/60 p-3 rounded-lg border border-slate-800/80">
              {activePolite}
            </p>
          </div>

          {/* Tier 2: Regular Business Notice */}
          <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-amber-400">
                {draftLang === 'bn' ? '২. মেয়াদোত্তীর্ণ তাগাদা (Follow-up for Overdue Credit)' : '2. Overdue Credit Notice'}
              </span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => copyText('regular', activeRegular)}
                  className="flex items-center gap-1 px-2.5 py-1 text-xs text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 rounded transition-colors"
                >
                  {copiedKey === 'regular' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedKey === 'regular' ? (language === 'bn' ? 'কপি হয়েছে' : 'Copied') : (language === 'bn' ? 'কপি করুন' : 'Copy')}</span>
                </button>
                <button
                  onClick={() => openWhatsApp(activeRegular)}
                  className="flex items-center gap-1 px-2.5 py-1 text-xs text-slate-950 font-semibold bg-emerald-400 hover:bg-emerald-300 rounded transition-colors"
                >
                  <Send className="w-3 h-3" />
                  <span>WhatsApp</span>
                </button>
              </div>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed bg-slate-900/60 p-3 rounded-lg border border-slate-800/80">
              {activeRegular}
            </p>
          </div>

          {/* Tier 3: Urgent Final Notice */}
          <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-rose-400">
                {draftLang === 'bn' ? '৩. জরুরি চূড়ান্ত তাগাদা (Urgent Final Notice)' : '3. Urgent Settlement Request'}
              </span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => copyText('urgent', activeUrgent)}
                  className="flex items-center gap-1 px-2.5 py-1 text-xs text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 rounded transition-colors"
                >
                  {copiedKey === 'urgent' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedKey === 'urgent' ? (language === 'bn' ? 'কপি হয়েছে' : 'Copied') : (language === 'bn' ? 'কপি করুন' : 'Copy')}</span>
                </button>
                <button
                  onClick={() => openWhatsApp(activeUrgent)}
                  className="flex items-center gap-1 px-2.5 py-1 text-xs text-slate-950 font-semibold bg-emerald-400 hover:bg-emerald-300 rounded transition-colors"
                >
                  <Send className="w-3 h-3" />
                  <span>WhatsApp</span>
                </button>
              </div>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed bg-slate-900/60 p-3 rounded-lg border border-slate-800/80">
              {activeUrgent}
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400 bg-slate-950/80">
          <span>{language === 'bn' ? 'প্রয়োজনে এডিট করে এসএমএস বা হোয়াটসঅ্যাপে পাঠান।' : 'Review and copy or send manually via SMS or WhatsApp.'}</span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 transition-colors"
          >
            {language === 'bn' ? 'বন্ধ করুন' : 'Close'}
          </button>
        </div>
      </div>
    </div>
  );
}
