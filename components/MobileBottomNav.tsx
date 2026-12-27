'use client';

import React, { useState } from 'react';
import {
  LayoutDashboard,
  Receipt,
  BookOpen,
  Sparkles,
  Grid,
  X,
  TrendingUp,
  PieChart,
  Truck,
  Target,
  Scale,
  FileText,
  Bell,
  Settings,
  ChevronRight,
} from 'lucide-react';
import { Language, DICTIONARY } from '@/lib/i18n';

interface MobileBottomNavProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  language: Language;
}

export function MobileBottomNav({
  activeTab,
  setActiveTab,
  language,
}: MobileBottomNavProps) {
  const isBangla = language === 'bn';
  const t = DICTIONARY[language];

  const [isMoreMenuOpen, setIsMoreMenuOpen] = useState(false);

  // All 12 pages catalog for the mobile drawer
  const all12Pages = [
    { id: 'dashboard', aliases: ['overview'], label: t.tabs.dashboard, icon: LayoutDashboard, desc: isBangla ? 'আর্থিক পরিস্থিতি ও সারসংক্ষেপ' : 'Executive Overview' },
    { id: 'transactions', aliases: [], label: t.tabs.transactions, icon: Receipt, desc: isBangla ? 'দৈনন্দিন আয় ও খরচের খাতা' : 'Income & Expense Ledger' },
    { id: 'cashflow', aliases: [], label: t.tabs.cashflow, icon: TrendingUp, desc: isBangla ? 'ভবিষ্যৎ নগদ পূর্বাভাষ' : 'Weekly Liquidity Forecast' },
    { id: 'analytics', aliases: ['pnl'], label: t.tabs.analytics, icon: PieChart, desc: isBangla ? 'লাভ-ক্ষতি ও মার্জিন বিশ্লেষণ' : 'Profit Margins & Trends' },
    { id: 'receivables', aliases: ['dues'], label: t.tabs.receivables, icon: BookOpen, desc: isBangla ? 'বাকির খাতা ও তাগাদা' : 'Customer Dues & AR' },
    { id: 'payables', aliases: [], label: t.tabs.payables, icon: Truck, desc: isBangla ? 'মহাজন ও পাইকারি দেনা' : 'Supplier Bills & AP' },
    { id: 'budgets', aliases: [], label: t.tabs.budgets, icon: Target, desc: isBangla ? 'খাতভিত্তিক ব্যয়ের সীমা' : 'Monthly Limits' },
    { id: 'loan', aliases: [], label: t.tabs.loan, icon: Scale, desc: isBangla ? 'ব্যাংক ঋণ প্রস্তুতি ও ইএমআই' : 'Loan Readiness' },
    { id: 'copilot', aliases: [], label: t.tabs.copilot, icon: Sparkles, desc: isBangla ? 'ভার্চুয়াল সিএফও পরামর্শ' : 'Virtual CFO Advisor', highlight: true },
    { id: 'reports', aliases: [], label: t.tabs.reports, icon: FileText, desc: isBangla ? 'পিঅ্যান্ডএল ও ব্যালেন্স শিট' : 'Financial Statements' },
    { id: 'notifications', aliases: [], label: t.tabs.notifications, icon: Bell, desc: isBangla ? 'সতর্কবার্তা ও অনুস্মারক' : 'Alerts & Reminders' },
    { id: 'settings', aliases: [], label: t.tabs.settings, icon: Settings, desc: isBangla ? 'প্রোফাইল ও একাউন্ট' : 'Store Settings' },
  ];

  const isCurrentActive = (id: string, aliases: string[] = []) => {
    return activeTab === id || aliases.includes(activeTab);
  };

  const handleSelectTab = (id: string) => {
    setActiveTab(id);
    setIsMoreMenuOpen(false);
  };

  const mainBottomBar = [
    {
      id: 'dashboard',
      aliases: ['overview'],
      label: isBangla ? 'ড্যাশবোর্ড' : 'Home',
      icon: LayoutDashboard,
    },
    {
      id: 'transactions',
      aliases: [],
      label: isBangla ? 'লেনদেন' : 'Entries',
      icon: Receipt,
    },
    {
      id: 'receivables',
      aliases: ['dues'],
      label: isBangla ? 'বাকি' : 'Dues',
      icon: BookOpen,
    },
    {
      id: 'copilot',
      aliases: [],
      label: isBangla ? 'এআই' : 'Copilot',
      icon: Sparkles,
      highlight: true,
    },
  ];

  return (
    <>
      <nav
        aria-label="Mobile Navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#070D1E]/95 border-t border-[#15233E] backdrop-blur-md px-2 py-1 safe-area-bottom shadow-2xl font-sans"
      >
        <div className="flex items-center justify-around max-w-md mx-auto">
          {mainBottomBar.map((item) => {
            const Icon = item.icon;
            const isActive = isCurrentActive(item.id, item.aliases);

            return (
              <button
                key={item.id}
                onClick={() => handleSelectTab(item.id)}
                className={`flex flex-col items-center justify-center min-h-[44px] min-w-[54px] py-1 px-1 rounded-lg transition-colors whitespace-nowrap select-none ${
                  isActive
                    ? item.highlight
                      ? 'text-teal-300 font-bold'
                      : 'text-white font-bold bg-[#111D35]'
                    : item.highlight
                    ? 'text-teal-400 hover:text-teal-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <div className="relative">
                  <Icon className={`w-4 h-4 ${isActive && item.highlight ? 'text-teal-400' : ''}`} />
                  {item.highlight && !isActive && (
                    <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-teal-400" />
                  )}
                </div>
                <span className="text-[10px] mt-1 leading-none tracking-tight">
                  {item.label}
                </span>
              </button>
            );
          })}

          {/* 5th Button: More / Menu Sheet Trigger */}
          <button
            onClick={() => setIsMoreMenuOpen(true)}
            className={`flex flex-col items-center justify-center min-h-[44px] min-w-[54px] py-1 px-1 rounded-lg transition-colors whitespace-nowrap select-none ${
              isMoreMenuOpen ? 'text-teal-400 font-bold bg-[#111D35]' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Grid className="w-4 h-4" />
            <span className="text-[10px] mt-1 leading-none tracking-tight">
              {isBangla ? 'মেনু (১২)' : 'All (12)'}
            </span>
          </button>
        </div>
      </nav>

      {/* Mobile All 12 Pages Sheet Modal */}
      {isMoreMenuOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex flex-col justify-end bg-black/80 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="bg-[#091122] border-t border-[#1E3A5F] rounded-t-2xl max-h-[85vh] flex flex-col p-4 shadow-2xl font-sans">
            <div className="flex items-center justify-between pb-3 border-b border-[#15233E]">
              <div>
                <h3 className="text-sm font-bold text-white">
                  {isBangla ? 'সকল আর্থিক মডিউল ও পেইজ (১২টি)' : 'All 12 SME Finance Pages'}
                </h3>
                <p className="text-[11px] text-slate-400">
                  {isBangla ? 'যেকোনো পৃষ্ঠায় যেতে ক্লিক করুন' : 'Tap to navigate to any section'}
                </p>
              </div>
              <button
                onClick={() => setIsMoreMenuOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-[#132240]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="overflow-y-auto py-2 divide-y divide-[#15233E]/50">
              {all12Pages.map((page, idx) => {
                const Icon = page.icon;
                const isActive = isCurrentActive(page.id, page.aliases);

                return (
                  <button
                    key={page.id}
                    onClick={() => handleSelectTab(page.id)}
                    className={`w-full flex items-center justify-between p-2.5 rounded-xl text-left transition-colors ${
                      isActive
                        ? 'bg-[#111D35] text-white border-l-4 border-teal-400'
                        : 'text-slate-300 hover:bg-[#0C1527] hover:text-white'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className={`p-2 rounded-lg ${
                          isActive
                            ? 'bg-teal-500/20 text-teal-300'
                            : page.highlight
                            ? 'bg-teal-500/10 text-teal-400'
                            : 'bg-[#060B18] text-slate-400'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="text-xs font-bold text-white flex items-center gap-2">
                          <span>{idx + 1}. {page.label}</span>
                          {isActive && (
                            <span className="text-[9px] font-semibold px-1.5 py-0.2 rounded bg-teal-500/20 text-teal-300">
                              {isBangla ? 'বর্তমান' : 'Active'}
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5">{page.desc}</div>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-500" />
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
