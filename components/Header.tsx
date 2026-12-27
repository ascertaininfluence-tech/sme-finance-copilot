'use client';

import React from 'react';
import { ShieldCheck, Sparkles, Globe } from 'lucide-react';
import { Language, DICTIONARY } from '@/lib/i18n';

interface HeaderProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  language: Language;
  onToggleLanguage: () => void;
  onRunAudit: () => void;
  isAuditing: boolean;
}

export function Header({
  activeTab,
  setActiveTab,
  language,
  onToggleLanguage,
  onRunAudit,
  isAuditing,
}: HeaderProps) {
  const t = DICTIONARY[language];

  return (
    <header className="sticky top-0 z-40 w-full border-b border-slate-800 bg-slate-950/95 backdrop-blur-md">
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-8 px-4 sm:px-6 py-3">
        {/* Zone 1: Single text element wordmark */}
        <div className="flex items-center gap-2.5 shrink-0">
          <div className="h-8 w-8 rounded-lg bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <span className="text-lg font-bold tracking-tight text-white whitespace-nowrap">
            {t.appName}
          </span>
        </div>

        {/* Zone 2: 4-5 concise single-line nav links */}
        <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-slate-400">
          <button
            onClick={() => setActiveTab('overview')}
            className={`transition-colors whitespace-nowrap ${
              activeTab === 'overview'
                ? 'text-white border-b-2 border-emerald-400 pb-0.5'
                : 'hover:text-slate-200'
            }`}
          >
            {t.tabs.overview}
          </button>
          <button
            onClick={() => setActiveTab('dues')}
            className={`transition-colors whitespace-nowrap ${
              activeTab === 'dues'
                ? 'text-white border-b-2 border-emerald-400 pb-0.5'
                : 'hover:text-slate-200'
            }`}
          >
            {t.tabs.dues}
          </button>
          <button
            onClick={() => setActiveTab('cashflow')}
            className={`transition-colors whitespace-nowrap ${
              activeTab === 'cashflow'
                ? 'text-white border-b-2 border-emerald-400 pb-0.5'
                : 'hover:text-slate-200'
            }`}
          >
            {t.tabs.cashflow}
          </button>
          <button
            onClick={() => setActiveTab('loan')}
            className={`transition-colors whitespace-nowrap ${
              activeTab === 'loan'
                ? 'text-white border-b-2 border-emerald-400 pb-0.5'
                : 'hover:text-slate-200'
            }`}
          >
            {t.tabs.loan}
          </button>
          <button
            onClick={() => setActiveTab('pnl')}
            className={`transition-colors whitespace-nowrap ${
              activeTab === 'pnl'
                ? 'text-white border-b-2 border-emerald-400 pb-0.5'
                : 'hover:text-slate-200'
            }`}
          >
            {t.tabs.pnl}
          </button>
          <button
            onClick={() => setActiveTab('copilot')}
            className={`transition-colors whitespace-nowrap flex items-center gap-1 ${
              activeTab === 'copilot'
                ? 'text-emerald-400 border-b-2 border-emerald-400 pb-0.5'
                : 'hover:text-slate-200'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
            {t.tabs.copilot}
          </button>
        </nav>

        {/* Zone 3: Language switch + 1 primary action */}
        <div className="flex items-center gap-2.5 shrink-0">
          {/* Bangla / English Language Toggle */}
          <button
            onClick={onToggleLanguage}
            className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-slate-300 bg-slate-900 hover:bg-slate-800 border border-slate-700 rounded-lg transition-colors whitespace-nowrap"
            title="Switch Language"
          >
            <Globe className="w-3.5 h-3.5 text-emerald-400" />
            <span>{language === 'bn' ? 'English' : 'বাংলা'}</span>
          </button>

          <button
            onClick={onRunAudit}
            disabled={isAuditing}
            className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{isAuditing ? 'অডিট হচ্ছে...' : t.actions.runAudit}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
