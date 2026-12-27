'use client';

import React, { useState, useMemo } from 'react';
import {
  SupplierPayable,
  BusinessProfile,
  FinancialHealthMetrics,
  ExpenseCategory,
  PaymentMethod,
  PaymentRecord,
} from '@/lib/types';
import { Language, DICTIONARY, formatTaka, formatDateBD } from '@/lib/i18n';
import { EmptyState } from '@/components/ui/EmptyState';
import {
  Truck,
  Plus,
  Search,
  CheckCircle2,
  AlertTriangle,
  PhoneCall,
  Calendar,
  Sparkles,
  Wallet,
  Clock,
  X,
  CreditCard,
  FileText,
  Users,
  ChevronDown,
  ChevronUp,
  History,
  ArrowRight,
  ShieldCheck,
  CalendarRange,
} from 'lucide-react';

interface SuppliersPayablesViewProps {
  supplierPayables: SupplierPayable[];
  profile: BusinessProfile;
  metrics: FinancialHealthMetrics;
  language: Language;
  onSettlePayable: (id: string, amount: number, method: PaymentMethod, notes?: string) => void;
  onAddPayable: (payable: SupplierPayable) => void;
  onOpenCopilotWithPrompt: (prompt: string, analysisType?: string) => void;
}

export function SuppliersPayablesView({
  supplierPayables,
  profile,
  metrics,
  language,
  onSettlePayable,
  onAddPayable,
  onOpenCopilotWithPrompt,
}: SuppliersPayablesViewProps) {
  const t = DICTIONARY[language];
  const isBangla = language === 'bn';

  // Sub-navigation tabs
  const [activeSubTab, setActiveSubTab] = useState<'bills' | 'profiles' | 'schedule' | 'aging'>('bills');

  // Search & Status Filter
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState<'all' | 'unpaid' | 'partial' | 'paid'>('all');

  // Settlement / Payment Modal State
  const [settlingPayable, setSettlingPayable] = useState<SupplierPayable | null>(null);
  const [settleAmount, setSettleAmount] = useState<string>('');
  const [settleMethod, setSettleMethod] = useState<PaymentMethod>('cash');
  const [settleNotes, setSettleNotes] = useState<string>('');

  // Add Bill Modal State
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [newBillNumber, setNewBillNumber] = useState('');
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newAddress, setNewAddress] = useState('');
  const [newAmount, setNewAmount] = useState('');
  const [newDueDate, setNewDueDate] = useState('');
  const [newTerms, setNewTerms] = useState('');
  const [newCategory, setNewCategory] = useState<ExpenseCategory>('মালের ক্রয়মূল্য (COGS / Stock Purchase)');
  const [newItemsDesc, setNewItemsDesc] = useState('');

  // Expandable History Rows
  const [expandedPayableIds, setExpandedPayableIds] = useState<Record<string, boolean>>({});

  const toggleExpand = (id: string) => {
    setExpandedPayableIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const todayStr = new Date().toISOString().split('T')[0];

  // Calculated Metrics
  const unpaidPayables = supplierPayables.filter((s) => s.status !== 'paid');
  const totalUnpaid = unpaidPayables.reduce((sum, s) => {
    const rem = Math.max(0, s.amount - (s.paidAmount || 0));
    return sum + rem;
  }, 0);

  const overduePayables = unpaidPayables.filter((s) => s.dueDate && s.dueDate < todayStr);
  const totalOverdue = overduePayables.reduce((sum, s) => {
    const rem = Math.max(0, s.amount - (s.paidAmount || 0));
    return sum + rem;
  }, 0);

  // Filtered Bills
  const filteredPayables = useMemo(() => {
    return supplierPayables.filter((item) => {
      const remaining = item.amount - (item.paidAmount || 0);
      if (filterStatus === 'unpaid' && (item.status === 'paid' || remaining <= 0)) return false;
      if (filterStatus === 'partial' && (item.status !== 'partial' || remaining <= 0)) return false;
      if (filterStatus === 'paid' && item.status !== 'paid') return false;

      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        return (
          item.supplierName.toLowerCase().includes(q) ||
          (item.phone && item.phone.includes(q)) ||
          item.terms.toLowerCase().includes(q) ||
          (item.billNumber && item.billNumber.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [supplierPayables, filterStatus, searchQuery]);

  // Aggregated Supplier Profiles
  const supplierProfiles = useMemo(() => {
    const map = new Map<string, {
      name: string;
      phone?: string;
      address?: string;
      category: ExpenseCategory;
      totalBilled: number;
      totalPaid: number;
      outstanding: number;
      billCount: number;
      terms: string;
      latestDueDate?: string;
    }>();

    for (const sp of supplierPayables) {
      const key = sp.supplierName.trim().toLowerCase();
      const existing = map.get(key);
      const remaining = Math.max(0, sp.amount - (sp.paidAmount || 0));

      if (existing) {
        existing.totalBilled += sp.amount;
        existing.totalPaid += (sp.paidAmount || 0);
        existing.outstanding += remaining;
        existing.billCount += 1;
      } else {
        map.set(key, {
          name: sp.supplierName,
          phone: sp.phone,
          address: sp.address,
          category: sp.category,
          totalBilled: sp.amount,
          totalPaid: sp.paidAmount || 0,
          outstanding: remaining,
          billCount: 1,
          terms: sp.terms,
          latestDueDate: sp.dueDate,
        });
      }
    }

    return Array.from(map.values()).sort((a, b) => b.outstanding - a.outstanding);
  }, [supplierPayables]);

  // Payment Schedules (Bucketed into This Week, Next Week, Later This Month)
  const paymentSchedules = useMemo(() => {
    const now = new Date();
    const nowTime = now.getTime();
    const oneWeekTime = nowTime + 7 * 86400000;
    const twoWeeksTime = nowTime + 14 * 86400000;

    const thisWeekList: SupplierPayable[] = [];
    const nextWeekList: SupplierPayable[] = [];
    const laterList: SupplierPayable[] = [];

    let thisWeekTotal = 0;
    let nextWeekTotal = 0;
    let laterTotal = 0;

    for (const sp of supplierPayables) {
      if (sp.status === 'paid') continue;
      const rem = Math.max(0, sp.amount - (sp.paidAmount || 0));
      if (rem <= 0) continue;

      const dueTime = new Date(sp.dueDate).getTime();
      if (isNaN(dueTime) || dueTime <= oneWeekTime) {
        thisWeekList.push(sp);
        thisWeekTotal += rem;
      } else if (dueTime <= twoWeeksTime) {
        nextWeekList.push(sp);
        nextWeekTotal += rem;
      } else {
        laterList.push(sp);
        laterTotal += rem;
      }
    }

    return {
      thisWeek: { list: thisWeekList, total: thisWeekTotal },
      nextWeek: { list: nextWeekList, total: nextWeekTotal },
      later: { list: laterList, total: laterTotal },
    };
  }, [supplierPayables]);

  // Symmetrical AP Aging Brackets
  const apAgingBrackets = useMemo(() => {
    const currentList: SupplierPayable[] = [];
    const days1to30List: SupplierPayable[] = [];
    const days31to60List: SupplierPayable[] = [];
    const days60PlusList: SupplierPayable[] = [];

    let currentTotal = 0;
    let days1to30Total = 0;
    let days31to60Total = 0;
    let days60PlusTotal = 0;

    const todayTime = new Date().getTime();

    for (const sp of supplierPayables) {
      if (sp.status === 'paid') continue;
      const rem = Math.max(0, sp.amount - (sp.paidAmount || 0));
      if (rem <= 0) continue;

      const dueTime = new Date(sp.dueDate).getTime();
      const diffDays = Math.floor((todayTime - dueTime) / 86400000);

      if (diffDays <= 0) {
        currentTotal += rem;
        currentList.push(sp);
      } else if (diffDays <= 30) {
        days1to30Total += rem;
        days1to30List.push(sp);
      } else if (diffDays <= 60) {
        days31to60Total += rem;
        days31to60List.push(sp);
      } else {
        days60PlusTotal += rem;
        days60PlusList.push(sp);
      }
    }

    const totalOpenAP = currentTotal + days1to30Total + days31to60Total + days60PlusTotal;

    return {
      current: { total: currentTotal, list: currentList, pct: totalOpenAP > 0 ? (currentTotal / totalOpenAP) * 100 : 0 },
      days1to30: { total: days1to30Total, list: days1to30List, pct: totalOpenAP > 0 ? (days1to30Total / totalOpenAP) * 100 : 0 },
      days31to60: { total: days31to60Total, list: days31to60List, pct: totalOpenAP > 0 ? (days31to60Total / totalOpenAP) * 100 : 0 },
      days60Plus: { total: days60PlusTotal, list: days60PlusList, pct: totalOpenAP > 0 ? (days60PlusTotal / totalOpenAP) * 100 : 0 },
      totalOpenAP,
    };
  }, [supplierPayables]);

  // Payment Settlement Handler
  const handleStartSettle = (p: SupplierPayable) => {
    const remaining = p.amount - (p.paidAmount || 0);
    setSettlingPayable(p);
    setSettleAmount(remaining.toString());
    setSettleMethod('cash');
    setSettleNotes('');
  };

  const handleConfirmSettle = (e: React.FormEvent) => {
    e.preventDefault();
    if (!settlingPayable) return;
    const amt = parseFloat(settleAmount);
    if (isNaN(amt) || amt <= 0) return;

    onSettlePayable(settlingPayable.id, amt, settleMethod, settleNotes);
    setSettlingPayable(null);
  };

  const handleCreatePayable = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(newAmount);
    if (!newName || isNaN(amt) || amt <= 0) return;

    const newEntry: SupplierPayable = {
      id: `sup-${Date.now()}`,
      billNumber: newBillNumber.trim() || `BILL-${Date.now().toString().slice(-5)}`,
      supplierName: newName.trim(),
      phone: newPhone.trim() || undefined,
      address: newAddress.trim() || undefined,
      billDate: todayStr,
      dueDate: newDueDate || new Date(Date.now() + 15 * 86400000).toISOString().split('T')[0],
      amount: amt,
      paidAmount: 0,
      category: newCategory,
      status: 'unpaid',
      terms: newTerms.trim() || (isBangla ? '১৫ দিন বাকি চালান' : 'Standard 15-day trade credit'),
      itemsDescription: newItemsDesc.trim() || undefined,
      paymentHistory: [],
    };

    onAddPayable(newEntry);
    setIsAddModalOpen(false);
    setNewName('');
    setNewPhone('');
    setNewAddress('');
    setNewAmount('');
    setNewTerms('');
    setNewItemsDesc('');
  };

  return (
    <div className="space-y-6">
      {/* 1. Header Banner */}
      <div className="p-5 rounded-2xl bg-[#0C1527] border border-[#1E3A5F]/45 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Truck className="w-5 h-5 text-teal-400" />
            <h2 className="text-lg font-bold text-white tracking-tight">
              {isBangla ? 'মহাজন ও সরবরাহকারীর দেনা (Suppliers & Accounts Payable)' : 'Suppliers & Trade Payables'}
            </h2>
          </div>
          <p className="text-xs text-slate-400 mt-1 max-w-xl">
            {isBangla
              ? 'মালের পাইকারি মহাজন ও মিল-মালিকের চালান, আংশিক পরিশোধ, পরিশোধের সাপ্তাহিক সময়সূচি ও এজিং রিপোর্ট।'
              : 'Track supplier invoices, partial payments, payment schedules & accounts payable aging.'}
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            onClick={() => {
              setNewBillNumber(`BILL-${Date.now().toString().slice(-5)}`);
              setIsAddModalOpen(true);
            }}
            className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-950 bg-teal-400 hover:bg-teal-300 rounded-lg transition-colors shadow-sm"
          >
            <Plus className="w-4 h-4" />
            <span>{isBangla ? '+ নতুন মহাজনের চালান' : '+ Add Supplier Bill'}</span>
          </button>

          <button
            onClick={() =>
              onOpenCopilotWithPrompt(
                isBangla
                  ? `মহাজনদের মোট দেনা ৳${totalUnpaid.toLocaleString()} টাকার মধ্যে চলতি সপ্তাহে ৳${paymentSchedules.thisWeek.total.toLocaleString()} টাকা পরিশোধ করতে হবে। বর্তমান ক্যাশ ৳${metrics.currentCash.toLocaleString()} টাকার আলোকে তহবিল বরাদ্দের পরামর্শ দিন।`
                  : `Advise on scheduling ৳${totalUnpaid.toLocaleString()} supplier settlements against current liquidity of ৳${metrics.currentCash.toLocaleString()}.`,
                'supplier_negotiation'
              )
            }
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-200 bg-[#111D35] hover:bg-[#152542] border border-[#1E3A5F] rounded-lg transition-colors whitespace-nowrap"
          >
            <Sparkles className="w-3.5 h-3.5 text-teal-400" />
            <span>{isBangla ? 'এআই পরিশোধ পরামর্শ' : 'AI Pay Advice'}</span>
          </button>
        </div>
      </div>

      {/* 2. Key Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 font-tabular">
        <div className="p-4 rounded-xl bg-[#0C1527] border border-[#1E3A5F]/40">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-1 font-sans">
            <span>{isBangla ? 'মহাজনের মোট বকেয়া' : 'Total Supplier Debt'}</span>
            <Truck className="w-3.5 h-3.5 text-amber-400" />
          </div>
          <div className="text-2xl font-bold text-white">
            {formatTaka(totalUnpaid, language)}
          </div>
          <div className="text-[11px] text-slate-400 mt-1 font-sans">
            {unpaidPayables.length} {isBangla ? 'টি খোলা চালান বকেয়া' : 'open purchase bills'}
          </div>
        </div>

        <div className="p-4 rounded-xl bg-[#0C1527] border border-[#1E3A5F]/40">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-1 font-sans">
            <span>{isBangla ? 'হাতে নগদ ও ব্যাংক তহবিল' : 'Available Liquidity'}</span>
            <Wallet className="w-3.5 h-3.5 text-teal-400" />
          </div>
          <div className="text-2xl font-bold text-teal-300">
            {formatTaka(metrics.currentCash, language)}
          </div>
          <div className="text-[11px] mt-1 font-sans">
            {metrics.currentCash >= totalUnpaid ? (
              <span className="text-teal-400 font-semibold">🟢 {isBangla ? 'সম্পূর্ণ দেনা পরিশোধের সক্ষমতা আছে' : 'Fully Funded'}</span>
            ) : (
              <span className="text-amber-400 font-semibold">🟡 {isBangla ? 'কিস্তিতে পরিশোধ বা বাকির মেয়াদ বাড়ানো দরকার' : 'Installment Plan Recommended'}</span>
            )}
          </div>
        </div>

        <div className="p-4 rounded-xl bg-[#0C1527] border border-[#1E3A5F]/40">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-1 font-sans">
            <span>{isBangla ? 'মেয়াদোত্তীর্ণ দেনা' : 'Overdue Supplier Payables'}</span>
            <AlertTriangle className="w-3.5 h-3.5 text-rose-400" />
          </div>
          <div className="text-2xl font-bold text-rose-400">
            {formatTaka(totalOverdue, language)}
          </div>
          <div className="text-[11px] text-rose-400/80 mt-1 font-sans">
            {overduePayables.length} {isBangla ? 'টি চালানের মেয়াদ শেষ' : 'bills past payment term'}
          </div>
        </div>

        <div className="p-4 rounded-xl bg-[#0C1527] border border-[#1E3A5F]/40">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-1 font-sans">
            <span>{isBangla ? 'চলতি সপ্তাহে প্রদেয়' : 'Due This Week'}</span>
            <CalendarRange className="w-3.5 h-3.5 text-teal-400" />
          </div>
          <div className="text-2xl font-bold text-amber-300">
            {formatTaka(paymentSchedules.thisWeek.total, language)}
          </div>
          <div className="text-[11px] text-slate-400 mt-1 font-sans">
            {paymentSchedules.thisWeek.list.length} {isBangla ? 'টি চালানের সময়সূচি' : 'scheduled bills'}
          </div>
        </div>
      </div>

      {/* 3. Sub-Navigation Tabs */}
      <div className="flex items-center gap-2 p-1 bg-[#091122] rounded-xl border border-[#1E3A5F]/40 font-sans text-xs">
        <button
          onClick={() => setActiveSubTab('bills')}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-colors ${
            activeSubTab === 'bills'
              ? 'bg-teal-500/20 text-teal-300 font-semibold border border-teal-500/30'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <FileText className="w-3.5 h-3.5" />
          <span>{isBangla ? 'মহাজনের বিল ও দেনা' : 'Bills & Payables'}</span>
          <span className="px-1.5 py-0.2 rounded-full bg-slate-800 text-[10px] text-slate-300">
            {supplierPayables.length}
          </span>
        </button>

        <button
          onClick={() => setActiveSubTab('profiles')}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-colors ${
            activeSubTab === 'profiles'
              ? 'bg-teal-500/20 text-teal-300 font-semibold border border-teal-500/30'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <Users className="w-3.5 h-3.5" />
          <span>{isBangla ? 'মহাজন প্রোফাইল ডিরেক্টরি' : 'Supplier Profiles'}</span>
          <span className="px-1.5 py-0.2 rounded-full bg-slate-800 text-[10px] text-slate-300">
            {supplierProfiles.length}
          </span>
        </button>

        <button
          onClick={() => setActiveSubTab('schedule')}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-colors ${
            activeSubTab === 'schedule'
              ? 'bg-teal-500/20 text-teal-300 font-semibold border border-teal-500/30'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <CalendarRange className="w-3.5 h-3.5" />
          <span>{isBangla ? 'পরিশোধের সময়সূচি' : 'Payment Schedules'}</span>
        </button>

        <button
          onClick={() => setActiveSubTab('aging')}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-colors ${
            activeSubTab === 'aging'
              ? 'bg-teal-500/20 text-teal-300 font-semibold border border-teal-500/30'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <Clock className="w-3.5 h-3.5" />
          <span>{isBangla ? 'দেনার বয়স রিপোর্ট (AP Aging)' : 'AP Aging Report'}</span>
        </button>
      </div>

      {/* 4. TAB CONTENT: Bills & Payables Ledger */}
      {activeSubTab === 'bills' && (
        <div className="space-y-4">
          {/* Search and Filter Bar */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 p-3 rounded-xl bg-[#0C1527] border border-[#1E3A5F]/40 font-sans">
            <div className="relative w-full sm:w-80">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={isBangla ? 'মহাজনের নাম, চালান নং বা শর্ত খুঁজুন...' : 'Search supplier, bill # or terms...'}
                className="w-full pl-9 pr-3 py-1.5 bg-[#060B18] border border-[#1E3A5F] rounded-lg text-xs text-white placeholder-slate-500 focus:outline-none focus:border-teal-400"
              />
            </div>

            <div className="flex items-center p-1 bg-[#060B18] rounded-lg border border-[#15233E] text-xs font-medium self-stretch sm:self-auto">
              <button
                onClick={() => setFilterStatus('all')}
                className={`px-3 py-1 rounded-md transition-colors ${
                  filterStatus === 'all'
                    ? 'bg-teal-500/20 text-teal-300 font-semibold'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {isBangla ? `সব চালান (${supplierPayables.length})` : `All (${supplierPayables.length})`}
              </button>
              <button
                onClick={() => setFilterStatus('unpaid')}
                className={`px-3 py-1 rounded-md transition-colors ${
                  filterStatus === 'unpaid'
                    ? 'bg-amber-500/20 text-amber-300 font-semibold'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {isBangla ? 'বকেয়া' : 'Unpaid'}
              </button>
              <button
                onClick={() => setFilterStatus('partial')}
                className={`px-3 py-1 rounded-md transition-colors ${
                  filterStatus === 'partial'
                    ? 'bg-amber-500/20 text-amber-300 font-semibold'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {isBangla ? 'আংশিক পরিশোধ' : 'Partial'}
              </button>
              <button
                onClick={() => setFilterStatus('paid')}
                className={`px-3 py-1 rounded-md transition-colors ${
                  filterStatus === 'paid'
                    ? 'bg-teal-500/20 text-teal-300 font-semibold'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {isBangla ? 'পরিশোধিত' : 'Paid'}
              </button>
            </div>
          </div>

          {/* Suppliers Table */}
          <div className="rounded-2xl bg-[#0C1527] border border-[#1E3A5F]/45 overflow-hidden font-tabular">
            {filteredPayables.length === 0 ? (
              <EmptyState
                icon={Truck}
                title={isBangla ? 'কোনো মহাজনের দেনা পাওয়া যায়নি' : 'No Supplier Payables Found'}
                description={
                  isBangla
                    ? 'আপনার সরবরাহকারী বা পাইকারি চালানের দেনা যুক্ত করতে উপরের বাটনে ক্লিক করুন।'
                    : 'All supplier accounts are clear or match no search results.'
                }
                actionLabel={isBangla ? '+ দেনা যোগ করুন' : '+ Add Bill'}
                onAction={() => setIsAddModalOpen(true)}
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-[#091122] text-slate-400 font-semibold border-b border-[#15233E] font-sans">
                    <tr>
                      <th className="px-3 py-3"># চালান ও মহাজন</th>
                      <th className="px-3 py-3">মালের বিবরণ ও শর্ত</th>
                      <th className="px-3 py-3">পরিশোধের তারিখ</th>
                      <th className="px-3 py-3 text-right">মোট বিল</th>
                      <th className="px-3 py-3 text-right">পরিশোধিত</th>
                      <th className="px-3 py-3 text-right">অবশিষ্ট দেনা</th>
                      <th className="px-3 py-3 text-center">অবস্থা</th>
                      <th className="px-3 py-3 text-right">পদক্ষেপ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#15233E]">
                    {filteredPayables.map((item) => {
                      const remaining = Math.max(0, item.amount - (item.paidAmount || 0));
                      const isPaid = item.status === 'paid' || remaining <= 0;
                      const isOverdue = !isPaid && item.dueDate && item.dueDate < todayStr;
                      const isExpanded = !!expandedPayableIds[item.id];
                      const hasPayments = (item.paymentHistory && item.paymentHistory.length > 0) || ((item.paidAmount || 0) > 0);

                      return (
                        <React.Fragment key={item.id}>
                          <tr className="hover:bg-[#111D35]/50 transition-colors">
                            <td className="px-3 py-3 font-sans">
                              <div className="flex items-center gap-1.5">
                                <span className="font-mono text-[10px] text-teal-400 bg-teal-950/50 px-1.5 py-0.5 rounded border border-teal-800/40">
                                  {item.billNumber || `BILL-${item.id.slice(-4)}`}
                                </span>
                                <span className="font-bold text-white text-xs">{item.supplierName}</span>
                              </div>
                              {item.phone && (
                                <div className="text-[11px] text-slate-400 flex items-center gap-1 mt-0.5 font-mono">
                                  <PhoneCall className="w-3 h-3 text-teal-400" />
                                  <span>{item.phone}</span>
                                </div>
                              )}
                            </td>
                            <td className="px-3 py-3 font-sans text-slate-300 max-w-xs truncate">
                              {item.terms}
                            </td>
                            <td className="px-3 py-3 font-sans text-slate-300">
                              <div className="flex items-center gap-1.5">
                                <Calendar className="w-3.5 h-3.5 text-slate-500" />
                                <span>{formatDateBD(item.dueDate, language)}</span>
                              </div>
                            </td>
                            <td className="px-3 py-3 text-right text-slate-300 font-medium">
                              {formatTaka(item.amount, language)}
                            </td>
                            <td className="px-3 py-3 text-right text-teal-400 font-medium">
                              {formatTaka(item.paidAmount || 0, language)}
                            </td>
                            <td className="px-3 py-3 text-right font-bold text-white text-sm">
                              {formatTaka(remaining, language)}
                            </td>
                            <td className="px-3 py-3 text-center font-sans">
                              {isPaid ? (
                                <span className="px-2 py-0.5 rounded text-[11px] font-medium bg-teal-950/40 text-teal-400 border border-teal-800/40">
                                  {isBangla ? 'পরিশোধিত' : 'Paid'}
                                </span>
                              ) : isOverdue ? (
                                <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-rose-950/50 text-rose-300 border border-rose-800/50">
                                  {isBangla ? 'মেয়াদোত্তীর্ণ' : 'Overdue'}
                                </span>
                              ) : item.status === 'partial' ? (
                                <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-amber-950/50 text-amber-300 border border-amber-800/50">
                                  {isBangla ? 'আংশিক দেনা' : 'Partial'}
                                </span>
                              ) : (
                                <span className="px-2 py-0.5 rounded text-[11px] text-slate-400 bg-slate-800">
                                  {isBangla ? 'প্রদেয়' : 'Unpaid'}
                                </span>
                              )}
                            </td>
                            <td className="px-3 py-3 text-right font-sans">
                              <div className="flex items-center justify-end gap-1.5">
                                {!isPaid && (
                                  <button
                                    onClick={() => handleStartSettle(item)}
                                    className="px-2.5 py-1 text-slate-950 bg-teal-400 hover:bg-teal-300 font-bold rounded transition-colors text-[11px] shadow-sm"
                                  >
                                    {isBangla ? 'পরিশোধ করুন' : 'Pay Bill'}
                                  </button>
                                )}

                                {hasPayments && (
                                  <button
                                    onClick={() => toggleExpand(item.id)}
                                    className="p-1.5 text-slate-400 hover:text-white rounded transition-colors"
                                    title="Settlement History"
                                  >
                                    {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>

                          {/* Expandable Settlement History Row */}
                          {isExpanded && (
                            <tr className="bg-[#070D1E]/80 border-b border-[#15233E]">
                              <td colSpan={8} className="p-3 pl-8 text-xs font-sans">
                                <div className="flex items-center gap-2 mb-2 text-slate-400 font-semibold">
                                  <History className="w-3.5 h-3.5 text-teal-400" />
                                  <span>{isBangla ? 'মহাজনের বিল পরিশোধের ইতিহাস:' : 'Supplier Settlement History:'}</span>
                                </div>
                                {item.paymentHistory && item.paymentHistory.length > 0 ? (
                                  <div className="space-y-1.5 font-tabular">
                                    {item.paymentHistory.map((rec) => (
                                      <div
                                        key={rec.id}
                                        className="flex items-center justify-between p-2 rounded bg-slate-900/70 border border-slate-800 text-slate-300 text-xs"
                                      >
                                        <div className="flex items-center gap-3">
                                          <span className="font-mono text-slate-400">{rec.date}</span>
                                          <span className="px-2 py-0.5 rounded bg-slate-800 text-[10px] uppercase font-semibold text-slate-300">
                                            {rec.paymentMethod.replace('_', ' ')}
                                          </span>
                                          {rec.notes && <span className="text-slate-500 italic">&quot;{rec.notes}&quot;</span>}
                                        </div>
                                        <div className="font-semibold text-rose-400">
                                          - {formatTaka(rec.amount, language)}
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                ) : (
                                  <div className="p-2 rounded bg-slate-900/70 border border-slate-800 text-slate-400 flex items-center justify-between">
                                    <span>{isBangla ? 'প্রাথমিক পরিশোধ:' : 'Initial Settlement:'}</span>
                                    <span className="font-bold text-teal-400">{formatTaka(item.paidAmount || 0, language)}</span>
                                  </div>
                                )}
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 5. TAB CONTENT: Supplier Profiles */}
      {activeSubTab === 'profiles' && (
        <div className="space-y-4 font-sans">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {supplierProfiles.map((sp) => {
              return (
                <div
                  key={sp.name}
                  className="p-4 rounded-xl bg-[#0C1527] border border-[#1E3A5F]/45 flex flex-col justify-between space-y-3"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-full bg-teal-500/10 border border-teal-500/30 flex items-center justify-center text-teal-400 font-bold text-xs">
                          {sp.name.slice(0, 1)}
                        </div>
                        <div>
                          <h4 className="font-bold text-white text-sm">{sp.name}</h4>
                          {sp.phone && <p className="text-xs text-slate-400 font-mono mt-0.5">{sp.phone}</p>}
                        </div>
                      </div>
                      <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-800 text-slate-300">
                        {sp.billCount} {isBangla ? 'টি বিল' : 'Bills'}
                      </span>
                    </div>

                    <p className="text-[11px] text-teal-400/90 mt-2 font-medium">
                      🏷️ {sp.category}
                    </p>
                    <p className="text-[11px] text-slate-400 mt-1">
                      📜 {sp.terms}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-[#15233E] grid grid-cols-3 gap-2 text-center font-tabular">
                    <div>
                      <span className="text-[10px] text-slate-500 block">{isBangla ? 'মোট ক্রয়' : 'Total Billed'}</span>
                      <span className="font-semibold text-xs text-slate-300">{formatTaka(sp.totalBilled, language)}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-500 block">{isBangla ? 'পরিশোধিত' : 'Paid'}</span>
                      <span className="font-semibold text-xs text-teal-400">{formatTaka(sp.totalPaid, language)}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-500 block">{isBangla ? 'বকেয়া' : 'Balance'}</span>
                      <span className="font-bold text-xs text-amber-400">{formatTaka(sp.outstanding, language)}</span>
                    </div>
                  </div>

                  <div className="pt-1 flex items-center justify-between text-xs">
                    <span className="text-slate-500 text-[11px]">
                      {isBangla ? 'পরবর্তী মেয়াদ:' : 'Next Due:'} {sp.latestDueDate ? formatDateBD(sp.latestDueDate, language) : '—'}
                    </span>
                    <button
                      onClick={() => {
                        setSearchQuery(sp.name);
                        setActiveSubTab('bills');
                      }}
                      className="text-teal-400 hover:text-teal-300 font-medium flex items-center gap-1 text-[11px]"
                    >
                      <span>{isBangla ? 'বিলগুলো দেখুন' : 'View Bills'}</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 6. TAB CONTENT: Payment Schedules Timeline */}
      {activeSubTab === 'schedule' && (
        <div className="space-y-6 font-sans">
          {/* Liquidity Coverage Advisory Banner */}
          <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="w-4 h-4 text-teal-400" />
              <div>
                <span className="font-bold text-white block">
                  {isBangla ? 'চলতি সপ্তাহের তারল্য সক্ষমতা বিশ্লেষণ' : 'Weekly Liquidity Coverage Analysis'}
                </span>
                <span className="text-slate-400">
                  {isBangla ? '৭ দিনে প্রদেয়:' : 'Due in 7 days:'} ৳{paymentSchedules.thisWeek.total.toLocaleString()} · {isBangla ? 'হাতে নগদ:' : 'Liquid Cash:'} ৳{metrics.currentCash.toLocaleString()}
                </span>
              </div>
            </div>

            <div className="font-tabular font-bold">
              {metrics.currentCash >= paymentSchedules.thisWeek.total ? (
                <span className="px-3 py-1 rounded-lg bg-teal-950/60 text-teal-300 border border-teal-800/40">
                  ✅ {isBangla ? 'চলতি সপ্তাহের সব মহাজন দেনা পরিশোধ নিরাপদ' : 'Weekly Cash Fully Safe'}
                </span>
              ) : (
                <span className="px-3 py-1 rounded-lg bg-rose-950/60 text-rose-300 border border-rose-800/40">
                  ⚠️ {isBangla ? 'ঘাটতি ঝুঁকি: বাকির টাকা দ্রুত আদায় করুন' : 'Shortfall Risk: Collect Dues Now'}
                </span>
              )}
            </div>
          </div>

          {/* Time Windows */}
          <div className="space-y-4">
            {/* Window 1: This Week */}
            <div className="p-4 rounded-xl bg-[#0C1527] border border-[#1E3A5F]/45 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
                  <h4 className="font-bold text-white text-sm">
                    {isBangla ? '১. চলতি সপ্তাহ (আগামী ৭ দিন) - অতি জরুরি' : '1. This Week (Next 7 Days) - High Priority'}
                  </h4>
                </div>
                <span className="font-tabular font-bold text-sm text-rose-400">
                  {formatTaka(paymentSchedules.thisWeek.total, language)}
                </span>
              </div>

              {paymentSchedules.thisWeek.list.length === 0 ? (
                <p className="text-xs text-slate-500 italic">{isBangla ? 'চলতি সপ্তাহে কোনো প্রদেয় বিল নেই।' : 'No bills scheduled for this week.'}</p>
              ) : (
                <div className="space-y-2">
                  {paymentSchedules.thisWeek.list.map((item) => (
                    <div
                      key={item.id}
                      className="p-3 rounded-lg bg-slate-950 border border-slate-800 flex items-center justify-between text-xs"
                    >
                      <div>
                        <span className="font-bold text-white">{item.supplierName}</span>
                        <span className="text-slate-400 ml-2">({formatDateBD(item.dueDate, language)})</span>
                        <p className="text-slate-500 mt-0.5">{item.terms}</p>
                      </div>
                      <div className="flex items-center gap-3 font-tabular">
                        <span className="font-bold text-white">{formatTaka(item.amount - (item.paidAmount || 0), language)}</span>
                        <button
                          onClick={() => handleStartSettle(item)}
                          className="px-2.5 py-1 text-slate-950 bg-teal-400 hover:bg-teal-300 font-bold rounded text-[11px]"
                        >
                          {isBangla ? 'পরিশোধ' : 'Pay'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Window 2: Next Week */}
            <div className="p-4 rounded-xl bg-[#0C1527] border border-[#1E3A5F]/45 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
                  <h4 className="font-bold text-white text-sm">
                    {isBangla ? '২. আগামী সপ্তাহ (৮ - ১৪ দিন)' : '2. Next Week (8 - 14 Days)'}
                  </h4>
                </div>
                <span className="font-tabular font-bold text-sm text-amber-300">
                  {formatTaka(paymentSchedules.nextWeek.total, language)}
                </span>
              </div>

              {paymentSchedules.nextWeek.list.length === 0 ? (
                <p className="text-xs text-slate-500 italic">{isBangla ? 'আগামী সপ্তাহে কোনো প্রদেয় বিল নেই।' : 'No bills scheduled for next week.'}</p>
              ) : (
                <div className="space-y-2">
                  {paymentSchedules.nextWeek.list.map((item) => (
                    <div
                      key={item.id}
                      className="p-3 rounded-lg bg-slate-950 border border-slate-800 flex items-center justify-between text-xs"
                    >
                      <div>
                        <span className="font-bold text-white">{item.supplierName}</span>
                        <span className="text-slate-400 ml-2">({formatDateBD(item.dueDate, language)})</span>
                        <p className="text-slate-500 mt-0.5">{item.terms}</p>
                      </div>
                      <div className="flex items-center gap-3 font-tabular">
                        <span className="font-bold text-white">{formatTaka(item.amount - (item.paidAmount || 0), language)}</span>
                        <button
                          onClick={() => handleStartSettle(item)}
                          className="px-2.5 py-1 text-slate-950 bg-teal-400 hover:bg-teal-300 font-bold rounded text-[11px]"
                        >
                          {isBangla ? 'পরিশোধ' : 'Pay'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Window 3: Later */}
            <div className="p-4 rounded-xl bg-[#0C1527] border border-[#1E3A5F]/45 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-teal-400" />
                  <h4 className="font-bold text-white text-sm">
                    {isBangla ? '৩. পরবর্তী সময়ে প্রদেয় (১৫+ দিন)' : '3. Later (15+ Days)'}
                  </h4>
                </div>
                <span className="font-tabular font-bold text-sm text-teal-300">
                  {formatTaka(paymentSchedules.later.total, language)}
                </span>
              </div>

              {paymentSchedules.later.list.length === 0 ? (
                <p className="text-xs text-slate-500 italic">{isBangla ? '১৫ দিনের পরে কোনো প্রদেয় বিল নেই।' : 'No bills scheduled beyond 15 days.'}</p>
              ) : (
                <div className="space-y-2">
                  {paymentSchedules.later.list.map((item) => (
                    <div
                      key={item.id}
                      className="p-3 rounded-lg bg-slate-950 border border-slate-800 flex items-center justify-between text-xs"
                    >
                      <div>
                        <span className="font-bold text-white">{item.supplierName}</span>
                        <span className="text-slate-400 ml-2">({formatDateBD(item.dueDate, language)})</span>
                        <p className="text-slate-500 mt-0.5">{item.terms}</p>
                      </div>
                      <div className="flex items-center gap-3 font-tabular">
                        <span className="font-bold text-white">{formatTaka(item.amount - (item.paidAmount || 0), language)}</span>
                        <button
                          onClick={() => handleStartSettle(item)}
                          className="px-2.5 py-1 text-slate-950 bg-teal-400 hover:bg-teal-300 font-bold rounded text-[11px]"
                        >
                          {isBangla ? 'পরিশোধ' : 'Pay'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 7. TAB CONTENT: AP Aging Analysis Report */}
      {activeSubTab === 'aging' && (
        <div className="space-y-6 font-sans">
          <div className="p-5 rounded-2xl bg-[#0C1527] border border-[#1E3A5F]/45 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-bold text-white text-base">
                  {isBangla ? 'মহাজনের দেনার বয়স কাঠামো (AP Aging Structure)' : 'Accounts Payable Aging Distribution'}
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  {isBangla
                    ? 'মেয়াদোত্তীর্ণ দেনা দ্রুত শোধ করে সরবরাহ শৃঙ্খলা ও মহাজনের সাথে ব্যবসায়িক বিশ্বাস অটুট রাখুন।'
                    : 'Prioritize supplier settlements to preserve vendor credit terms and supply continuity.'}
                </p>
              </div>
              <div className="text-right font-tabular">
                <span className="text-xs text-slate-400 block">{isBangla ? 'মোট খোলা দেনা' : 'Total Open AP'}</span>
                <span className="text-xl font-black text-white">{formatTaka(apAgingBrackets.totalOpenAP, language)}</span>
              </div>
            </div>

            {/* Progress Bar */}
            <div className="w-full h-4 bg-slate-950 rounded-full overflow-hidden flex border border-slate-800">
              <div
                style={{ width: `${apAgingBrackets.current.pct}%` }}
                className="bg-emerald-500 h-full transition-all"
                title={`Current: ${apAgingBrackets.current.pct.toFixed(1)}%`}
              />
              <div
                style={{ width: `${apAgingBrackets.days1to30.pct}%` }}
                className="bg-teal-400 h-full transition-all"
                title={`1-30 Days: ${apAgingBrackets.days1to30.pct.toFixed(1)}%`}
              />
              <div
                style={{ width: `${apAgingBrackets.days31to60.pct}%` }}
                className="bg-amber-400 h-full transition-all"
                title={`31-60 Days: ${apAgingBrackets.days31to60.pct.toFixed(1)}%`}
              />
              <div
                style={{ width: `${apAgingBrackets.days60Plus.pct}%` }}
                className="bg-rose-500 h-full transition-all"
                title={`60+ Days: ${apAgingBrackets.days60Plus.pct.toFixed(1)}%`}
              />
            </div>

            {/* 4 Brackets Legend */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 font-tabular">
              <div className="p-3 rounded-xl bg-slate-950 border border-emerald-900/30">
                <div className="flex items-center gap-1.5 text-xs text-emerald-400 font-semibold mb-1">
                  <div className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                  <span>{isBangla ? 'মেয়াদের ভেতরে (Current)' : 'Current (On Time)'}</span>
                </div>
                <div className="text-lg font-bold text-white">{formatTaka(apAgingBrackets.current.total, language)}</div>
                <div className="text-[11px] text-slate-500 mt-0.5">{apAgingBrackets.current.list.length} {isBangla ? 'টি চালান' : 'bills'}</div>
              </div>

              <div className="p-3 rounded-xl bg-slate-950 border border-teal-900/30">
                <div className="flex items-center gap-1.5 text-xs text-teal-400 font-semibold mb-1">
                  <div className="w-2.5 h-2.5 rounded-full bg-teal-400" />
                  <span>{isBangla ? '১-৩০ দিন মেয়াদ পার' : '1 - 30 Days Overdue'}</span>
                </div>
                <div className="text-lg font-bold text-white">{formatTaka(apAgingBrackets.days1to30.total, language)}</div>
                <div className="text-[11px] text-slate-500 mt-0.5">{apAgingBrackets.days1to30.list.length} {isBangla ? 'টি চালান' : 'bills'}</div>
              </div>

              <div className="p-3 rounded-xl bg-slate-950 border border-amber-900/30">
                <div className="flex items-center gap-1.5 text-xs text-amber-400 font-semibold mb-1">
                  <div className="w-2.5 h-2.5 rounded-full bg-amber-400" />
                  <span>{isBangla ? '৩১-৬০ দিন মেয়াদ পার' : '31 - 60 Days Overdue'}</span>
                </div>
                <div className="text-lg font-bold text-white">{formatTaka(apAgingBrackets.days31to60.total, language)}</div>
                <div className="text-[11px] text-slate-500 mt-0.5">{apAgingBrackets.days31to60.list.length} {isBangla ? 'টি চালান' : 'bills'}</div>
              </div>

              <div className="p-3 rounded-xl bg-slate-950 border border-rose-900/30">
                <div className="flex items-center gap-1.5 text-xs text-rose-400 font-semibold mb-1">
                  <div className="w-2.5 h-2.5 rounded-full bg-rose-500" />
                  <span>{isBangla ? '৬০+ দিন মেয়াদ পার' : '60+ Days Overdue'}</span>
                </div>
                <div className="text-lg font-bold text-rose-400">{formatTaka(apAgingBrackets.days60Plus.total, language)}</div>
                <div className="text-[11px] text-slate-500 mt-0.5">{apAgingBrackets.days60Plus.list.length} {isBangla ? 'টি চালান' : 'bills'}</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 8. Settlement Modal (Supports Partial & Full Payments) */}
      {settlingPayable && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm font-sans">
          <div className="w-full max-w-md rounded-2xl bg-slate-900 border border-slate-800 shadow-2xl p-6">
            <div className="flex items-center justify-between pb-4 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <Wallet className="w-5 h-5 text-teal-400" />
                <div>
                  <h3 className="font-bold text-white text-base">
                    {isBangla ? 'মহাজনের দেনা পরিশোধ করুন' : 'Settle Supplier Bill'}
                  </h3>
                  <p className="text-xs text-slate-400">
                    {settlingPayable.supplierName} · বকেয়া: {formatTaka(settlingPayable.amount - (settlingPayable.paidAmount || 0), language)}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setSettlingPayable(null)}
                className="text-slate-400 hover:text-white"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleConfirmSettle} className="mt-4 space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-200 mb-1">
                  {isBangla ? 'পরিশোধের পরিমাণ (টাকা) *' : 'Settlement Amount (BDT) *'}
                </label>
                <input
                  type="number"
                  required
                  min="1"
                  step="any"
                  value={settleAmount}
                  onChange={(e) => setSettleAmount(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-white font-bold text-sm focus:outline-none focus:border-teal-400 font-tabular"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-200 mb-1">
                  {isBangla ? 'টাকা প্রদানের মাধ্যম *' : 'Payment Account / Method *'}
                </label>
                <select
                  value={settleMethod}
                  onChange={(e) => setSettleMethod(e.target.value as PaymentMethod)}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white focus:outline-none focus:border-teal-400"
                >
                  <option value="cash">{isBangla ? 'নগদ ক্যাশ ড্রয়ার (Cash Drawer)' : 'Cash Drawer'}</option>
                  <option value="bank">{isBangla ? 'ব্যাংক অ্যাকাউন্ট ট্রান্সফার / চেক' : 'Bank Transfer / Cheque'}</option>
                  <option value="bkash_merchant">{isBangla ? 'বিকাশ (bKash Payment)' : 'bKash'}</option>
                  <option value="nagad">{isBangla ? 'নগদ (Nagad)' : 'Nagad'}</option>
                </select>
              </div>

              <div>
                <label className="block font-medium text-slate-300 mb-1">
                  {isBangla ? 'নোট / চেক নং বা রেফারেন্স' : 'Reference / Remarks'}
                </label>
                <input
                  type="text"
                  placeholder={isBangla ? 'যেমন: চেক নং #10432 বা ভাউচার নং' : 'e.g. Cheque #10432'}
                  value={settleNotes}
                  onChange={(e) => setSettleNotes(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white focus:outline-none focus:border-teal-400"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setSettlingPayable(null)}
                  className="px-4 py-2 text-slate-400 hover:text-white"
                >
                  {isBangla ? 'বাতিল' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-teal-400 hover:bg-teal-300 text-slate-950 font-bold rounded-lg transition-colors shadow-sm"
                >
                  {isBangla ? 'পরিশোধ নিশ্চিত করুন' : 'Confirm Settlement'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 9. Modal: Add Supplier Bill */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm overflow-y-auto font-sans">
          <div className="w-full max-w-lg rounded-2xl bg-slate-900 border border-slate-800 shadow-2xl p-6 my-6">
            <div className="flex items-center justify-between pb-4 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <Truck className="w-5 h-5 text-teal-400" />
                <div>
                  <h3 className="font-bold text-white text-base">
                    {isBangla ? 'নতুন মহাজনের চালান / দেনা যোগ করুন' : 'Add New Supplier Bill'}
                  </h3>
                  <p className="text-xs text-slate-400">
                    {isBangla ? 'সাপ্লায়ারের চালানের দেনা ও পরিশোধের শর্ত' : 'Record purchase bill, payment terms & due date'}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsAddModalOpen(false)}
                className="text-slate-400 hover:text-white"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreatePayable} className="mt-4 space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-300 mb-1">
                    {isBangla ? 'বিল / চালান নম্বর' : 'Bill Number'}
                  </label>
                  <input
                    type="text"
                    value={newBillNumber}
                    onChange={(e) => setNewBillNumber(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white font-mono focus:outline-none focus:border-teal-400"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-300 mb-1">
                    {isBangla ? 'পরিশোধের শেষ তারিখ *' : 'Payment Due Date *'}
                  </label>
                  <input
                    type="date"
                    required
                    value={newDueDate}
                    onChange={(e) => setNewDueDate(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white focus:outline-none focus:border-teal-400"
                  />
                </div>
              </div>

              <div>
                <label className="block font-medium text-slate-300 mb-1">
                  {isBangla ? 'মহাজন / সরবরাহকারীর নাম *' : 'Supplier Name *'}
                </label>
                <input
                  type="text"
                  required
                  placeholder={isBangla ? 'যেমন: মেসার্স কাশেম ফুড ট্রেডার্স' : 'e.g. Kashem Food Traders'}
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm text-white focus:outline-none focus:border-teal-400"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-300 mb-1">
                    {isBangla ? 'ফোন নম্বর' : 'Phone Number'}
                  </label>
                  <input
                    type="text"
                    placeholder="017XXXXXXXX"
                    value={newPhone}
                    onChange={(e) => setNewPhone(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white font-mono focus:outline-none focus:border-teal-400"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-300 mb-1">
                    {isBangla ? 'ঠিকানা / মোকাম' : 'Location / Wholesaler Hub'}
                  </label>
                  <input
                    type="text"
                    placeholder={isBangla ? 'মৌলভীবাজার, ঢাকা' : 'Moulvibazar, Dhaka'}
                    value={newAddress}
                    onChange={(e) => setNewAddress(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white focus:outline-none focus:border-teal-400"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-200 mb-1">
                    {isBangla ? 'বিল / চালানের মোট টাকা *' : 'Bill Amount (BDT) *'}
                  </label>
                  <input
                    type="number"
                    required
                    min="1"
                    step="any"
                    placeholder="35000"
                    value={newAmount}
                    onChange={(e) => setNewAmount(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-sm text-white font-bold font-tabular focus:outline-none focus:border-teal-400"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-300 mb-1">
                    {isBangla ? 'খরচের ক্যাটাগরি' : 'Expense Category'}
                  </label>
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value as ExpenseCategory)}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white focus:outline-none focus:border-teal-400"
                  >
                    <option value="মালের ক্রয়মূল্য (COGS / Stock Purchase)">মালের ক্রয়মূল্য (COGS)</option>
                    <option value="দোকান ভাড়া ও বিদ্যুৎ (Shop Rent & Electricity)">দোকান ভাড়া ও বিদ্যুৎ</option>
                    <option value="প্যাকেজিং খরচ (Packaging)">প্যাকেজিং খরচ</option>
                    <option value="কুরিয়ার ও ডেলিভারি (Courier & Delivery)">কুরিয়ার ও ডেলিভারি</option>
                    <option value="অন্যান্য খরচ (Miscellaneous)">অন্যান্য খরচ</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-medium text-slate-300 mb-1">
                  {isBangla ? 'বাকির শর্ত ও পণ্যের বিবরণ' : 'Credit Terms & Goods Description'}
                </label>
                <input
                  type="text"
                  placeholder={isBangla ? 'যেমন: ১৫ দিন বাকি (৫০ বস্তা মিনিকেট চাল)' : 'e.g. 15-day credit for 50 bags of rice'}
                  value={newTerms}
                  onChange={(e) => setNewTerms(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white focus:outline-none focus:border-teal-400"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2 text-slate-400 hover:text-white"
                >
                  {isBangla ? 'বাতিল' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-teal-400 hover:bg-teal-300 text-slate-950 font-bold rounded-lg transition-colors shadow-sm"
                >
                  {isBangla ? 'চালান যোগ করুন' : 'Save Supplier Bill'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
