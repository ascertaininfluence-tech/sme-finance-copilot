'use client';

import React, { useState } from 'react';
import { Language, DICTIONARY } from '@/lib/i18n';
import { BusinessProfile } from '@/lib/types';
import {
  Building2,
  Wallet,
  Globe,
  CheckCircle2,
  ArrowRight,
  ArrowLeft,
  Sparkles,
  ShieldAlert,
  HelpCircle,
  X,
  Target,
  DollarSign,
  MapPin,
  Briefcase,
} from 'lucide-react';
import { PRESETS } from '@/lib/presets';

interface OnboardingWizardProps {
  isOpen: boolean;
  onComplete: (data: {
    profile: BusinessProfile;
    language: Language;
    isDemo: boolean;
    presetKey?: string;
    goals?: string[];
  }) => void;
  onClose?: () => void;
  initialLanguage: Language;
}

export function OnboardingWizard({
  isOpen,
  onComplete,
  onClose,
  initialLanguage,
}: OnboardingWizardProps) {
  const [step, setStep] = useState<number>(1);
  const [language, setLanguage] = useState<Language>(initialLanguage);
  const isBn = language === 'bn';

  // Mode: 'custom' or 'demo'
  const [mode, setMode] = useState<'custom' | 'demo'>('custom');
  const [selectedDemoKey, setSelectedDemoKey] = useState<string>('bhai_bhai_store');

  // Form State
  const [name, setName] = useState('');
  const [nameBn, setNameBn] = useState('');
  const [industry, setIndustry] = useState('Retail & Grocery');
  const [industryBn, setIndustryBn] = useState('মুদি ও খুচরা ব্যবসা');
  const [location, setLocation] = useState('Dhaka, Bangladesh');
  
  // Financials
  const [cashInHand, setCashInHand] = useState('25000');
  const [bkashBalance, setBkashBalance] = useState('15000');
  const [nagadBalance, setNagadBalance] = useState('10000');
  const [bankBalance, setBankBalance] = useState('150000');
  
  const [monthlyRevenue, setMonthlyRevenue] = useState('350000');
  const [operatingExpenses, setOperatingExpenses] = useState('280000');
  
  // Optional / Loans & Goals
  const [existingLoanAmount, setExistingLoanAmount] = useState('0');
  const [monthlyEMI, setMonthlyEMI] = useState('0');
  const [selectedGoals, setSelectedGoals] = useState<string[]>([
    isBn ? 'বাকির খাতা থেকে বকেয়া আদায়' : 'Recover overdue customer dues (Bakir Khata)',
    isBn ? 'নগদ ক্যাশ ফ্লো রানওয়ে রক্ষা করা' : 'Protect 30-day cash flow runway',
  ]);

  const [errors, setErrors] = useState<Record<string, string>>({});

  if (!isOpen) return null;

  const validateStep = (currentStep: number): boolean => {
    const newErrors: Record<string, string> = {};
    if (currentStep === 2) {
      if (!name.trim() && !nameBn.trim()) {
        newErrors.name = isBn ? 'দোকানের নাম আবশ্যক' : 'Business name is required';
      }
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleNext = () => {
    if (mode === 'demo') {
      // If demo mode, finish immediately with selected preset
      const demoData = PRESETS[selectedDemoKey] || PRESETS.bhai_bhai_store;
      onComplete({
        profile: demoData.profile,
        language,
        isDemo: true,
        presetKey: selectedDemoKey,
      });
      return;
    }

    if (!validateStep(step)) return;
    if (step < 4) {
      setStep(step + 1);
    } else {
      // Complete custom setup
      const cash = parseFloat(cashInHand) || 0;
      const bkash = parseFloat(bkashBalance) || 0;
      const nagad = parseFloat(nagadBalance) || 0;
      const bank = parseFloat(bankBalance) || 0;
      const totalCash = cash + bkash + nagad + bank;
      const rev = parseFloat(monthlyRevenue) || 300000;
      const burn = parseFloat(operatingExpenses) || 220000;
      const netProfit = rev - burn;
      const netMargin = rev > 0 ? Number(((netProfit / rev) * 100).toFixed(1)) : 10;
      const runway = burn > 0 ? Number((totalCash / burn).toFixed(1)) : 3;

      const cleanName = name.trim() || nameBn.trim() || 'My SME Business';
      const cleanNameBn = nameBn.trim() || name.trim() || 'আমার ব্যবসা প্রতিষ্ঠান';

      const newProfile: BusinessProfile = {
        id: `biz_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name: cleanName,
        nameBn: cleanNameBn,
        industry: industry,
        industryBn: industryBn,
        location: location,
        currency: 'BDT',
        currencySymbol: '৳',
        currentCashBalance: totalCash,
        cashInHand: cash,
        bkashBalance: bkash,
        nagadBalance: nagad,
        bankBalance: bank,
        monthlyRevenueAverage: rev,
        monthlyBurnRate: burn,
        targetReserveMonths: 2,
        dailySalesAverage: Math.round(rev / 30),
      };

      onComplete({
        profile: newProfile,
        language,
        isDemo: false,
        goals: selectedGoals,
      });
    }
  };

  const handlePrev = () => {
    if (step > 1) setStep(step - 1);
  };

  const toggleGoal = (goal: string) => {
    if (selectedGoals.includes(goal)) {
      setSelectedGoals(selectedGoals.filter((g) => g !== goal));
    } else {
      setSelectedGoals([...selectedGoals, goal]);
    }
  };

  const goalOptions = isBn
    ? [
        'বাকির খাতা থেকে বকেয়া আদায়',
        'নগদ ক্যাশ ফ্লো রানওয়ে রক্ষা করা',
        'ব্যাংক বা এনজিও ঋণের যোগ্য প্রস্তুতি',
        'বিকাশ ও MFS ক্যাশআউট চার্জ কমানো',
        'মাসিক লাভ ও খরচ মনিটরিং',
      ]
    : [
        'Recover overdue customer dues (Bakir Khata)',
        'Protect 30-day cash flow runway',
        'Prepare bank loan eligibility dossier',
        'Optimize MFS cashout and payment fees',
        'Improve monthly profit margins',
      ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4 overflow-y-auto">
      <div className="relative w-full max-w-2xl rounded-3xl bg-[#09101D] border border-[#1E3A5F]/70 shadow-2xl overflow-hidden flex flex-col">
        {/* Top Header Bar */}
        <div className="px-6 py-4 bg-[#0C1527] border-b border-[#15233E] flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-teal-500/20 border border-teal-500/30 flex items-center justify-center text-teal-400 font-bold">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white tracking-tight">
                {isBn ? 'এসএমই ফাইন্যান্স কো-পাইলট অনবোর্ডিং' : 'SME Finance Copilot Onboarding'}
              </h2>
              <p className="text-[11px] text-slate-400">
                {isBn ? `ধাপ ${step} / ৪ — আপনার ব্যবসার আর্থিক ভিত্তি তৈরি করুন` : `Step ${step} of 4 — Set up your financial profile`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setLanguage(isBn ? 'en' : 'bn')}
              className="px-2.5 py-1 rounded-lg bg-[#15233E] text-xs font-medium text-teal-300 hover:bg-[#1E3A5F] transition flex items-center gap-1.5"
            >
              <Globe className="w-3.5 h-3.5" />
              <span>{isBn ? 'English' : 'বাংলা'}</span>
            </button>
            {onClose && (
              <button
                onClick={onClose}
                className="w-8 h-8 rounded-lg bg-[#15233E] text-slate-400 hover:text-white flex items-center justify-center transition"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Progress Bar */}
        <div className="w-full bg-[#15233E] h-1.5">
          <div
            className="bg-teal-500 h-1.5 transition-all duration-300"
            style={{ width: `${(step / 4) * 100}%` }}
          />
        </div>

        {/* Body Content */}
        <div className="p-6 space-y-6 flex-1 overflow-y-auto max-h-[70vh]">
          {/* STEP 1: Welcome & Mode Selection */}
          {step === 1 && (
            <div className="space-y-6">
              <div className="text-center space-y-2">
                <h3 className="text-xl font-extrabold text-white">
                  {isBn ? 'স্বাগতম! আপনার ব্যবসার আর্থিক সঙ্গী' : 'Welcome to SME Finance Copilot'}
                </h3>
                <p className="text-xs text-slate-300 max-w-md mx-auto leading-relaxed">
                  {isBn
                    ? 'বাংলাদেশের ছোট ও মাঝারি ব্যবসায়ী (SME) এবং খুচরা দোকানদারদের জন্য ক্যাশ ফ্লো, বাকির খাতা ও লাভ-ক্ষতি হিসাব রাখার স্মার্ট সহকারী।'
                    : 'The dedicated AI virtual CFO and financial manager designed specifically for Bangladesh SMEs and retail shop owners.'}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div
                  onClick={() => setMode('custom')}
                  className={`p-5 rounded-2xl border cursor-pointer transition flex flex-col justify-between ${
                    mode === 'custom'
                      ? 'bg-teal-500/10 border-teal-500/50 shadow-lg shadow-teal-500/10'
                      : 'bg-[#0C1527] border-[#1E3A5F]/50 hover:border-slate-600'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <div className="w-10 h-10 rounded-xl bg-teal-500/20 text-teal-400 flex items-center justify-center">
                        <Building2 className="w-5 h-5" />
                      </div>
                      {mode === 'custom' && <CheckCircle2 className="w-5 h-5 text-teal-400" />}
                    </div>
                    <h4 className="text-sm font-bold text-white mb-1">
                      {isBn ? 'আমার নিজের ব্যবসা সেটআপ করব' : 'Set Up My Own Business'}
                    </h4>
                    <p className="text-[11px] text-slate-400 leading-relaxed">
                      {isBn
                        ? 'আপনার দোকানের আসল নাম, ক্যাশ ব্যালেন্স ও মাসিক আয়-ব্যয় ইনপুট দিয়ে কাস্টম প্রোফাইল তৈরি করুন।'
                        : 'Enter your actual business name, liquid balances, and revenue figures.'}
                    </p>
                  </div>
                  <span className="mt-4 text-[11px] font-semibold text-teal-300 flex items-center gap-1">
                    <span>{isBn ? 'বাস্তব ডাটা ব্যবহার করুন' : 'Real User Data'}</span>
                    <ArrowRight className="w-3 h-3" />
                  </span>
                </div>

                <div
                  onClick={() => setMode('demo')}
                  className={`p-5 rounded-2xl border cursor-pointer transition flex flex-col justify-between ${
                    mode === 'demo'
                      ? 'bg-blue-500/10 border-blue-500/50 shadow-lg shadow-blue-500/10'
                      : 'bg-[#0C1527] border-[#1E3A5F]/50 hover:border-slate-600'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <div className="w-10 h-10 rounded-xl bg-blue-500/20 text-blue-400 flex items-center justify-center">
                        <Sparkles className="w-5 h-5" />
                      </div>
                      {mode === 'demo' && <CheckCircle2 className="w-5 h-5 text-blue-400" />}
                    </div>
                    <h4 className="text-sm font-bold text-white mb-1">
                      {isBn ? 'ডেমো মোড (নমুনা ডাটা দিয়ে দেখুন)' : 'Demo Mode (Explore Sample Data)'}
                    </h4>
                    <p className="text-[11px] text-slate-400 leading-relaxed">
                      {isBn
                        ? 'নমুনা মুদি দোকান বা বুটিক শপের প্রাক-লোড করা বাকির খাতা ও লেনদেন দিয়ে তাৎক্ষণিকভাবে অ্যাপটি পরীক্ষা করুন।'
                        : 'Explore instantly with pre-loaded fictional SME accounts, Bakir Khata, and transactions.'}
                    </p>
                  </div>
                  <span className="mt-4 text-[11px] font-semibold text-blue-300 flex items-center gap-1">
                    <span>{isBn ? 'নমুনা ডাটা (Demo Data)' : 'Interactive Demo'}</span>
                    <ArrowRight className="w-3 h-3" />
                  </span>
                </div>
              </div>

              {mode === 'demo' && (
                <div className="p-4 rounded-xl bg-blue-500/10 border border-blue-500/30 space-y-3">
                  <p className="text-xs text-blue-300 font-medium flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded bg-blue-500/20 text-blue-200 text-[10px] font-bold">
                      {isBn ? 'ডেমো ইন্ডিকেটর' : 'Demo Badge'}
                    </span>
                    {isBn ? 'নিচের ডেমো ব্যবসাগুলোর একটি বেছে নিন:' : 'Choose a fictional sample business:'}
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => setSelectedDemoKey('bhai_bhai_store')}
                      className={`p-3 rounded-lg border text-left transition flex items-center justify-between ${
                        selectedDemoKey === 'bhai_bhai_store'
                          ? 'bg-blue-600/20 border-blue-500 text-white font-semibold'
                          : 'bg-[#09101D] border-[#1E3A5F] text-slate-300'
                      }`}
                    >
                      <div>
                        <div>ভাই ভাই স্টোর (মুদি দোকান)</div>
                        <div className="text-[10px] text-slate-400">Dhaka • Retail Groceries</div>
                      </div>
                      {selectedDemoKey === 'bhai_bhai_store' && <CheckCircle2 className="w-4 h-4 text-blue-400" />}
                    </button>

                    <button
                      type="button"
                      onClick={() => setSelectedDemoKey('nokshi_fashion')}
                      className={`p-3 rounded-lg border text-left transition flex items-center justify-between ${
                        selectedDemoKey === 'nokshi_fashion'
                          ? 'bg-blue-600/20 border-blue-500 text-white font-semibold'
                          : 'bg-[#09101D] border-[#1E3A5F] text-slate-300'
                      }`}
                    >
                      <div>
                        <div>নকশী ফ্যাশন (F-Commerce)</div>
                        <div className="text-[10px] text-slate-400">Dhaka • Apparel</div>
                      </div>
                      {selectedDemoKey === 'nokshi_fashion' && <CheckCircle2 className="w-4 h-4 text-blue-400" />}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* STEP 2: Business Identity (If Custom Mode) */}
          {step === 2 && mode === 'custom' && (
            <div className="space-y-4">
              <div className="space-y-1">
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-teal-400" />
                  <span>{isBn ? 'আপনার ব্যবসার নাম ও বিবরণ' : 'Business Identity & Category'}</span>
                </h3>
                <p className="text-xs text-slate-400">
                  {isBn ? 'আপনার দোকানের নাম এবং ব্যবসার ধরণ উল্লেখ করুন (ঐচ্ছিক ক্ষেত্রগুলো ফাঁকা রাখতে পারেন)।' : 'Provide your shop or enterprise name and industry.'}
                </p>
              </div>

              <div className="space-y-3 text-xs">
                <div>
                  <label className="block text-slate-300 font-medium mb-1">
                    {isBn ? 'ব্যবসার নাম (ইংরেজি বা বাংলা) *' : 'Business Name *'}
                  </label>
                  <input
                    type="text"
                    placeholder={isBn ? 'যেমন: ভাই ভাই এন্টারপ্রাইজ' : 'e.g., Dhaka Variety Store'}
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);
                      if (errors.name) setErrors({});
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#15233E] border border-[#1E3A5F] text-white placeholder-slate-500 focus:outline-none focus:border-teal-500"
                  />
                  {errors.name && <p className="text-[11px] text-rose-400 mt-1">{errors.name}</p>}
                </div>

                <div>
                  <label className="block text-slate-300 font-medium mb-1">
                    {isBn ? 'দোকানের নাম (বাংলায়)' : 'Business Name in Bangla'}
                  </label>
                  <input
                    type="text"
                    placeholder="যেমন: ভাই ভাই স্টোর"
                    value={nameBn}
                    onChange={(e) => {
                      setNameBn(e.target.value);
                      if (errors.name) setErrors({});
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#15233E] border border-[#1E3A5F] text-white placeholder-slate-500 focus:outline-none focus:border-teal-500"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-300 font-medium mb-1">
                      {isBn ? 'ব্যবসার ক্যাটাগরি' : 'Business Category'}
                    </label>
                    <select
                      value={industry}
                      onChange={(e) => {
                        setIndustry(e.target.value);
                        if (e.target.value.includes('Grocery')) setIndustryBn('মুদি ও খুচরা ব্যবসা');
                        else if (e.target.value.includes('F-Commerce')) setIndustryBn('অনলাইন এফ-কমার্স');
                        else if (e.target.value.includes('Apparel')) setIndustryBn('পোশাক ও বুটিক');
                        else if (e.target.value.includes('Restaurant')) setIndustryBn('রেস্তোরাঁ ও খাদ্য');
                        else setIndustryBn('পাইকারি ও ট্রেডিং');
                      }}
                      className="w-full px-3 py-2.5 rounded-xl bg-[#15233E] border border-[#1E3A5F] text-white focus:outline-none focus:border-teal-500"
                    >
                      <option value="Retail & Grocery">Retail & Grocery (মুদি ও খুচরা দোকান)</option>
                      <option value="F-Commerce & Online">F-Commerce & Online (অনলাইন ব্যবসা)</option>
                      <option value="Apparel & Boutique">Apparel & Boutique (পোশাক ও বুটিক)</option>
                      <option value="Restaurant & Food">Restaurant & Food (রেস্তোরাঁ ও খাবার)</option>
                      <option value="Wholesale & Trade">Wholesale & Trade (পাইকারি ব্যবসা)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-slate-300 font-medium mb-1">
                      {isBn ? 'বাংলাদেশের অবস্থান / শহর' : 'Location in Bangladesh'}
                    </label>
                    <input
                      type="text"
                      placeholder="e.g., Karwan Bazar, Dhaka"
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#15233E] border border-[#1E3A5F] text-white placeholder-slate-500 focus:outline-none focus:border-teal-500"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* STEP 3: Opening Cash & Balances */}
          {step === 3 && mode === 'custom' && (
            <div className="space-y-4">
              <div className="space-y-1">
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <Wallet className="w-4 h-4 text-teal-400" />
                  <span>{isBn ? 'প্রাথমিক নগদ ও ব্যাংক ব্যালেন্স' : 'Opening Cash & Liquid Balances'}</span>
                </h3>
                <p className="text-xs text-slate-400">
                  {isBn ? 'আপনার ক্যাশ ড্রয়ার, বিকাশ/নগদ অ্যাকাউন্ট এবং ব্যাংক জমার প্রাথমিক পরিমাণ লিখুন (টাকায়)।' : 'Enter your current liquid funds in cash, MFS accounts, and bank reserves.'}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block text-slate-300 font-medium mb-1">
                    {isBn ? 'হাতে নগদ (Cash in Hand)' : 'Cash in Hand'}
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-2.5 text-teal-400 font-bold">৳</span>
                    <input
                      type="number"
                      value={cashInHand}
                      onChange={(e) => setCashInHand(e.target.value)}
                      className="w-full pl-8 pr-3 py-2.5 rounded-xl bg-[#15233E] border border-[#1E3A5F] text-white focus:outline-none focus:border-teal-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-slate-300 font-medium mb-1">
                    {isBn ? 'বিকাশ পার্সোনাল/মার্চেন্ট' : 'bKash Balance'}
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-2.5 text-teal-400 font-bold">৳</span>
                    <input
                      type="number"
                      value={bkashBalance}
                      onChange={(e) => setBkashBalance(e.target.value)}
                      className="w-full pl-8 pr-3 py-2.5 rounded-xl bg-[#15233E] border border-[#1E3A5F] text-white focus:outline-none focus:border-teal-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-slate-300 font-medium mb-1">
                    {isBn ? 'নগদ / রকেট (Other MFS)' : 'Nagad / Rocket Balance'}
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-2.5 text-teal-400 font-bold">৳</span>
                    <input
                      type="number"
                      value={nagadBalance}
                      onChange={(e) => setNagadBalance(e.target.value)}
                      className="w-full pl-8 pr-3 py-2.5 rounded-xl bg-[#15233E] border border-[#1E3A5F] text-white focus:outline-none focus:border-teal-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-slate-300 font-medium mb-1">
                    {isBn ? 'ব্যাংক অ্যাকাউন্ট ব্যালেন্স' : 'Bank Account Balance'}
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-2.5 text-teal-400 font-bold">৳</span>
                    <input
                      type="number"
                      value={bankBalance}
                      onChange={(e) => setBankBalance(e.target.value)}
                      className="w-full pl-8 pr-3 py-2.5 rounded-xl bg-[#15233E] border border-[#1E3A5F] text-white focus:outline-none focus:border-teal-500"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* STEP 4: Revenue, Expenses & Business Goals */}
          {step === 4 && mode === 'custom' && (
            <div className="space-y-4">
              <div className="space-y-1">
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <Target className="w-4 h-4 text-teal-400" />
                  <span>{isBn ? 'মাসিক আয়-ব্যয় এবং ব্যবসার লক্ষ্য' : 'Monthly Financials & Goals'}</span>
                </h3>
                <p className="text-xs text-slate-400">
                  {isBn ? 'আপনার আনুমানিক মাসিক বিক্রি ও খরচ এবং প্রধান লক্ষ্যগুলো নির্বাচন করুন।' : 'Set monthly revenue, operating expenses, and priority goals.'}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block text-slate-300 font-medium mb-1">
                    {isBn ? 'আনুমানিক মাসিক বিক্রি (Monthly Revenue)' : 'Estimated Monthly Revenue'}
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-2.5 text-teal-400 font-bold">৳</span>
                    <input
                      type="number"
                      value={monthlyRevenue}
                      onChange={(e) => setMonthlyRevenue(e.target.value)}
                      className="w-full pl-8 pr-3 py-2.5 rounded-xl bg-[#15233E] border border-[#1E3A5F] text-white focus:outline-none focus:border-teal-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-slate-300 font-medium mb-1">
                    {isBn ? 'মাসিক পরিচালন খরচ (Operating Expenses / Burn)' : 'Monthly Burn Rate'}
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-2.5 text-teal-400 font-bold">৳</span>
                    <input
                      type="number"
                      value={operatingExpenses}
                      onChange={(e) => setOperatingExpenses(e.target.value)}
                      className="w-full pl-8 pr-3 py-2.5 rounded-xl bg-[#15233E] border border-[#1E3A5F] text-white focus:outline-none focus:border-teal-500"
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-2 pt-2">
                <label className="block text-slate-300 font-medium text-xs">
                  {isBn ? 'আপনার ব্যবসার প্রধান লক্ষ্যসমূহ (একাধিক নির্বাচন করুন)' : 'Select Your Key Business Goals'}
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  {goalOptions.map((goal, idx) => {
                    const isSelected = selectedGoals.includes(goal);
                    return (
                      <div
                        key={idx}
                        onClick={() => toggleGoal(goal)}
                        className={`p-2.5 rounded-xl border cursor-pointer transition flex items-center justify-between ${
                          isSelected
                            ? 'bg-teal-500/15 border-teal-500 text-white font-medium'
                            : 'bg-[#15233E] border-[#1E3A5F] text-slate-300 hover:border-slate-600'
                        }`}
                      >
                        <span>{goal}</span>
                        {isSelected && <CheckCircle2 className="w-4 h-4 text-teal-400 shrink-0" />}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* If demo mode and step > 1, jump directly or show message */}
          {mode === 'demo' && step > 1 && (
            <div className="text-center py-6 space-y-4">
              <p className="text-sm text-slate-300">
                {isBn ? 'আপনি ডেমো মোড বেছে নিয়েছেন। নিচের বোতামে ক্লিক করে তাৎক্ষণিকভাবে ডেমো ড্যাশবোর্ডে প্রবেশ করুন।' : 'You selected Demo Mode. Click finish to explore the pre-loaded dashboard.'}
              </p>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 bg-[#0C1527] border-t border-[#15233E] flex items-center justify-between">
          {step > 1 && mode === 'custom' ? (
            <button
              onClick={handlePrev}
              className="px-4 py-2 rounded-xl bg-[#15233E] text-slate-300 hover:text-white hover:bg-[#1E3A5F] text-xs font-semibold transition flex items-center gap-1.5"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>{isBn ? 'পূর্ববর্তী' : 'Back'}</span>
            </button>
          ) : (
            <div />
          )}

          <button
            onClick={handleNext}
            className="px-6 py-2.5 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 text-xs font-bold transition flex items-center gap-2 shadow-lg shadow-teal-500/20"
          >
            <span>
              {mode === 'demo' || step === 4
                ? isBn
                  ? 'শুরু করুন (Get Started)'
                  : 'Complete & Launch'
                : isBn
                ? 'পরবর্তী (Next)'
                : 'Next Step'}
            </span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
