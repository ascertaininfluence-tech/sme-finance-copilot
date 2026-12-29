'use client';

import React, { useState } from 'react';
import {
  LayoutDashboard,
  Receipt,
  TrendingUp,
  PieChart,
  BookOpen,
  Truck,
  Target,
  Scale,
  Sparkles,
  FileText,
  Bell,
  Settings,
  ShieldCheck,
  ChevronDown,
  Check,
  Zap,
  Plus,
  FlaskConical,
} from 'lucide-react';
import { BusinessProfile } from '@/lib/types';
import { Language, DICTIONARY, formatTaka } from '@/lib/i18n';
import { PRESETS } from '@/lib/presets';
import { getWorkspaceDataModeMeta, PRIMARY_DEMO_WORKSPACE_ID } from '@/lib/db/auth-helper';

interface SidebarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  profile: BusinessProfile;
  selectedPresetKey: string;
  onSelectPreset: (key: string) => void;
  customBusinesses?: BusinessProfile[];
  onAddNewBusiness?: () => void;
  overdueDuesCount: number;
  pendingSuppliersCount?: number;
  urgentAlertsCount?: number;
  liquidCash: number;
  language: Language;
}

interface NavItem {
  id: string;
  aliases?: string[];
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string;
  badgeColor?: string;
  highlight?: boolean;
}

interface NavSection {
  title: string;
  items: NavItem[];
}

export function Sidebar({
  activeTab,
  setActiveTab,
  profile,
  selectedPresetKey,
  onSelectPreset,
  customBusinesses = [],
  onAddNewBusiness,
  overdueDuesCount,
  pendingSuppliersCount = 0,
  urgentAlertsCount = 0,
  liquidCash,
  language,
}: SidebarProps) {
  const t = DICTIONARY[language];
  const isBangla = language === 'bn';

  const [isStoreMenuOpen, setIsStoreMenuOpen] = useState(false);
  const activeWorkspaceMode = getWorkspaceDataModeMeta(selectedPresetKey || profile.id);

  // Grouped Navigation Items (All 12 Requested Pages)
  const navSections: NavSection[] = [
    {
      title: isBangla ? 'মূল হিসাব ও পরিচালনা' : 'Core Finance',
      items: [
        {
          id: 'dashboard',
          aliases: ['overview'],
          label: t.tabs.dashboard,
          icon: LayoutDashboard,
        },
        {
          id: 'transactions',
          label: t.tabs.transactions,
          icon: Receipt,
        },
        {
          id: 'cashflow',
          label: t.tabs.cashflow,
          icon: TrendingUp,
        },
        {
          id: 'analytics',
          aliases: ['pnl'],
          label: t.tabs.analytics,
          icon: PieChart,
        },
      ],
    },
    {
      title: isBangla ? 'দেনা-পাওনা ও ঋণ' : 'Working Capital & Credit',
      items: [
        {
          id: 'receivables',
          aliases: ['dues'],
          label: t.tabs.receivables,
          icon: BookOpen,
          badge: overdueDuesCount > 0 ? `${overdueDuesCount}` : undefined,
          badgeColor: 'bg-rose-500/20 text-rose-300 border border-rose-500/30',
        },
        {
          id: 'payables',
          label: t.tabs.payables,
          icon: Truck,
          badge: pendingSuppliersCount > 0 ? `${pendingSuppliersCount}` : undefined,
          badgeColor: 'bg-amber-500/20 text-amber-300 border border-amber-500/30',
        },
        {
          id: 'budgets',
          label: t.tabs.budgets,
          icon: Target,
        },
        {
          id: 'loan',
          label: t.tabs.loan,
          icon: Scale,
        },
      ],
    },
    {
      title: isBangla ? 'সিএফও ও ব্যবস্থাপনা' : 'Advisory & Management',
      items: [
        {
          id: 'copilot',
          label: t.tabs.copilot,
          icon: Sparkles,
          highlight: true,
        },
        {
          id: 'reports',
          label: t.tabs.reports,
          icon: FileText,
        },
        {
          id: 'notifications',
          label: t.tabs.notifications,
          icon: Bell,
          badge: urgentAlertsCount > 0 ? `${urgentAlertsCount}` : undefined,
          badgeColor: 'bg-rose-500/20 text-rose-300 border border-rose-500/30',
        },
        {
          id: 'settings',
          label: t.tabs.settings,
          icon: Settings,
        },
      ],
    },
  ];

  const checkIsActive = (id: string, aliases?: string[]) => {
    if (activeTab === id) return true;
    if (aliases && aliases.includes(activeTab)) return true;
    return false;
  };

  return (
    <aside className="hidden lg:flex flex-col w-64 bg-[#070D1E] border-r border-[#15233E] h-screen sticky top-0 shrink-0 select-none z-30 font-sans">
      {/* 1. Brand Header */}
      <div className="p-4 border-b border-[#15233E] flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="h-8 w-8 rounded-lg bg-teal-500/10 border border-teal-500/30 flex items-center justify-center text-teal-400 shadow-sm">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <span className="text-sm font-bold tracking-tight text-white block leading-tight">
              SME Finance
            </span>
            <span className="text-[10px] font-semibold text-teal-400 tracking-wider uppercase block">
              Copilot · বাংলাদেশ
            </span>
          </div>
        </div>
      </div>

      {/* 2. Active Business Selector Card */}
      <div className="p-2.5 mx-3 my-2.5 rounded-xl bg-[#0C1527] border border-[#1E3A5F]/40 relative">
        <div className="text-[10px] uppercase font-bold tracking-wider text-slate-500 mb-1 flex items-center justify-between gap-1">
          <span>{isBangla ? 'সক্রিয় ব্যবসা' : 'Active SME'}</span>
          {activeWorkspaceMode.isSimulatedDemo ? (
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30 normal-case tracking-normal whitespace-nowrap">
              <FlaskConical className="w-2.5 h-2.5 text-amber-400" aria-hidden="true" />
              <span>{isBangla ? activeWorkspaceMode.shortBadgeBn : activeWorkspaceMode.badgeLabelEn}</span>
            </span>
          ) : (
            <span className="w-1.5 h-1.5 rounded-full bg-teal-400" />
          )}
        </div>

        <button
          onClick={() => setIsStoreMenuOpen(!isStoreMenuOpen)}
          className="w-full flex items-center justify-between gap-2 text-left group"
        >
          <div className="truncate">
            <div className="text-xs font-bold text-white truncate group-hover:text-teal-300 transition-colors">
              {isBangla ? profile.nameBn : profile.name}
            </div>
            <div className="text-[11px] text-slate-400 truncate">
              {isBangla ? profile.industryBn : profile.industry}
            </div>
          </div>
          <ChevronDown className="w-4 h-4 text-slate-400 shrink-0 group-hover:text-white transition-transform" />
        </button>

        {/* Store switch popover */}
        {isStoreMenuOpen && (
          <div className="absolute top-full left-0 right-0 mt-1.5 p-1.5 rounded-xl bg-[#091122] border border-[#1E3A5F] shadow-2xl z-50 space-y-1 max-h-80 overflow-y-auto">
            {customBusinesses.length > 0 && (
              <>
                <div className="text-[10px] text-teal-400 px-2 py-1 font-semibold uppercase">
                  {isBangla ? 'আপনার ব্যবসাসমূহ' : 'Your Businesses'}
                </div>
                {customBusinesses.map((biz) => {
                  const isActive = selectedPresetKey === biz.id || profile.id === biz.id;
                  return (
                    <button
                      key={biz.id}
                      onClick={() => {
                        onSelectPreset(biz.id);
                        setIsStoreMenuOpen(false);
                      }}
                      className={`w-full flex items-center justify-between px-2.5 py-1.5 text-xs rounded-lg transition-colors text-left ${
                        isActive
                          ? 'bg-teal-500/15 text-teal-300 font-semibold'
                          : 'text-slate-300 hover:bg-[#132240] hover:text-white'
                      }`}
                    >
                      <span className="truncate">{isBangla ? biz.nameBn : biz.name}</span>
                      {isActive && <Check className="w-3.5 h-3.5 text-teal-400 shrink-0" />}
                    </button>
                  );
                })}
                <div className="border-t border-[#15233E] my-1" />
              </>
            )}

            <div className="text-[10px] text-amber-300/90 px-2 py-1 font-semibold uppercase flex items-center gap-1">
              <FlaskConical className="w-3 h-3 text-amber-400" aria-hidden="true" />
              <span>{isBangla ? 'সিমুলেটেড ডেমো ডেটা' : 'Simulated Demo Data'}</span>
            </div>
            {Object.entries(PRESETS).map(([key, data]) => (
              <button
                key={key}
                onClick={() => {
                  onSelectPreset(key);
                  setIsStoreMenuOpen(false);
                }}
                className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 text-xs rounded-lg transition-colors text-left ${
                  selectedPresetKey === key
                    ? 'bg-teal-500/10 text-teal-300 font-semibold'
                    : 'text-slate-300 hover:bg-[#132240] hover:text-white'
                }`}
              >
                <span className="truncate flex items-center gap-1.5">
                  <span className="truncate">{isBangla ? data.profile.nameBn : data.profile.name}</span>
                  {key === PRIMARY_DEMO_WORKSPACE_ID && (
                    <span className="shrink-0 px-1 py-0.5 rounded text-[9px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30">
                      {isBangla ? 'ডেমো' : 'Demo'}
                    </span>
                  )}
                </span>
                {selectedPresetKey === key && <Check className="w-3.5 h-3.5 text-teal-400 shrink-0" />}
              </button>
            ))}

            {onAddNewBusiness && (
              <>
                <div className="border-t border-[#15233E] my-1" />
                <button
                  onClick={() => {
                    setIsStoreMenuOpen(false);
                    onAddNewBusiness();
                  }}
                  className="w-full flex items-center gap-1.5 px-2.5 py-1.5 text-xs rounded-lg text-teal-300 hover:bg-teal-500/15 font-semibold transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{isBangla ? 'নতুন ব্যবসা যুক্ত করুন' : 'Add New Business'}</span>
                </button>
              </>
            )}
          </div>
        )}
      </div>

      {/* 3. Navigation Links (12 Pages with Sections) */}
      <nav className="flex-1 px-3 space-y-3 py-1 overflow-y-auto">
        {navSections.map((section, sIdx) => (
          <div key={sIdx} className="space-y-0.5">
            <div className="px-2.5 py-1 text-[9px] font-bold text-slate-500 uppercase tracking-wider">
              {section.title}
            </div>

            {section.items.map((item) => {
              const Icon = item.icon;
              const isActive = checkIsActive(item.id, item.aliases);

              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all group ${
                    isActive
                      ? 'bg-[#111D35] text-white font-semibold border-l-2 border-teal-400 shadow-sm'
                      : item.highlight
                      ? 'text-teal-300 hover:bg-[#0C1527] hover:text-white'
                      : 'text-slate-400 hover:bg-[#0C1527] hover:text-slate-200'
                  }`}
                >
                  <div className="flex items-center gap-2.5 truncate">
                    <Icon
                      className={`w-4 h-4 shrink-0 transition-colors ${
                        isActive
                          ? 'text-teal-400'
                          : item.highlight
                          ? 'text-teal-400/80 group-hover:text-teal-300'
                          : 'text-slate-500 group-hover:text-slate-300'
                      }`}
                    />
                    <span className="truncate">{item.label}</span>
                  </div>

                  {item.badge && (
                    <span
                      className={`text-[9px] font-bold px-1.5 py-0.2 rounded-full font-tabular ${
                        item.badgeColor || 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </nav>

      {/* 4. Bottom Sidebar Quick Balance Card */}
      <div className="p-2.5 m-2.5 rounded-xl bg-[#091122] border border-[#15233E] text-xs space-y-1.5 font-tabular">
        <div className="flex items-center justify-between text-slate-400">
          <span className="font-sans text-[10px]">{isBangla ? 'মোট নগদ ও MFS' : 'Liquid Funds'}</span>
          <Zap className="w-3 h-3 text-teal-400" />
        </div>
        <div className="text-sm font-bold text-white">
          {formatTaka(liquidCash, language)}
        </div>
        <div className="pt-1 border-t border-[#15233E] flex items-center justify-between text-[9px] text-slate-500 font-sans">
          <span>BST (ঢাকা) · অনলাইন</span>
          <span className="text-teal-400 font-semibold">লাইভ সিঙ্ক</span>
        </div>
      </div>
    </aside>
  );
}
