'use client';

import React, { useState } from 'react';
import {
  Bell,
  Globe,
  Plus,
  Sparkles,
  ChevronRight,
  User,
  Shield,
  Download,
  RotateCcw,
  AlertTriangle,
  CheckCircle2,
  Database,
  Sun,
  Moon,
  FlaskConical,
} from 'lucide-react';
import { BusinessProfile } from '@/lib/types';
import { Language, DICTIONARY } from '@/lib/i18n';
import { getWorkspaceDataModeMeta } from '@/lib/db/auth-helper';

interface TopNavbarProps {
  activeTab: string;
  profile: BusinessProfile;
  language: Language;
  onToggleLanguage: () => void;
  resolvedTheme?: 'dark' | 'light';
  onToggleTheme?: () => void;
  onOpenNewTxModal: () => void;
  onRunAudit: () => void;
  isAuditing: boolean;
  onResetPreset: () => void;
  onExportLedger: () => void;
  overdueCount: number;
  onNavigateTab?: (tab: string) => void;
  onOpenDbModal?: () => void;
  selectedPresetKey?: string;
}

export function TopNavbar({
  activeTab,
  profile,
  language,
  onToggleLanguage,
  resolvedTheme = 'dark',
  onToggleTheme,
  onOpenNewTxModal,
  onRunAudit,
  isAuditing,
  onResetPreset,
  onExportLedger,
  overdueCount,
  onNavigateTab,
  onOpenDbModal,
  selectedPresetKey,
}: TopNavbarProps) {
  const t = DICTIONARY[language];
  const isBangla = language === 'bn';

  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);

  const workspaceMode = getWorkspaceDataModeMeta(selectedPresetKey || profile.id);

  // Tab title mapping for breadcrumbs
  const tabTitle = t.tabs[activeTab as keyof typeof t.tabs] || activeTab;

  return (
    <header className="sticky top-0 z-20 w-full bg-[#070D1E]/95 border-b border-[#15233E] backdrop-blur-md px-4 sm:px-6 py-3 font-sans select-none">
      <div className="flex items-center justify-between gap-4">
        {/* Left: Contextual Breadcrumb */}
        <div className="flex items-center gap-2 text-xs truncate">
          <span className="text-slate-500 font-medium">
            {isBangla ? 'ব্যবসা' : 'Business'}
          </span>
          <ChevronRight className="w-3.5 h-3.5 text-slate-600 shrink-0" />
          <span className="text-slate-300 font-medium truncate max-w-[140px] sm:max-w-xs">
            {isBangla ? profile.nameBn : profile.name}
          </span>
          {workspaceMode.isSimulatedDemo && (
            <span
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-amber-500/15 text-amber-300 border border-amber-500/35 whitespace-nowrap shrink-0"
              title={
                isBangla
                  ? 'এই প্রোফাইলের তথ্য সিমুলেটেড ডেমো ডেটা হিসেবে দেখানো হচ্ছে'
                  : 'This workspace displays simulated demo data for evaluation'
              }
            >
              <FlaskConical className="w-3 h-3 text-amber-400 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">
                {isBangla ? workspaceMode.badgeLabelBn : workspaceMode.badgeLabelEn}
              </span>
              <span className="sm:hidden">
                {isBangla ? workspaceMode.shortBadgeBn : 'Demo'}
              </span>
            </span>
          )}
          <ChevronRight className="w-3.5 h-3.5 text-slate-600 shrink-0 hidden sm:inline" />
          <span className="text-teal-400 font-bold hidden sm:inline truncate">
            {tabTitle}
          </span>
        </div>

        {/* Right: Actions, Notifications, Language, and Profile */}
        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          {/* Database Storage Button */}
          {onOpenDbModal && (
            <button
              onClick={onOpenDbModal}
              className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-slate-200 bg-[#0C1527] hover:bg-[#132240] border border-[#1E3A5F] rounded-lg transition-colors whitespace-nowrap shadow-sm"
              title={isBangla ? 'ডাটাবেজ স্টোরেজ ও ব্যাকএন্ড সংযোগ' : 'Database Storage & Backend Connection'}
            >
              <Database className="w-3.5 h-3.5 text-amber-400" />
              <span className="hidden sm:inline">{isBangla ? 'ডাটাবেজ' : 'Database'}</span>
              <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
            </button>
          )}

          {/* Quick Entry Button */}
          <button
            onClick={onOpenNewTxModal}
            className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-slate-200 bg-[#0C1527] hover:bg-[#132240] border border-[#1E3A5F] rounded-lg transition-colors whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5 text-teal-400" />
            <span className="hidden sm:inline">{isBangla ? 'লেনদেন' : 'Entry'}</span>
          </button>

          {/* AI Audit CTA */}
          <button
            onClick={onRunAudit}
            disabled={isAuditing}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-950 bg-teal-400 hover:bg-teal-300 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shadow-sm"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{isAuditing ? 'অডিট হচ্ছে...' : t.actions.runAudit}</span>
            <span className="sm:hidden">AI</span>
          </button>

          {/* Language Switcher */}
          <button
            onClick={onToggleLanguage}
            className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-300 bg-[#0C1527] hover:bg-[#132240] border border-[#1E3A5F] rounded-lg transition-colors"
            title={isBangla ? 'ভাষা পরিবর্তন করুন' : 'Toggle Language'}
          >
            <Globe className="w-3.5 h-3.5 text-teal-400" />
            <span className="text-[11px] font-semibold">{language === 'bn' ? 'EN' : 'বাংলা'}</span>
          </button>

          {/* Light / Dark Theme Quick Toggle */}
          {onToggleTheme && (
            <button
              type="button"
              onClick={onToggleTheme}
              className="flex items-center gap-1 px-2 py-1.5 text-xs font-medium text-slate-300 bg-[#0C1527] hover:bg-[#132240] border border-[#1E3A5F] rounded-lg transition-colors"
              title={
                resolvedTheme === 'light'
                  ? isBangla ? 'ডার্ক মোডে যান' : 'Switch to Dark Mode'
                  : isBangla ? 'লাইট মোডে যান' : 'Switch to Light Mode'
              }
              aria-label={resolvedTheme === 'light' ? 'Switch to Dark Mode' : 'Switch to Light Mode'}
            >
              {resolvedTheme === 'light' ? (
                <Moon className="w-3.5 h-3.5 text-teal-400" />
              ) : (
                <Sun className="w-3.5 h-3.5 text-amber-400" />
              )}
              <span className="hidden md:inline text-[11px] font-semibold">
                {resolvedTheme === 'light'
                  ? isBangla ? 'ডার্ক' : 'Dark'
                  : isBangla ? 'লাইট' : 'Light'}
              </span>
            </button>
          )}

          {/* Notification Bell with Dropdown */}
          <div className="relative">
            <button
              onClick={() => {
                setIsNotifOpen(!isNotifOpen);
                setIsProfileOpen(false);
              }}
              className="p-1.5 text-slate-400 hover:text-white bg-[#0C1527] hover:bg-[#132240] border border-[#1E3A5F] rounded-lg transition-colors relative"
              title="Notifications"
            >
              <Bell className="w-4 h-4" />
              {overdueCount > 0 && (
                <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-rose-500 border border-[#070D1E]" />
              )}
            </button>

            {isNotifOpen && (
              <div className="absolute right-0 mt-2 w-80 rounded-xl bg-[#091122] border border-[#1E3A5F] shadow-2xl z-50 p-3 space-y-2.5">
                <div className="flex items-center justify-between pb-2 border-b border-[#15233E]">
                  <span className="text-xs font-bold text-white">
                    {isBangla ? 'আর্থিক সতর্কতা ও নোটিফিকেশন' : 'Financial Notifications'}
                  </span>
                  <span className="text-[10px] text-teal-400 font-semibold bg-teal-500/10 px-1.5 py-0.5 rounded">
                    {isBangla ? 'লাইভ অ্যালার্ট' : 'Live'}
                  </span>
                </div>

                <div className="space-y-2 text-xs">
                  {overdueCount > 0 ? (
                    <div className="p-2.5 rounded-lg bg-rose-950/30 border border-rose-800/40 text-rose-200 flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                      <div>
                        <div className="font-bold text-white text-[11px]">
                          {isBangla ? 'বাকির খাতা মেয়াদোত্তীর্ণ!' : 'Overdue Customer Dues!'}
                        </div>
                        <p className="text-[11px] text-slate-300 mt-0.5">
                          {isBangla
                            ? `${overdueCount} জন গ্রাহকের বকেয়া পরিশোধের তারিখ পার হয়েছে। দ্রুত তাগাদা পাঠান।`
                            : `${overdueCount} customers have breached payment promises.`}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="p-2.5 rounded-lg bg-emerald-950/30 border border-emerald-800/40 text-emerald-200 flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span className="text-[11px]">
                        {isBangla ? 'কোনো মেয়াদোত্তীর্ণ বাকি নেই।' : 'No overdue accounts.'}
                      </span>
                    </div>
                  )}

                  <div className="p-2.5 rounded-lg bg-[#0C1527] border border-[#1E3A5F] text-slate-300">
                    <div className="font-semibold text-white text-[11px]">
                      {isBangla ? 'মহাজনের পাওনা পরিশোধের অনুস্মারক' : 'Wholesaler Debt Due'}
                    </div>
                    <p className="text-[10px] text-slate-400 mt-0.5">
                      {isBangla
                        ? 'আগামী সপ্তাহে চাল ও স্টকের পাওনা প্রদেয়। ক্যাশ ড্রয়ারে তহবিল রাখুন।'
                        : 'Wholesale inventory payments due next week.'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-1 border-t border-[#15233E]">
                  {onNavigateTab && (
                    <button
                      onClick={() => {
                        onNavigateTab('notifications');
                        setIsNotifOpen(false);
                      }}
                      className="text-[11px] text-teal-400 hover:text-teal-300 font-semibold"
                    >
                      {isBangla ? 'সব নোটিফিকেশন দেখুন →' : 'View All Notifications →'}
                    </button>
                  )}
                  <button
                    onClick={() => setIsNotifOpen(false)}
                    className="py-1 text-[11px] text-slate-400 hover:text-white ml-auto"
                  >
                    {isBangla ? 'বন্ধ করুন' : 'Dismiss'}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* User Profile / Store Avatar Dropdown */}
          <div className="relative">
            <button
              onClick={() => {
                setIsProfileOpen(!isProfileOpen);
                setIsNotifOpen(false);
              }}
              className="flex items-center gap-1.5 p-1 pl-2 text-xs font-semibold text-white bg-[#0C1527] hover:bg-[#132240] border border-[#1E3A5F] rounded-lg transition-colors"
            >
              <div className="w-5 h-5 rounded-full bg-teal-500/20 text-teal-300 flex items-center justify-center text-[10px] font-bold">
                {(profile.name || profile.nameBn || 'S').charAt(0)}
              </div>
              <span className="hidden md:inline max-w-[80px] truncate">
                {isBangla ? 'ম্যানেজার' : 'Owner'}
              </span>
            </button>

            {isProfileOpen && (
              <div className="absolute right-0 mt-2 w-64 rounded-xl bg-[#091122] border border-[#1E3A5F] shadow-2xl z-50 p-3 space-y-2.5">
                <div className="pb-2 border-b border-[#15233E]">
                  <div className="text-xs font-bold text-white truncate">
                    {isBangla ? profile.nameBn : profile.name}
                  </div>
                  <div className="text-[11px] text-slate-400 truncate">
                    {profile.ownerName ? `${profile.ownerName} · ` : ''}
                    {profile.location} · {profile.currency}
                  </div>
                  {workspaceMode.isSimulatedDemo && (
                    <span className="mt-1.5 inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-amber-500/15 text-amber-300 border border-amber-500/30">
                      <FlaskConical className="w-2.5 h-2.5 text-amber-400" aria-hidden="true" />
                      <span>{isBangla ? workspaceMode.badgeLabelBn : workspaceMode.badgeLabelEn}</span>
                    </span>
                  )}
                </div>

                <div className="space-y-1 text-xs">
                  {onOpenDbModal && (
                    <button
                      onClick={() => {
                        onOpenDbModal();
                        setIsProfileOpen(false);
                      }}
                      className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-slate-300 hover:bg-[#132240] hover:text-white text-left transition-colors"
                    >
                      <Database className="w-3.5 h-3.5 text-amber-400" />
                      <span>{isBangla ? 'ডাটাবেজ ও স্টোরেজ স্ট্যাটাস' : 'Database & Storage Status'}</span>
                    </button>
                  )}
                  {onNavigateTab && (
                    <button
                      onClick={() => {
                        onNavigateTab('settings');
                        setIsProfileOpen(false);
                      }}
                      className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-slate-300 hover:bg-[#132240] hover:text-white text-left transition-colors"
                    >
                      <User className="w-3.5 h-3.5 text-teal-400" />
                      <span>{isBangla ? 'ব্যবসার সেটিংস ও প্রোফাইল' : 'Business Settings'}</span>
                    </button>
                  )}
                  <button
                    onClick={() => {
                      onExportLedger();
                      setIsProfileOpen(false);
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-slate-300 hover:bg-[#132240] hover:text-white text-left transition-colors"
                  >
                    <Download className="w-3.5 h-3.5 text-teal-400" />
                    <span>{isBangla ? 'স্টেটমেন্ট ডাউনলোড (CSV)' : 'Export Statement'}</span>
                  </button>
                  <button
                    onClick={() => {
                      onResetPreset();
                      setIsProfileOpen(false);
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-slate-300 hover:bg-[#132240] hover:text-white text-left transition-colors"
                  >
                    <RotateCcw className="w-3.5 h-3.5 text-amber-400" />
                    <span>{isBangla ? 'হিসাব রিসেট করুন' : 'Reset to Preset'}</span>
                  </button>
                </div>

                <div className="pt-2 border-t border-[#15233E] text-[10px] text-slate-500 flex items-center justify-between">
                  <span className="flex items-center gap-1">
                    <Shield className="w-3 h-3 text-teal-400" />
                    <span>এনক্রিপ্টেড ও সুরক্ষিত</span>
                  </span>
                  <span>v1.2</span>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
