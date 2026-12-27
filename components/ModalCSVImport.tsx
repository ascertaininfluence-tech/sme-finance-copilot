'use client';

import React, { useState, useMemo, useRef } from 'react';
import { Transaction, PaymentMethod, ExpenseCategory } from '@/lib/types';
import { Language, DICTIONARY, formatTaka } from '@/lib/i18n';
import {
  parseCSVString,
  autoDetectColumnMappings,
  validateCSVRecords,
  downloadSampleCSVTemplate,
  ColumnMappingConfig,
  CandidateTransactionRecord,
  ValidationSummary,
} from '@/lib/csv-engine';
import {
  UploadCloud,
  FileSpreadsheet,
  Download,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  HelpCircle,
  ChevronRight,
  ArrowLeft,
  X,
  Check,
  AlertCircle,
  RefreshCw,
  FileText,
  Sliders,
  ShieldCheck,
  Info,
} from 'lucide-react';

interface ModalCSVImportProps {
  isOpen: boolean;
  onClose: () => void;
  existingTransactions: Transaction[];
  onImportTransactions: (imported: Transaction[]) => void;
  language: Language;
}

type ImportStep = 'upload' | 'mapping' | 'preview' | 'completed';

export function ModalCSVImport({
  isOpen,
  onClose,
  existingTransactions,
  onImportTransactions,
  language,
}: ModalCSVImportProps) {
  const isBangla = language === 'bn';

  // Modal Flow Step
  const [currentStep, setCurrentStep] = useState<ImportStep>('upload');

  // File state
  const [file, setFile] = useState<File | null>(null);
  const [csvRawText, setCsvRawText] = useState<string>('');
  const [parsedHeaders, setParsedHeaders] = useState<string[]>([]);
  const [parsedRows, setParsedRows] = useState<Record<string, string>[]>([]);
  const [parseError, setParseError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Column Mapping state
  const [columnMapping, setColumnMapping] = useState<ColumnMappingConfig>({
    date: '',
    description: '',
    amount: '',
    type: '',
    category: '',
    paymentMethod: '',
    referenceNumber: '',
    receiptNumber: '',
    defaultType: 'outflow',
    defaultPaymentMethod: 'cash',
  });

  // Validation & Review State
  const [validationSummary, setValidationSummary] = useState<ValidationSummary | null>(null);
  const [previewFilter, setPreviewFilter] = useState<'all' | 'valid' | 'duplicates' | 'errors'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Final summary state
  const [finalImportResult, setFinalImportResult] = useState<{
    importedCount: number;
    skippedDuplicateCount: number;
    rejectedErrorCount: number;
  } | null>(null);

  // Reset modal state
  const handleReset = () => {
    setCurrentStep('upload');
    setFile(null);
    setCsvRawText('');
    setParsedHeaders([]);
    setParsedRows([]);
    setParseError(null);
    setValidationSummary(null);
    setFinalImportResult(null);
    setPreviewFilter('all');
    setSearchQuery('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleClose = () => {
    handleReset();
    onClose();
  };

  // --------------------------------------------------------------------------
  // STEP 1: Handle File Upload
  // --------------------------------------------------------------------------
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    if (selected) {
      processSelectedFile(selected);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const dropped = e.dataTransfer.files?.[0];
    if (dropped) {
      processSelectedFile(dropped);
    }
  };

  const processSelectedFile = (selectedFile: File) => {
    if (!selectedFile.name.toLowerCase().endsWith('.csv')) {
      setParseError(
        isBangla
          ? 'অনুগ্রহ করে একটি বৈধ CSV (.csv) ফাইল আপলোড করুন।'
          : 'Please select a valid CSV (.csv) file.'
      );
      return;
    }

    setParseError(null);
    setFile(selectedFile);

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      setCsvRawText(text);

      const parsed = parseCSVString(text);
      if (parsed.errors.length > 0) {
        setParseError(parsed.errors.join(' '));
        return;
      }

      if (parsed.headers.length === 0 || parsed.rows.length === 0) {
        setParseError(
          isBangla
            ? 'ফাইলটিতে কোনো ডাটা পাওয়া যায়নি।'
            : 'No data rows found in the uploaded CSV file.'
        );
        return;
      }

      setParsedHeaders(parsed.headers);
      setParsedRows(parsed.rows);

      // Auto-detect mappings
      const detected = autoDetectColumnMappings(parsed.headers);
      setColumnMapping((prev) => ({
        ...prev,
        date: detected.date || parsed.headers[0] || '',
        description: detected.description || parsed.headers[1] || '',
        amount: detected.amount || parsed.headers[2] || '',
        type: detected.type || '',
        category: detected.category || '',
        paymentMethod: detected.paymentMethod || '',
        referenceNumber: detected.referenceNumber || '',
        receiptNumber: detected.receiptNumber || '',
      }));

      setCurrentStep('mapping');
    };

    reader.onerror = () => {
      setParseError(
        isBangla
          ? 'ফাইল পড়তে ব্যর্থ হয়েছে। আবার চেষ্টা করুন।'
          : 'Failed to read file. Please try again.'
      );
    };

    reader.readAsText(selectedFile, 'UTF-8');
  };

  // --------------------------------------------------------------------------
  // STEP 2: Proceed to Preview & Validation
  // --------------------------------------------------------------------------
  const handleProceedToPreview = () => {
    if (!columnMapping.date || !columnMapping.description || !columnMapping.amount) {
      alert(
        isBangla
          ? 'তারিখ (Date), বিবরণ (Description) এবং টাকার পরিমাণ (Amount) কলাম অবশ্যই নির্বাচন করতে হবে।'
          : 'Please map the required Date, Description, and Amount columns.'
      );
      return;
    }

    const summary = validateCSVRecords(parsedRows, columnMapping, existingTransactions);
    setValidationSummary(summary);
    setCurrentStep('preview');
  };

  // --------------------------------------------------------------------------
  // STEP 3: Record Selection & Confirmation
  // --------------------------------------------------------------------------
  const handleToggleSelectRow = (rowIndex: number) => {
    if (!validationSummary) return;

    setValidationSummary((prev) => {
      if (!prev) return prev;
      const updatedRecords = prev.records.map((r) => {
        if (r.rowIndex === rowIndex) {
          // Never allow invalid rows to be selected
          if (!r.isValid) return r;
          return { ...r, selectedForImport: !r.selectedForImport };
        }
        return r;
      });

      return {
        ...prev,
        records: updatedRecords,
      };
    });
  };

  const handleSelectAllValid = (select: boolean) => {
    if (!validationSummary) return;

    setValidationSummary((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        records: prev.records.map((r) => {
          if (!r.isValid) return { ...r, selectedForImport: false };
          return { ...r, selectedForImport: select };
        }),
      };
    });
  };

  const handleDeselectDuplicates = () => {
    if (!validationSummary) return;

    setValidationSummary((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        records: prev.records.map((r) => {
          if (r.isPotentialDuplicate) {
            return { ...r, selectedForImport: false };
          }
          return r;
        }),
      };
    });
  };

  // Confirm Import Execution
  const handleConfirmImport = () => {
    if (!validationSummary) return;

    const selectedRecords = validationSummary.records.filter(
      (r) => r.isValid && r.selectedForImport && r.parsed
    );

    if (selectedRecords.length === 0) {
      alert(
        isBangla
          ? 'ইমপোর্টের জন্য কোনো বৈধ লেনদেন নির্বাচন করা হয়নি।'
          : 'No valid records have been selected for import.'
      );
      return;
    }

    const transactionsToImport = selectedRecords.map((r) => r.parsed!);

    const skippedDuplicates = validationSummary.records.filter(
      (r) => r.isPotentialDuplicate && !r.selectedForImport
    ).length;

    const rejectedErrors = validationSummary.records.filter((r) => !r.isValid).length;

    // Execute import callback into application ledger
    onImportTransactions(transactionsToImport);

    setFinalImportResult({
      importedCount: transactionsToImport.length,
      skippedDuplicateCount: skippedDuplicates,
      rejectedErrorCount: rejectedErrors,
    });

    setCurrentStep('completed');
  };

  // Filtered preview records
  const displayedRecords = useMemo(() => {
    if (!validationSummary) return [];

    let list = validationSummary.records;

    if (previewFilter === 'valid') {
      list = list.filter((r) => r.isValid && !r.isPotentialDuplicate);
    } else if (previewFilter === 'duplicates') {
      list = list.filter((r) => r.isPotentialDuplicate);
    } else if (previewFilter === 'errors') {
      list = list.filter((r) => !r.isValid);
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter((r) => {
        const desc = r.parsed?.description || r.raw[columnMapping.description] || '';
        const amt = r.parsed?.amount?.toString() || r.raw[columnMapping.amount] || '';
        const date = r.parsed?.date || r.raw[columnMapping.date] || '';
        return (
          desc.toLowerCase().includes(q) ||
          amt.toLowerCase().includes(q) ||
          date.toLowerCase().includes(q)
        );
      });
    }

    return list;
  }, [validationSummary, previewFilter, searchQuery, columnMapping]);

  const selectedCount = useMemo(() => {
    if (!validationSummary) return 0;
    return validationSummary.records.filter((r) => r.selectedForImport && r.isValid).length;
  }, [validationSummary]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 overflow-y-auto select-none font-sans">
      <div className="bg-[#0C1527] border border-[#1E3A5F] rounded-2xl w-full max-w-4xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden animate-in fade-in zoom-in-95">
        {/* 1. Modal Header & Step Indicator */}
        <div className="p-4 sm:p-5 border-b border-[#1E3A5F] flex items-center justify-between gap-4 bg-[#081020]">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-teal-500/10 border border-teal-500/20 text-teal-400">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-white tracking-tight">
                  {isBangla ? 'CSV ফাইল থেকে লেনদেন ইমপোর্ট' : 'CSV Transaction Import & Reconciliation'}
                </h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-teal-500/10 text-teal-400 border border-teal-500/20">
                  {isBangla ? 'নিরাপদ যাচাইকরণ' : 'Zero-Silent Import'}
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                {isBangla
                  ? 'কলাম ম্যাপিং, তারিখ ও অর্থের সত্যতা যাচাই, ডুপ্লিকেট শনাক্তকরণ এবং চূড়ান্ত অনুমোদন।'
                  : 'Map columns, validate dates and amounts, review potential duplicates, and confirm.'}
              </p>
            </div>
          </div>

          <button
            onClick={handleClose}
            className="text-slate-400 hover:text-white p-1.5 rounded-lg hover:bg-[#132240] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 2. Visual Stepper Header */}
        <div className="px-6 py-2.5 bg-[#091122] border-b border-[#15233E] flex items-center justify-between text-xs text-slate-400 font-medium">
          <div className="flex items-center gap-2">
            <span
              className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold ${
                currentStep === 'upload'
                  ? 'bg-teal-400 text-slate-950'
                  : 'bg-teal-500/20 text-teal-300'
              }`}
            >
              1
            </span>
            <span className={currentStep === 'upload' ? 'text-white font-bold' : ''}>
              {isBangla ? 'ফাইল আপলোড' : 'Upload CSV'}
            </span>
          </div>

          <ChevronRight className="w-4 h-4 text-slate-600" />

          <div className="flex items-center gap-2">
            <span
              className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold ${
                currentStep === 'mapping'
                  ? 'bg-teal-400 text-slate-950'
                  : currentStep === 'preview' || currentStep === 'completed'
                  ? 'bg-teal-500/20 text-teal-300'
                  : 'bg-slate-800 text-slate-500'
              }`}
            >
              2
            </span>
            <span className={currentStep === 'mapping' ? 'text-white font-bold' : ''}>
              {isBangla ? 'কলাম ম্যাপিং' : 'Map Columns'}
            </span>
          </div>

          <ChevronRight className="w-4 h-4 text-slate-600" />

          <div className="flex items-center gap-2">
            <span
              className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold ${
                currentStep === 'preview'
                  ? 'bg-teal-400 text-slate-950'
                  : currentStep === 'completed'
                  ? 'bg-teal-500/20 text-teal-300'
                  : 'bg-slate-800 text-slate-500'
              }`}
            >
              3
            </span>
            <span className={currentStep === 'preview' ? 'text-white font-bold' : ''}>
              {isBangla ? 'যাচাই ও ডুপ্লিকেট রিভিউ' : 'Validate & Review'}
            </span>
          </div>
        </div>

        {/* 3. Modal Body Steps */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-6">
          {/* =================================================================
              STEP 1: UPLOAD & SAMPLE TEMPLATE
          ================================================================== */}
          {currentStep === 'upload' && (
            <div className="space-y-6">
              {/* Dropzone */}
              <div
                onDragOver={(e) => e.preventDefault()}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                className="p-8 border-2 border-dashed border-[#1E3A5F] hover:border-teal-400/60 rounded-2xl bg-[#091122]/70 hover:bg-[#0C1527] transition-all flex flex-col items-center justify-center text-center cursor-pointer group"
              >
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleFileChange}
                  accept=".csv,text/csv"
                  className="hidden"
                />
                <div className="p-4 rounded-2xl bg-teal-500/10 text-teal-400 group-hover:scale-110 transition-transform mb-3 border border-teal-500/20">
                  <UploadCloud className="w-8 h-8" />
                </div>
                <h4 className="text-sm font-bold text-white mb-1">
                  {isBangla ? 'CSV ফাইল ড্র্যাগ করুন অথবা ক্লিক করে ব্রাউজ করুন' : 'Click to upload or drag and drop CSV file'}
                </h4>
                <p className="text-xs text-slate-400 max-w-md">
                  {isBangla
                    ? 'এক্সেল, গুগল শিট বা ব্যাংক স্টেটমেন্ট থেকে এক্সপোর্ট করা CSV ফাইল নির্বাচন করুন (RFC 4180 ও UTF-8 বাংলা সমর্থিত)।'
                    : 'Supports exported CSV files from Excel, Google Sheets, or Bank/MFS portals (UTF-8 & Bengali supported).'}
                </p>
              </div>

              {parseError && (
                <div className="p-3.5 rounded-xl bg-rose-950/40 border border-rose-800/60 text-rose-200 text-xs flex items-center gap-2.5">
                  <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                  <span>{parseError}</span>
                </div>
              )}

              {/* Sample Template & Guidelines Card */}
              <div className="p-4 rounded-xl bg-[#081226] border border-[#152A4A] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Download className="w-4 h-4 text-teal-400" />
                    <span className="text-xs font-bold text-white">
                      {isBangla ? 'নমুনা CSV টেমপ্লেট ডাউনলোড করুন' : 'Download Sample CSV Template'}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 leading-relaxed max-w-xl">
                    {isBangla
                      ? 'সঠিক কলাম ফরম্যাট (Date, Description, Amount, Type, Category, Method) দেখতে প্রস্তুতকৃত নমুনা ফাইলটি নামিয়ে নিন।'
                      : 'Download our pre-configured CSV template containing standard Bengali SME transactions for reference.'}
                  </p>
                </div>

                <button
                  onClick={() => downloadSampleCSVTemplate()}
                  className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-950 bg-teal-400 hover:bg-teal-300 rounded-lg transition-colors whitespace-nowrap shadow-sm shrink-0"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{isBangla ? 'টেমপ্লেট ডাউনলোড' : 'Download Template'}</span>
                </button>
              </div>

              {/* Security & Zero Silent Import Guarantee */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-[#091122] border border-[#15233E] space-y-1">
                  <div className="flex items-center gap-1.5 text-teal-400 font-semibold">
                    <ShieldCheck className="w-4 h-4" />
                    <span>{isBangla ? 'ফর্মুলা ইনজেকশন মুক্ত' : 'Injection Protected'}</span>
                  </div>
                  <p className="text-[11px] text-slate-400">
                    {isBangla
                      ? 'ক্ষতিকর এক্সেল কোড (=, +, -, @) স্বয়ংক্রিয়ভাবে ফিল্টার ও স্যানিটাইজ করা হয়।'
                      : 'OWASP sanitization neutralizes formula injection triggers in text cells.'}
                  </p>
                </div>

                <div className="p-3 rounded-xl bg-[#091122] border border-[#15233E] space-y-1">
                  <div className="flex items-center gap-1.5 text-amber-400 font-semibold">
                    <AlertTriangle className="w-4 h-4" />
                    <span>{isBangla ? 'ডুপ্লিকেট শনাক্তকরণ' : 'Duplicate Detection'}</span>
                  </div>
                  <p className="text-[11px] text-slate-400">
                    {isBangla
                      ? 'পূর্বের এন্ট্রির সাথে তারিখ, বিবরণ ও টাকা মিললে সতর্ক করা হয়।'
                      : 'Scans against saved records and highlights potential duplicates.'}
                  </p>
                </div>

                <div className="p-3 rounded-xl bg-[#091122] border border-[#15233E] space-y-1">
                  <div className="flex items-center gap-1.5 text-sky-400 font-semibold">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{isBangla ? 'নীরবে কোনো ভুল এন্ট্রি নয়' : 'Zero Silent Imports'}</span>
                  </div>
                  <p className="text-[11px] text-slate-400">
                    {isBangla
                      ? 'ভুল বা অপর্যালোচিত কোনো রেকর্ড স্বয়ংক্রিয়ভাবে সংরক্ষিত হবে না।'
                      : 'Invalid rows are isolated with clear line errors before confirmation.'}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* =================================================================
              STEP 2: MAP COLUMNS
          ================================================================== */}
          {currentStep === 'mapping' && (
            <div className="space-y-6">
              <div className="flex items-center justify-between pb-2 border-b border-[#1E3A5F]">
                <div>
                  <h4 className="text-sm font-bold text-white">
                    {isBangla ? 'CSV কলামের সাথে লেজারের ফিল্ড মেলান' : 'Map CSV Headers to Ledger Fields'}
                  </h4>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {isBangla
                      ? `আপলোডকৃত ফাইলে ${parsedRows.length}টি রো এবং ${parsedHeaders.length}টি কলাম পাওয়া গেছে।`
                      : `Found ${parsedRows.length} rows and ${parsedHeaders.length} headers in "${file?.name}".`}
                  </p>
                </div>

                <button
                  onClick={() => setCurrentStep('upload')}
                  className="text-xs text-slate-400 hover:text-white flex items-center gap-1"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>{isBangla ? 'ফাইল বদলান' : 'Change File'}</span>
                </button>
              </div>

              {/* Column Mapping Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* 1. Date (Required) */}
                <div className="p-3.5 rounded-xl bg-[#091122] border border-[#15233E] space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-white flex items-center gap-1">
                      <span>{isBangla ? 'তারিখ (Date) *' : 'Transaction Date *'}</span>
                      <span className="text-rose-400">*</span>
                    </label>
                    <span className="text-[10px] text-slate-400">YYYY-MM-DD / DD/MM/YYYY</span>
                  </div>
                  <select
                    value={columnMapping.date}
                    onChange={(e) => setColumnMapping({ ...columnMapping, date: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg bg-[#0C1527] border border-[#1E3A5F] text-xs text-slate-200 focus:outline-none focus:border-teal-400"
                  >
                    <option value="">{isBangla ? '-- কলাম নির্বাচন করুন --' : '-- Select Column --'}</option>
                    {parsedHeaders.map((h) => (
                      <option key={h} value={h}>
                        {h}
                      </option>
                    ))}
                  </select>
                </div>

                {/* 2. Description (Required) */}
                <div className="p-3.5 rounded-xl bg-[#091122] border border-[#15233E] space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-white flex items-center gap-1">
                      <span>{isBangla ? 'বিবরণ (Description) *' : 'Description / Particulars *'}</span>
                      <span className="text-rose-400">*</span>
                    </label>
                    <span className="text-[10px] text-slate-400">Text</span>
                  </div>
                  <select
                    value={columnMapping.description}
                    onChange={(e) => setColumnMapping({ ...columnMapping, description: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg bg-[#0C1527] border border-[#1E3A5F] text-xs text-slate-200 focus:outline-none focus:border-teal-400"
                  >
                    <option value="">{isBangla ? '-- কলাম নির্বাচন করুন --' : '-- Select Column --'}</option>
                    {parsedHeaders.map((h) => (
                      <option key={h} value={h}>
                        {h}
                      </option>
                    ))}
                  </select>
                </div>

                {/* 3. Amount (Required) */}
                <div className="p-3.5 rounded-xl bg-[#091122] border border-[#15233E] space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-white flex items-center gap-1">
                      <span>{isBangla ? 'টাকার পরিমাণ (Amount) *' : 'Amount (BDT) *'}</span>
                      <span className="text-rose-400">*</span>
                    </label>
                    <span className="text-[10px] text-slate-400">Number (&gt; 0)</span>
                  </div>
                  <select
                    value={columnMapping.amount}
                    onChange={(e) => setColumnMapping({ ...columnMapping, amount: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg bg-[#0C1527] border border-[#1E3A5F] text-xs text-slate-200 focus:outline-none focus:border-teal-400"
                  >
                    <option value="">{isBangla ? '-- কলাম নির্বাচন করুন --' : '-- Select Column --'}</option>
                    {parsedHeaders.map((h) => (
                      <option key={h} value={h}>
                        {h}
                      </option>
                    ))}
                  </select>
                </div>

                {/* 4. Type (Optional or Fallback) */}
                <div className="p-3.5 rounded-xl bg-[#091122] border border-[#15233E] space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-white">
                      {isBangla ? 'ধরন (Type: Inflow / Outflow)' : 'Type (Inflow / Outflow)'}
                    </label>
                    <span className="text-[10px] text-slate-400">
                      {isBangla ? 'ঐচ্ছিক' : 'Optional'}
                    </span>
                  </div>
                  <select
                    value={columnMapping.type || ''}
                    onChange={(e) => setColumnMapping({ ...columnMapping, type: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg bg-[#0C1527] border border-[#1E3A5F] text-xs text-slate-200 focus:outline-none focus:border-teal-400"
                  >
                    <option value="">{isBangla ? '-- কলাম না থাকলে ডিফল্ট ব্যবহার করুন --' : '-- No column (use default below) --'}</option>
                    {parsedHeaders.map((h) => (
                      <option key={h} value={h}>
                        {h}
                      </option>
                    ))}
                  </select>
                </div>

                {/* 5. Category (Optional) */}
                <div className="p-3.5 rounded-xl bg-[#091122] border border-[#15233E] space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-white">
                      {isBangla ? 'খরচ/আয় খাত (Category)' : 'Category / Account Head'}
                    </label>
                    <span className="text-[10px] text-slate-400">
                      {isBangla ? 'ঐচ্ছিক' : 'Optional'}
                    </span>
                  </div>
                  <select
                    value={columnMapping.category || ''}
                    onChange={(e) => setColumnMapping({ ...columnMapping, category: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg bg-[#0C1527] border border-[#1E3A5F] text-xs text-slate-200 focus:outline-none focus:border-teal-400"
                  >
                    <option value="">{isBangla ? '-- অটো-ক্যাটাগরি নির্ধারণ --' : '-- Auto-categorize --'}</option>
                    {parsedHeaders.map((h) => (
                      <option key={h} value={h}>
                        {h}
                      </option>
                    ))}
                  </select>
                </div>

                {/* 6. Payment Method (Optional) */}
                <div className="p-3.5 rounded-xl bg-[#091122] border border-[#15233E] space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-white">
                      {isBangla ? 'পেমেন্ট মাধ্যম (Payment Method)' : 'Payment Method / Wallet'}
                    </label>
                    <span className="text-[10px] text-slate-400">
                      {isBangla ? 'ঐচ্ছিক' : 'Optional'}
                    </span>
                  </div>
                  <select
                    value={columnMapping.paymentMethod || ''}
                    onChange={(e) => setColumnMapping({ ...columnMapping, paymentMethod: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg bg-[#0C1527] border border-[#1E3A5F] text-xs text-slate-200 focus:outline-none focus:border-teal-400"
                  >
                    <option value="">{isBangla ? '-- ডিফল্ট পেমেন্ট মাধ্যম ব্যবহার করুন --' : '-- Use default method below --'}</option>
                    {parsedHeaders.map((h) => (
                      <option key={h} value={h}>
                        {h}
                      </option>
                    ))}
                  </select>
                </div>

                {/* 7. Reference / Voucher (Optional) */}
                <div className="p-3.5 rounded-xl bg-[#091122] border border-[#15233E] space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-white">
                      {isBangla ? 'ভাউচার / রেফারেন্স নম্বর' : 'Reference / Voucher Number'}
                    </label>
                    <span className="text-[10px] text-slate-400">
                      {isBangla ? 'ঐচ্ছিক' : 'Optional'}
                    </span>
                  </div>
                  <select
                    value={columnMapping.referenceNumber || ''}
                    onChange={(e) => setColumnMapping({ ...columnMapping, referenceNumber: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg bg-[#0C1527] border border-[#1E3A5F] text-xs text-slate-200 focus:outline-none focus:border-teal-400"
                  >
                    <option value="">{isBangla ? '-- কোনো রেফারেন্স নেই --' : '-- None --'}</option>
                    {parsedHeaders.map((h) => (
                      <option key={h} value={h}>
                        {h}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Fallback Defaults for missing columns */}
              <div className="p-4 rounded-xl bg-[#081226] border border-[#152A4A] space-y-3">
                <span className="text-xs font-bold text-white block">
                  {isBangla ? 'অনুপস্থিত কলামের ডিফল্ট মান (Fallback Defaults)' : 'Fallback Defaults for Missing Columns'}
                </span>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div>
                    <label className="text-slate-400 block mb-1">
                      {isBangla ? 'কলাম না থাকলে ডিফল্ট লেনদেনের ধরন:' : 'Default Type (if column unmapped):'}
                    </label>
                    <select
                      value={columnMapping.defaultType || 'outflow'}
                      onChange={(e) =>
                        setColumnMapping({
                          ...columnMapping,
                          defaultType: e.target.value as 'inflow' | 'outflow',
                        })
                      }
                      className="w-full px-3 py-1.5 rounded-lg bg-[#0C1527] border border-[#1E3A5F] text-xs text-slate-200"
                    >
                      <option value="outflow">{isBangla ? 'খরচ / ব্যয় (Outflow)' : 'Expense / Outflow'}</option>
                      <option value="inflow">{isBangla ? 'জমা / আয় (Inflow)' : 'Income / Inflow'}</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-slate-400 block mb-1">
                      {isBangla ? 'কলাম না থাকলে ডিফল্ট পেমেন্ট মাধ্যম:' : 'Default Payment Method:'}
                    </label>
                    <select
                      value={columnMapping.defaultPaymentMethod || 'cash'}
                      onChange={(e) =>
                        setColumnMapping({
                          ...columnMapping,
                          defaultPaymentMethod: e.target.value as PaymentMethod,
                        })
                      }
                      className="w-full px-3 py-1.5 rounded-lg bg-[#0C1527] border border-[#1E3A5F] text-xs text-slate-200"
                    >
                      <option value="cash">নগদ ক্যাশ (Cash in Hand)</option>
                      <option value="bkash_merchant">বিকাশ মার্চেন্ট (bKash Merchant)</option>
                      <option value="bkash_personal">বিকাশ পার্সোনাল (bKash Personal)</option>
                      <option value="nagad">নগদ (Nagad MFS)</option>
                      <option value="bank">ব্যাংক একাউন্ট (Bank Account)</option>
                    </select>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* =================================================================
              STEP 3: PREVIEW, VALIDATION, DUPLICATES & CONFIRMATION
          ================================================================== */}
          {currentStep === 'preview' && validationSummary && (
            <div className="space-y-5">
              {/* Summary KPIs */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3.5 rounded-xl bg-[#091122] border border-[#15233E]">
                  <div className="text-xs text-slate-400">
                    {isBangla ? 'মোট রো' : 'Total Rows'}
                  </div>
                  <div className="text-lg font-bold text-white font-tabular mt-0.5">
                    {validationSummary.totalRows}
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-[#091122] border border-teal-500/30">
                  <div className="text-xs text-teal-400 flex items-center justify-between">
                    <span>{isBangla ? 'বৈধ ও প্রস্তুত' : 'Ready to Import'}</span>
                    <CheckCircle2 className="w-3.5 h-3.5 text-teal-400" />
                  </div>
                  <div className="text-lg font-bold text-teal-300 font-tabular mt-0.5">
                    {validationSummary.validCount - validationSummary.duplicateCount}
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-[#091122] border border-amber-500/30">
                  <div className="text-xs text-amber-400 flex items-center justify-between">
                    <span>{isBangla ? 'সম্ভাব্য ডুপ্লিকেট' : 'Duplicates'}</span>
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
                  </div>
                  <div className="text-lg font-bold text-amber-300 font-tabular mt-0.5">
                    {validationSummary.duplicateCount}
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-[#091122] border border-rose-500/30">
                  <div className="text-xs text-rose-400 flex items-center justify-between">
                    <span>{isBangla ? 'ত্রুটিযুক্ত রো' : 'Errors / Rejected'}</span>
                    <XCircle className="w-3.5 h-3.5 text-rose-400" />
                  </div>
                  <div className="text-lg font-bold text-rose-400 font-tabular mt-0.5">
                    {validationSummary.invalidCount}
                  </div>
                </div>
              </div>

              {/* Zero Silent Import Notice */}
              {validationSummary.invalidCount > 0 && (
                <div className="p-3 rounded-xl bg-rose-950/30 border border-rose-800/40 text-xs text-rose-300 flex items-start gap-2.5">
                  <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold block">
                      {isBangla
                        ? `${validationSummary.invalidCount}টি রো-তে তারিখ বা টাকার পরিমাণে অসঙ্গতি রয়েছে!`
                        : `${validationSummary.invalidCount} row(s) contain invalid dates or amounts.`}
                    </span>
                    <p className="text-[11px] text-rose-300/80 mt-0.5">
                      {isBangla
                        ? 'নীতিমালা অনুযায়ী ভুল বা অপর্যালোচিত ডাটা স্বয়ংক্রিয়ভাবে বাদ দেওয়া হয়েছে। শুধুমাত্র অনুমোদিত ও টিকচিহ্নিত বৈধ রেকর্ডই ইমপোর্ট করা যাবে।'
                        : 'Invalid rows are strictly excluded. Only valid, verified rows can be imported.'}
                    </p>
                  </div>
                </div>
              )}

              {/* Filter Tabs & Bulk Actions */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-1">
                {/* Filter Pills */}
                <div className="flex items-center gap-1.5 p-1 bg-[#091122] rounded-xl border border-[#15233E] text-xs font-medium overflow-x-auto">
                  <button
                    onClick={() => setPreviewFilter('all')}
                    className={`px-3 py-1.5 rounded-lg transition-colors whitespace-nowrap ${
                      previewFilter === 'all'
                        ? 'bg-[#111D35] text-white font-semibold'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {isBangla ? `সব (${validationSummary.totalRows})` : `All (${validationSummary.totalRows})`}
                  </button>
                  <button
                    onClick={() => setPreviewFilter('valid')}
                    className={`px-3 py-1.5 rounded-lg transition-colors whitespace-nowrap ${
                      previewFilter === 'valid'
                        ? 'bg-teal-500/20 text-teal-300 font-semibold border border-teal-500/30'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {isBangla
                      ? `বৈধ (${validationSummary.validCount - validationSummary.duplicateCount})`
                      : `Valid (${validationSummary.validCount - validationSummary.duplicateCount})`}
                  </button>
                  <button
                    onClick={() => setPreviewFilter('duplicates')}
                    className={`px-3 py-1.5 rounded-lg transition-colors whitespace-nowrap ${
                      previewFilter === 'duplicates'
                        ? 'bg-amber-500/20 text-amber-300 font-semibold border border-amber-500/30'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {isBangla
                      ? `ডুপ্লিকেট (${validationSummary.duplicateCount})`
                      : `Duplicates (${validationSummary.duplicateCount})`}
                  </button>
                  {validationSummary.invalidCount > 0 && (
                    <button
                      onClick={() => setPreviewFilter('errors')}
                      className={`px-3 py-1.5 rounded-lg transition-colors whitespace-nowrap ${
                        previewFilter === 'errors'
                          ? 'bg-rose-500/20 text-rose-300 font-semibold border border-rose-500/30'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {isBangla
                        ? `ত্রুটিযুক্ত (${validationSummary.invalidCount})`
                        : `Errors (${validationSummary.invalidCount})`}
                    </button>
                  )}
                </div>

                {/* Bulk Selection Buttons */}
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleSelectAllValid(true)}
                    className="px-2.5 py-1 text-[11px] font-semibold text-slate-300 bg-[#0C1527] hover:bg-[#132240] border border-[#1E3A5F] rounded-lg transition-colors whitespace-nowrap"
                  >
                    {isBangla ? 'সব বৈধ নির্বাচন' : 'Select All Valid'}
                  </button>
                  <button
                    onClick={handleDeselectDuplicates}
                    className="px-2.5 py-1 text-[11px] font-semibold text-amber-300 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 rounded-lg transition-colors whitespace-nowrap"
                  >
                    {isBangla ? 'ডুপ্লিকেট বাদ দিন' : 'Deselect Duplicates'}
                  </button>
                </div>
              </div>

              {/* Records Table Preview */}
              <div className="border border-[#1E3A5F] rounded-xl overflow-hidden bg-[#091122]">
                <div className="overflow-x-auto max-h-72">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead className="sticky top-0 bg-[#070D1E] border-b border-[#1E3A5F] text-[11px] text-slate-400 font-semibold z-10">
                      <tr>
                        <th className="p-2.5 w-10 text-center">
                          <Check className="w-3.5 h-3.5 mx-auto text-slate-500" />
                        </th>
                        <th className="p-2.5 w-16">{isBangla ? 'রো' : 'Row'}</th>
                        <th className="p-2.5">{isBangla ? 'অবস্থা' : 'Status'}</th>
                        <th className="p-2.5">{isBangla ? 'তারিখ' : 'Date'}</th>
                        <th className="p-2.5">{isBangla ? 'বিবরণ' : 'Description'}</th>
                        <th className="p-2.5">{isBangla ? 'ধরন' : 'Type'}</th>
                        <th className="p-2.5 text-right">{isBangla ? 'পরিমাণ (BDT)' : 'Amount (BDT)'}</th>
                        <th className="p-2.5">{isBangla ? 'খাত / মাধ্যম' : 'Category / Method'}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#15233E]/60 text-slate-300">
                      {displayedRecords.length === 0 ? (
                        <tr>
                          <td colSpan={8} className="p-6 text-center text-slate-500">
                            {isBangla ? 'কোনো রেকর্ড পাওয়া যায়নি।' : 'No records match filter.'}
                          </td>
                        </tr>
                      ) : (
                        displayedRecords.map((r) => {
                          const isDup = r.isPotentialDuplicate;
                          const isErr = !r.isValid;

                          return (
                            <tr
                              key={r.rowIndex}
                              className={`transition-colors ${
                                isErr
                                  ? 'bg-rose-950/15 opacity-70'
                                  : isDup
                                  ? 'bg-amber-950/15'
                                  : r.selectedForImport
                                  ? 'bg-teal-950/10'
                                  : 'hover:bg-[#0C1527]'
                              }`}
                            >
                              {/* Checkbox */}
                              <td className="p-2.5 text-center">
                                <input
                                  type="checkbox"
                                  disabled={isErr}
                                  checked={r.selectedForImport}
                                  onChange={() => handleToggleSelectRow(r.rowIndex)}
                                  className="accent-teal-400 rounded cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
                                />
                              </td>

                              {/* Row Index */}
                              <td className="p-2.5 font-mono text-[10px] text-slate-500">
                                #{r.rowIndex}
                              </td>

                              {/* Status Pill */}
                              <td className="p-2.5 whitespace-nowrap">
                                {isErr ? (
                                  <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-rose-400 bg-rose-500/10 px-2 py-0.5 rounded border border-rose-500/20">
                                    <XCircle className="w-3 h-3" />
                                    <span>{isBangla ? 'ত্রুটি' : 'Error'}</span>
                                  </span>
                                ) : isDup ? (
                                  <span
                                    className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-300 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/20"
                                    title={isBangla ? r.duplicateReasonBn : r.duplicateReason}
                                  >
                                    <AlertTriangle className="w-3 h-3" />
                                    <span>{isBangla ? 'ডুপ্লিকেট' : 'Duplicate'}</span>
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-teal-400 bg-teal-500/10 px-2 py-0.5 rounded border border-teal-500/20">
                                    <CheckCircle2 className="w-3 h-3" />
                                    <span>{isBangla ? 'সঠিক' : 'Valid'}</span>
                                  </span>
                                )}
                              </td>

                              {/* Date */}
                              <td className="p-2.5 font-tabular whitespace-nowrap text-xs">
                                {r.parsed?.date || r.raw[columnMapping.date] || (
                                  <span className="text-rose-400 italic">Empty</span>
                                )}
                              </td>

                              {/* Description & Errors */}
                              <td className="p-2.5 max-w-xs">
                                <div className="truncate font-medium text-white">
                                  {r.parsed?.description || r.raw[columnMapping.description]}
                                </div>
                                {isErr && (
                                  <div className="text-[10px] text-rose-400 mt-0.5">
                                    {r.errors.map((e) => (isBangla ? e.messageBn : e.message)).join(', ')}
                                  </div>
                                )}
                                {isDup && (
                                  <div className="text-[10px] text-amber-400/90 mt-0.5 truncate">
                                    {isBangla ? r.duplicateReasonBn : r.duplicateReason}
                                  </div>
                                )}
                              </td>

                              {/* Type */}
                              <td className="p-2.5 whitespace-nowrap">
                                <span
                                  className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                                    r.parsed?.type === 'inflow'
                                      ? 'text-teal-400 bg-teal-500/10'
                                      : 'text-rose-400 bg-rose-500/10'
                                  }`}
                                >
                                  {r.parsed?.type === 'inflow'
                                    ? isBangla
                                      ? 'জমা'
                                      : 'Inflow'
                                    : isBangla
                                    ? 'খরচ'
                                    : 'Outflow'}
                                </span>
                              </td>

                              {/* Amount */}
                              <td className="p-2.5 text-right font-tabular font-bold whitespace-nowrap">
                                {r.parsed?.amount !== undefined ? (
                                  formatTaka(r.parsed.amount, language)
                                ) : (
                                  <span className="text-rose-400 font-normal">
                                    {r.raw[columnMapping.amount] || 'Invalid'}
                                  </span>
                                )}
                              </td>

                              {/* Category / Method */}
                              <td className="p-2.5 text-slate-400 text-[11px] truncate max-w-[140px]">
                                {r.parsed?.category} · {r.parsed?.paymentMethod}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* =================================================================
              STEP 4: COMPLETED SUMMARY
          ================================================================== */}
          {currentStep === 'completed' && finalImportResult && (
            <div className="py-6 flex flex-col items-center justify-center text-center space-y-4">
              <div className="w-14 h-14 rounded-full bg-teal-500/10 border border-teal-500/30 text-teal-400 flex items-center justify-center shadow-lg">
                <CheckCircle2 className="w-8 h-8" />
              </div>

              <div>
                <h4 className="text-lg font-bold text-white">
                  {isBangla ? 'ইমপোর্ট সফলভাবে সম্পন্ন হয়েছে!' : 'Import Completed Successfully!'}
                </h4>
                <p className="text-xs text-slate-400 mt-1 max-w-md">
                  {isBangla
                    ? 'আপনার নির্বাচিত লেনদেনগুলো ক্যাশ লেজার এবং ওয়ালেট ব্যালেন্সে সঠিকভাবে যুক্ত হয়েছে।'
                    : 'Your verified transactions have been committed to the Cash Ledger.'}
                </p>
              </div>

              {/* Stats card */}
              <div className="grid grid-cols-3 gap-3 w-full max-w-md pt-2">
                <div className="p-3 rounded-xl bg-[#091122] border border-teal-500/30">
                  <span className="text-[11px] text-slate-400 block">
                    {isBangla ? 'যুক্ত হয়েছে' : 'Imported'}
                  </span>
                  <span className="text-xl font-bold text-teal-400 font-tabular">
                    {finalImportResult.importedCount}
                  </span>
                </div>

                <div className="p-3 rounded-xl bg-[#091122] border border-[#15233E]">
                  <span className="text-[11px] text-slate-400 block">
                    {isBangla ? 'বাদ পড়েছে (ডুপ্লিকেট)' : 'Duplicates Skipped'}
                  </span>
                  <span className="text-xl font-bold text-amber-300 font-tabular">
                    {finalImportResult.skippedDuplicateCount}
                  </span>
                </div>

                <div className="p-3 rounded-xl bg-[#091122] border border-[#15233E]">
                  <span className="text-[11px] text-slate-400 block">
                    {isBangla ? 'বাতিল রো' : 'Errors Rejected'}
                  </span>
                  <span className="text-xl font-bold text-slate-400 font-tabular">
                    {finalImportResult.rejectedErrorCount}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* 4. Modal Footer Controls */}
        <div className="p-4 sm:p-5 border-t border-[#1E3A5F] bg-[#081020] flex items-center justify-between gap-3">
          {currentStep === 'upload' && (
            <div className="flex items-center justify-between w-full">
              <span className="text-xs text-slate-500">
                {isBangla ? 'প্রয়োজনীয় কলাম: Date, Description, Amount' : 'Required headers: Date, Description, Amount'}
              </span>
              <button
                type="button"
                onClick={handleClose}
                className="px-4 py-2 text-xs font-semibold text-slate-400 hover:text-white transition-colors"
              >
                {isBangla ? 'বন্ধ করুন' : 'Cancel'}
              </button>
            </div>
          )}

          {currentStep === 'mapping' && (
            <div className="flex items-center justify-between w-full">
              <button
                type="button"
                onClick={() => setCurrentStep('upload')}
                className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-400 hover:text-white transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>{isBangla ? 'পেছনে' : 'Back'}</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleClose}
                  className="px-3.5 py-2 text-xs font-semibold text-slate-400 hover:text-white transition-colors"
                >
                  {isBangla ? 'বাতিল' : 'Cancel'}
                </button>
                <button
                  type="button"
                  onClick={handleProceedToPreview}
                  className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-950 bg-teal-400 hover:bg-teal-300 rounded-lg transition-colors shadow-sm"
                >
                  <span>{isBangla ? 'যাচাই ও রিভিউ এগিয়ে যান' : 'Proceed to Validation'}</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          {currentStep === 'preview' && (
            <div className="flex items-center justify-between w-full">
              <button
                type="button"
                onClick={() => setCurrentStep('mapping')}
                className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-400 hover:text-white transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>{isBangla ? 'ম্যাপিং পরিবর্তন' : 'Edit Mapping'}</span>
              </button>

              <div className="flex items-center gap-3">
                <div className="text-xs text-slate-400 hidden sm:block">
                  <span className="font-bold text-white">{selectedCount}</span>{' '}
                  {isBangla ? 'টি রেকর্ড নির্বাচিত' : 'records selected'}
                </div>

                <button
                  type="button"
                  onClick={handleConfirmImport}
                  disabled={selectedCount === 0}
                  className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-950 bg-teal-400 hover:bg-teal-300 disabled:opacity-40 disabled:cursor-not-allowed rounded-lg transition-colors shadow-sm"
                >
                  <Check className="w-4 h-4" />
                  <span>
                    {isBangla
                      ? `নিশ্চিত করুন (${selectedCount}টি এন্ট্রি)`
                      : `Confirm Import (${selectedCount} Records)`}
                  </span>
                </button>
              </div>
            </div>
          )}

          {currentStep === 'completed' && (
            <div className="flex items-center justify-end w-full gap-2">
              <button
                type="button"
                onClick={handleReset}
                className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-300 bg-[#0C1527] hover:bg-[#132240] border border-[#1E3A5F] rounded-lg transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>{isBangla ? 'আরেকটি ফাইল ইমপোর্ট' : 'Import Another File'}</span>
              </button>

              <button
                type="button"
                onClick={handleClose}
                className="px-4 py-2 text-xs font-semibold text-slate-950 bg-teal-400 hover:bg-teal-300 rounded-lg transition-colors shadow-sm"
              >
                {isBangla ? 'লেজারে ফিরে যান' : 'Done & Return to Ledger'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
