import { AppSettings, BusinessProfile, CustomerDue, PaymentRecord } from './types';
import { Language, formatTaka, formatDateBD, toBengaliNumerals, getCurrencyMeta } from './i18n';
import {
  ReportTabKey,
  ReportingPeriodRange,
  ProfitAndLossReportData,
  CashFlowReportData,
  ExpenseBreakdownReportData,
  BudgetPerformanceReportData,
  ReceivablesAgingReportData,
  PayablesAgingReportData,
  LoanScheduleReportData,
  TransactionLedgerReportData,
} from './reports-engine';
import { LEGAL_DISCLAIMER_BN, LEGAL_DISCLAIMER_EN } from './legal-disclaimer';

export interface PdfImagePage {
  dataUrl: string;
  widthPx: number;
  heightPx: number;
}

interface PdfKpiCard {
  label: string;
  value: string;
  tone?: 'neutral' | 'positive' | 'negative' | 'accent';
}

interface PdfTableColumn {
  header: string;
  widthRatio: number;
  align?: 'left' | 'right' | 'center';
}

interface PdfReportDocSpec {
  title: string;
  subtitle: string;
  periodText: string;
  kpis: PdfKpiCard[];
  columns: PdfTableColumn[];
  rows: { cells: string[]; tone?: 'normal' | 'bold' | 'positive' | 'negative' | 'muted' }[];
  basisTitle: string;
  basisText: string;
  filename: string;
}

const A4_PX_W = 1240; // 150 DPI A4 width
const A4_PX_H = 1754; // 150 DPI A4 height
const A4_PT_W = 595.28;
const A4_PT_H = 841.89;
const MARGIN_X = 64;
const FONT_FAMILY = "'Hind Siliguri', 'Noto Sans Bengali', 'Segoe UI', Roboto, Arial, sans-serif";

function decodeBase64ToUint8Array(base64: string): Uint8Array {
  if (typeof atob === 'function') {
    const bin = atob(base64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
      out[i] = bin.charCodeAt(i);
    }
    return out;
  }
  return new Uint8Array(Buffer.from(base64, 'base64'));
}

function encodeAscii(str: string): Uint8Array {
  const out = new Uint8Array(str.length);
  for (let i = 0; i < str.length; i++) {
    out[i] = str.charCodeAt(i) & 0xff;
  }
  return out;
}

/**
 * Pure TypeScript PDF-1.4 builder that embeds high-DPI JPEG pages (with rendered Bengali Unicode text)
 * into a multi-page A4 PDF binary without needing external PDF fonts or html2canvas.
 */
export function buildPdfFromJpegDataUrls(pages: PdfImagePage[]): Uint8Array {
  if (!pages || pages.length === 0) {
    throw new Error('At least one rendered page is required to build a PDF.');
  }

  const objects: { id: number; parts: Uint8Array[] }[] = [];
  const pageCount = pages.length;

  // Object numbering:
  // 1 = Catalog, 2 = Pages
  // For page i (0..pageCount-1):
  //   pageObjId    = 3 + i * 3
  //   contentObjId = 4 + i * 3
  //   imageObjId   = 5 + i * 3
  const pageRefs: string[] = [];
  for (let i = 0; i < pageCount; i++) {
    pageRefs.push(`${3 + i * 3} 0 R`);
  }

  objects.push({
    id: 1,
    parts: [encodeAscii('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n')],
  });

  objects.push({
    id: 2,
    parts: [encodeAscii(`2 0 obj\n<< /Type /Pages /Kids [${pageRefs.join(' ')}] /Count ${pageCount} >>\nendobj\n`)],
  });

  for (let i = 0; i < pageCount; i++) {
    const page = pages[i];
    const base64 = page.dataUrl.includes(',') ? page.dataUrl.split(',')[1] : page.dataUrl;
    const imgBytes = decodeBase64ToUint8Array(base64);

    const pageObjId = 3 + i * 3;
    const contentObjId = 4 + i * 3;
    const imageObjId = 5 + i * 3;

    const streamCmd = `q\n${A4_PT_W.toFixed(2)} 0 0 ${A4_PT_H.toFixed(2)} 0 0 cm\n/Im0 Do\nQ\n`;

    objects.push({
      id: pageObjId,
      parts: [
        encodeAscii(
          `${pageObjId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${A4_PT_W.toFixed(2)} ${A4_PT_H.toFixed(
            2
          )}] /Resources << /XObject << /Im0 ${imageObjId} 0 R >> >> /Contents ${contentObjId} 0 R >>\nendobj\n`
        ),
      ],
    });

    objects.push({
      id: contentObjId,
      parts: [
        encodeAscii(
          `${contentObjId} 0 obj\n<< /Length ${streamCmd.length} >>\nstream\n${streamCmd}endstream\nendobj\n`
        ),
      ],
    });

    objects.push({
      id: imageObjId,
      parts: [
        encodeAscii(
          `${imageObjId} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${Math.round(
            page.widthPx
          )} /Height ${Math.round(page.heightPx)} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${
            imgBytes.length
          } >>\nstream\n`
        ),
        imgBytes,
        encodeAscii('\nendstream\nendobj\n'),
      ],
    });
  }

  const header = encodeAscii('%PDF-1.4\n%\xFF\xFF\xFF\xFF\n');
  const offsets: number[] = [0];
  let cursor = header.length;

  for (const obj of objects) {
    offsets[obj.id] = cursor;
    for (const part of obj.parts) {
      cursor += part.length;
    }
  }

  const xrefOffset = cursor;
  const maxObjId = objects.length;
  let xrefStr = `xref\n0 ${maxObjId + 1}\n0000000000 65535 f \n`;
  for (let id = 1; id <= maxObjId; id++) {
    const off = String(offsets[id] || 0).padStart(10, '0');
    xrefStr += `${off} 00000 n \n`;
  }
  xrefStr += `trailer\n<< /Size ${maxObjId + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;

  const xrefBytes = encodeAscii(xrefStr);
  const totalLen = cursor + xrefBytes.length;
  const finalBytes = new Uint8Array(totalLen);

  let writePos = 0;
  finalBytes.set(header, writePos);
  writePos += header.length;

  for (const obj of objects) {
    for (const part of obj.parts) {
      finalBytes.set(part, writePos);
      writePos += part.length;
    }
  }
  finalBytes.set(xrefBytes, writePos);

  return finalBytes;
}

export function triggerPdfDownload(pdfBytes: Uint8Array, filename: string): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const safeBytes = new Uint8Array(pdfBytes.byteLength);
  safeBytes.set(pdfBytes);
  const blob = new Blob([safeBytes], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename.endsWith('.pdf') ? filename : `${filename}.pdf`;
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  setTimeout(() => {
    anchor.remove();
    URL.revokeObjectURL(url);
  }, 1500);
}

/**
 * Triggers native browser print and detects when an embedded iframe sandbox blocks window.print()
 * (silent instant return). When blocked inside an iframe, automatically generates and downloads
 * the matching print-ready A4 PDF file as a working fallback.
 */
export async function attemptPrintWithPdfFallback(
  onFallbackDownloadPdf: () => Promise<string>
): Promise<{ usedFallback: boolean; filename?: string }> {
  if (typeof window === 'undefined') {
    return { usedFallback: false };
  }

  let isEmbeddedIframe = false;
  try {
    isEmbeddedIframe = window.self !== window.top;
  } catch {
    isEmbeddedIframe = true;
  }

  const startedAt = Date.now();
  try {
    window.print();
  } catch {
    const filename = await onFallbackDownloadPdf();
    return { usedFallback: true, filename };
  }
  const elapsedMs = Date.now() - startedAt;

  // In desktop browsers outside a restricted sandbox, window.print() blocks synchronously
  // until the user closes the Print dialog (typically >> 250ms). Inside sandboxed iframes,
  // Chromium ignores window.print() and returns immediately (<5ms).
  if (isEmbeddedIframe && elapsedMs < 250) {
    const filename = await onFallbackDownloadPdf();
    return { usedFallback: true, filename };
  }

  return { usedFallback: false };
}

function createA4Canvas(): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const canvas = document.createElement('canvas');
  canvas.width = A4_PX_W;
  canvas.height = A4_PX_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context is not available.');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, A4_PX_W, A4_PX_H);
  return { canvas, ctx };
}

function fitTextToWidth(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  const str = String(text ?? '');
  if (ctx.measureText(str).width <= maxWidth) return str;
  let clipped = str;
  while (clipped.length > 1 && ctx.measureText(`${clipped}…`).width > maxWidth) {
    clipped = clipped.slice(0, -1);
  }
  return `${clipped}…`;
}

function wrapTextLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = String(text ?? '').split(/\s+/).filter(Boolean);
  if (words.length === 0) return [''];
  const lines: string[] = [];
  let current = words[0];
  for (let i = 1; i < words.length; i++) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
    }
  }
  lines.push(current);
  return lines;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill: string,
  stroke?: string
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
}

function drawPageFooter(
  ctx: CanvasRenderingContext2D,
  pageNumber: number,
  totalPages: number,
  profile: BusinessProfile,
  language: Language
) {
  const isBn = language === 'bn';
  const contentWidth = A4_PX_W - MARGIN_X * 2;
  const dividerY = A4_PX_H - 160;
  const titleY = A4_PX_H - 134;

  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(MARGIN_X, dividerY);
  ctx.lineTo(A4_PX_W - MARGIN_X, dividerY);
  ctx.stroke();

  ctx.font = `500 17px ${FONT_FAMILY}`;
  ctx.fillStyle = '#475569';
  ctx.textAlign = 'left';
  ctx.fillText(
    `${isBn ? profile.nameBn : profile.name} · ${isBn ? 'SME ফাইন্যান্স কো-পাইলট অফিশিয়াল স্টেটমেন্ট' : 'SME Finance Copilot Official Statement'}`,
    MARGIN_X,
    titleY
  );

  ctx.textAlign = 'right';
  const pageTxt = isBn
    ? `পৃষ্ঠা ${toBengaliNumerals(pageNumber)} / ${toBengaliNumerals(totalPages)}`
    : `Page ${pageNumber} of ${totalPages}`;
  ctx.fillText(pageTxt, A4_PX_W - MARGIN_X, titleY);

  // Bilingual Legal & Trademark Disclaimer
  const primaryText = isBn ? LEGAL_DISCLAIMER_BN : LEGAL_DISCLAIMER_EN;
  const secondaryText = isBn ? LEGAL_DISCLAIMER_EN : LEGAL_DISCLAIMER_BN;

  ctx.textAlign = 'left';
  ctx.font = `500 12.5px ${FONT_FAMILY}`;
  ctx.fillStyle = '#64748b';

  let cursorY = A4_PX_H - 110;
  const primaryLines = wrapTextLines(ctx, primaryText, contentWidth).slice(0, 3);
  primaryLines.forEach((line) => {
    ctx.fillText(line, MARGIN_X, cursorY);
    cursorY += 16;
  });

  cursorY += 4;
  ctx.fillStyle = '#94a3b8';
  const secondaryLines = wrapTextLines(ctx, secondaryText, contentWidth).slice(0, 3);
  secondaryLines.forEach((line) => {
    ctx.fillText(line, MARGIN_X, cursorY);
    cursorY += 16;
  });
}

function buildReportSpec(
  activeTab: ReportTabKey,
  data: unknown,
  profile: BusinessProfile,
  periodRange: ReportingPeriodRange,
  language: Language
): PdfReportDocSpec {
  const isBn = language === 'bn';
  const periodText = `${periodRange.startDate} ${isBn ? 'থেকে' : 'to'} ${periodRange.endDate} (${
    isBn ? periodRange.labelBn : periodRange.label
  })`;

  switch (activeTab) {
    case 'pnl': {
      const pnl = data as ProfitAndLossReportData;
      const rows: PdfReportDocSpec['rows'] = [
        {
          cells: [
            isBn ? 'মোট বিক্রয় আয় (Gross Revenue)' : 'Gross Sales Revenue',
            formatTaka(pnl.grossRevenue, language),
            '100%',
          ],
          tone: 'positive',
        },
        {
          cells: [
            isBn ? 'পণ্য ক্রয়মূল্য (Cost of Goods Sold)' : 'Cost of Goods Sold (COGS)',
            `-${formatTaka(pnl.cogs, language)}`,
            `${pnl.grossRevenue > 0 ? ((pnl.cogs / pnl.grossRevenue) * 100).toFixed(1) : '0.0'}%`,
          ],
          tone: 'negative',
        },
        {
          cells: [
            isBn ? 'মোট লাভ (Gross Profit)' : 'Gross Profit',
            formatTaka(pnl.grossProfit, language),
            `${pnl.grossMarginPercent}%`,
          ],
          tone: 'bold',
        },
        ...pnl.opexBreakdown.map((op) => ({
          cells: [
            `  • ${op.category}`,
            `-${formatTaka(op.amount, language)}`,
            `${pnl.grossRevenue > 0 ? ((op.amount / pnl.grossRevenue) * 100).toFixed(1) : '0.0'}%`,
          ],
          tone: 'normal' as const,
        })),
        {
          cells: [
            isBn ? 'মোট পরিচালন খরচ (Total OpEx)' : 'Total Operating Expenses',
            `-${formatTaka(pnl.operatingExpenses, language)}`,
            `${pnl.grossRevenue > 0 ? ((pnl.operatingExpenses / pnl.grossRevenue) * 100).toFixed(1) : '0.0'}%`,
          ],
          tone: 'negative',
        },
        {
          cells: [
            isBn ? 'নিট পরিচালন মুনাফা (Net Profit)' : 'Net Operating Profit',
            formatTaka(pnl.netProfit, language),
            `${pnl.netMarginPercent}%`,
          ],
          tone: pnl.netProfit >= 0 ? 'positive' : 'negative',
        },
      ];

      return {
        title: isBn ? 'লাভ-ক্ষতি বিবরণী (Profit & Loss Statement)' : 'Profit & Loss Statement (P&L)',
        subtitle: isBn ? 'আর্থিক প্রতিবেদন ও মার্জিন বিশ্লেষণ' : 'Revenue, COGS, OpEx & Profitability Summary',
        periodText,
        kpis: [
          { label: isBn ? 'মোট বিক্রয় আয়' : 'Gross Revenue', value: formatTaka(pnl.grossRevenue, language), tone: 'positive' },
          { label: isBn ? 'মোট লাভ' : 'Gross Profit', value: `${formatTaka(pnl.grossProfit, language)} (${pnl.grossMarginPercent}%)`, tone: 'accent' },
          { label: isBn ? 'পরিচালন খরচ' : 'Operating Expenses', value: formatTaka(pnl.operatingExpenses, language), tone: 'negative' },
          { label: isBn ? 'নিট মুনাফা' : 'Net Profit', value: `${formatTaka(pnl.netProfit, language)} (${pnl.netMarginPercent}%)`, tone: pnl.netProfit >= 0 ? 'positive' : 'negative' },
        ],
        columns: [
          { header: isBn ? 'বিবরণী খাত (Line Item)' : 'Line Item', widthRatio: 0.54, align: 'left' },
          { header: isBn ? 'টাকার পরিমাণ (BDT)' : 'Amount (BDT)', widthRatio: 0.26, align: 'right' },
          { header: isBn ? 'আয়ের %' : '% of Rev', widthRatio: 0.2, align: 'right' },
        ],
        rows,
        basisTitle: isBn ? 'হিসাবরক্ষণ নীতি:' : 'Accounting Basis:',
        basisText: isBn ? pnl.reportingBasisBn : pnl.reportingBasis,
        filename: `SME-PnL-Report-${profile.id}-${periodRange.startDate}.pdf`,
      };
    }

    case 'cash_flow': {
      const cf = data as CashFlowReportData;
      const rows: PdfReportDocSpec['rows'] = [
        {
          cells: [isBn ? 'প্রারম্ভিক নগদ স্থিতি (Opening Reserves)' : 'Opening Liquid Reserves', formatTaka(cf.openingCash, language)],
          tone: 'bold',
        },
        {
          cells: [isBn ? 'মোট নগদ জমা (Operating Inflows)' : 'Total Operating Cash Inflows', `+${formatTaka(cf.operatingInflows, language)}`],
          tone: 'positive',
        },
        ...cf.inflowChannels.map((ch) => ({
          cells: [`  • ${isBn ? ch.channelBn : ch.channel}`, `+${formatTaka(ch.amount, language)}`],
          tone: 'normal' as const,
        })),
        {
          cells: [isBn ? 'মোট নগদ ব্যয় (Operating Outflows)' : 'Total Operating Cash Outflows', `-${formatTaka(cf.operatingOutflows, language)}`],
          tone: 'negative',
        },
        ...cf.outflowBreakdown.map((o) => ({
          cells: [`  • ${o.category}`, `-${formatTaka(o.amount, language)}`],
          tone: 'normal' as const,
        })),
        {
          cells: [isBn ? 'নিট নগদ প্রবাহ (Net Cash Flow)' : 'Net Operating Cash Flow', formatTaka(cf.netOperatingCashFlow, language)],
          tone: cf.netOperatingCashFlow >= 0 ? 'positive' : 'negative',
        },
        {
          cells: [isBn ? 'সমাপনী মোট তহবিল (Closing Reserves)' : 'Closing Liquid Reserves', formatTaka(cf.closingCash, language)],
          tone: 'bold',
        },
        ...cf.liquidAccounts.map((a) => ({
          cells: [`  • ${isBn ? a.accountBn : a.account}`, formatTaka(a.balance, language)],
          tone: 'muted' as const,
        })),
      ];

      return {
        title: isBn ? 'নগদ তহবিল প্রবাহ বিবরণী (Cash Flow)' : 'Direct Cash Flow Statement',
        subtitle: isBn ? 'ক্যাশ ড্রয়ার, বিকাশ, নগদ ও ব্যাংক স্থিতি' : 'Operating Inflows, Outflows & Liquid Accounts',
        periodText,
        kpis: [
          { label: isBn ? 'প্রারম্ভিক ক্যাশ' : 'Opening Cash', value: formatTaka(cf.openingCash, language), tone: 'neutral' },
          { label: isBn ? 'নগদ জমা' : 'Cash Inflow', value: formatTaka(cf.operatingInflows, language), tone: 'positive' },
          { label: isBn ? 'নগদ খরচ' : 'Cash Outflow', value: formatTaka(cf.operatingOutflows, language), tone: 'negative' },
          { label: isBn ? 'সমাপনী তহবিল' : 'Closing Cash', value: formatTaka(cf.closingCash, language), tone: 'accent' },
        ],
        columns: [
          { header: isBn ? 'তহবিল প্রবাহের খাত' : 'Cash Flow Component', widthRatio: 0.68, align: 'left' },
          { header: isBn ? 'টাকার পরিমাণ (BDT)' : 'Amount (BDT)', widthRatio: 0.32, align: 'right' },
        ],
        rows,
        basisTitle: isBn ? 'ক্যাশ ফ্লো পদ্ধতি:' : 'Cash Flow Methodology:',
        basisText: isBn ? cf.reportingBasisBn : cf.reportingBasis,
        filename: `SME-CashFlow-${profile.id}-${periodRange.startDate}.pdf`,
      };
    }

    case 'expense_breakdown': {
      const exp = data as ExpenseBreakdownReportData;
      return {
        title: isBn ? 'ব্যয় বিভাজন বিবরণী (Expense Breakdown)' : 'Expense Breakdown by Category',
        subtitle: isBn ? 'খাতভিত্তিক খরচ, সংখ্যা ও গড় ভাউচার' : 'Outflow Allocation & Average Ticket Analysis',
        periodText,
        kpis: [
          { label: isBn ? 'মোট ব্যয়' : 'Total Expenses', value: formatTaka(exp.totalExpenses, language), tone: 'negative' },
          { label: isBn ? 'খাত সংখ্যা' : 'Categories', value: String(exp.categories.length), tone: 'neutral' },
          { label: isBn ? 'প্রধান খাত' : 'Top Category', value: exp.categories[0]?.categoryBn || '-', tone: 'accent' },
        ],
        columns: [
          { header: isBn ? 'ব্যয়ের খাত' : 'Expense Category', widthRatio: 0.44, align: 'left' },
          { header: isBn ? 'মোট খরচ' : 'Amount', widthRatio: 0.2, align: 'right' },
          { header: isBn ? 'অনুপাত' : 'Share %', widthRatio: 0.12, align: 'right' },
          { header: isBn ? 'সংখ্যা' : 'Count', widthRatio: 0.1, align: 'center' },
          { header: isBn ? 'গড় ভাউচার' : 'Avg Size', widthRatio: 0.14, align: 'right' },
        ],
        rows: exp.categories.map((c) => ({
          cells: [
            isBn ? c.categoryBn : c.category,
            formatTaka(c.amount, language),
            `${c.percentOfTotal}%`,
            String(c.transactionCount),
            formatTaka(c.averageTicket, language),
          ],
        })),
        basisTitle: isBn ? 'বিশ্লেষণ ভিত্তি:' : 'Reporting Basis:',
        basisText: isBn ? exp.reportingBasisBn : exp.reportingBasis,
        filename: `SME-Expenses-${profile.id}-${periodRange.startDate}.pdf`,
      };
    }

    case 'budget_performance': {
      const bgt = data as BudgetPerformanceReportData;
      return {
        title: isBn ? 'বাজেট বনাম প্রকৃত ব্যয় প্রতিবেদন' : 'Budget vs Actual Performance Report',
        subtitle: isBn ? 'খাতভিত্তিক বাজেট সীমা ও বিচ্যুতি পর্যালোচনা' : 'Budget Utilization & Variance Control',
        periodText,
        kpis: [
          { label: isBn ? 'মোট বাজেট' : 'Total Budget', value: formatTaka(bgt.totalBudget, language), tone: 'neutral' },
          { label: isBn ? 'প্রকৃত খরচ' : 'Actual Spent', value: formatTaka(bgt.totalSpent, language), tone: 'accent' },
          { label: isBn ? 'বাজেট পার্থক্য' : 'Variance', value: formatTaka(bgt.totalVariance, language), tone: bgt.totalVariance >= 0 ? 'positive' : 'negative' },
          { label: isBn ? 'মোট ব্যবহার %' : 'Utilization', value: `${bgt.overallUtilizationPercent}%`, tone: 'neutral' },
        ],
        columns: [
          { header: isBn ? 'খাত' : 'Category', widthRatio: 0.36, align: 'left' },
          { header: isBn ? 'বাজেট সীমা' : 'Budget', widthRatio: 0.17, align: 'right' },
          { header: isBn ? 'প্রকৃত ব্যয়' : 'Spent', widthRatio: 0.17, align: 'right' },
          { header: isBn ? 'বিচ্যুতি' : 'Variance', widthRatio: 0.16, align: 'right' },
          { header: isBn ? 'ব্যবহার %' : 'Used %', widthRatio: 0.14, align: 'right' },
        ],
        rows: bgt.categoryPerformance.map((c) => ({
          cells: [
            isBn ? c.categoryBn : c.category,
            formatTaka(c.budgetLimit, language),
            formatTaka(c.actualSpent, language),
            formatTaka(c.variance, language),
            `${c.utilizationPercent}%`,
          ],
          tone: c.status === 'over_budget' ? 'negative' : 'normal',
        })),
        basisTitle: isBn ? 'বাজেট নীতি:' : 'Budget Control Basis:',
        basisText: isBn ? bgt.reportingBasisBn : bgt.reportingBasis,
        filename: `SME-Budget-${profile.id}-${periodRange.startDate}.pdf`,
      };
    }

    case 'receivables_aging': {
      const ar = data as ReceivablesAgingReportData;
      return {
        title: isBn ? 'বাকির খাতা বয়স ভিত্তিক বিবরণী (AR Aging)' : 'Accounts Receivable Aging Schedule',
        subtitle: isBn ? 'গ্রাহকের বকেয়া, মেয়াদোত্তীর্ণ ও আদায় ঝুঁকি' : 'Customer Dues & Recovery Risk Classification',
        periodText: `${isBn ? 'হিসাবের তারিখ:' : 'As of'} ${ar.asOfDate}`,
        kpis: [
          { label: isBn ? 'মোট পাওনা বাকি' : 'Total Receivables', value: formatTaka(ar.totalReceivables, language), tone: 'accent' },
          { label: isBn ? 'মেয়াদোত্তীর্ণ' : 'Total Overdue', value: formatTaka(ar.totalOverdue, language), tone: 'negative' },
          { label: isBn ? 'উচ্চ ঝুঁকিপূর্ণ' : 'High Risk', value: formatTaka(ar.highRiskAmount, language), tone: 'negative' },
          { label: isBn ? 'আদায়ের হার' : 'Recovery Rate', value: `${ar.recoveryRate}%`, tone: 'positive' },
        ],
        columns: [
          { header: isBn ? 'গ্রাহকের নাম' : 'Customer', widthRatio: 0.28, align: 'left' },
          { header: isBn ? 'ফোন' : 'Phone', widthRatio: 0.16, align: 'left' },
          { header: isBn ? 'নির্ধারিত তারিখ' : 'Due Date', widthRatio: 0.15, align: 'center' },
          { header: isBn ? 'দিন পার' : 'Overdue', widthRatio: 0.1, align: 'center' },
          { header: isBn ? 'অবশিষ্ট বাকি' : 'Balance', widthRatio: 0.19, align: 'right' },
          { header: isBn ? 'ঝুঁকি' : 'Risk', widthRatio: 0.12, align: 'center' },
        ],
        rows: ar.itemizedReceivables.map((r) => ({
          cells: [
            r.customerName,
            r.phone || '-',
            r.dueDate || '-',
            `${r.daysOverdue}d`,
            formatTaka(r.remainingBalance, language),
            r.riskRating,
          ],
          tone: r.riskRating === 'HIGH' ? 'negative' : 'normal',
        })),
        basisTitle: isBn ? 'আদায় মূল্যায়ন নীতি:' : 'Aging Basis:',
        basisText: isBn ? ar.reportingBasisBn : ar.reportingBasis,
        filename: `SME-AR-Aging-${profile.id}-${ar.asOfDate}.pdf`,
      };
    }

    case 'payables_aging': {
      const ap = data as PayablesAgingReportData;
      return {
        title: isBn ? 'মহাজন ও সাপ্লায়ার দেনা সূচি (AP Aging)' : 'Accounts Payable Aging Schedule',
        subtitle: isBn ? 'সাপ্লায়ার বিল, বকেয়া মেয়াদ ও জরুরি পরিশোধ' : 'Vendor Credit Deadlines & Urgent Bills',
        periodText: `${isBn ? 'হিসাবের তারিখ:' : 'As of'} ${ap.asOfDate}`,
        kpis: [
          { label: isBn ? 'মোট দেনা' : 'Total Payables', value: formatTaka(ap.totalPayables, language), tone: 'negative' },
          { label: isBn ? 'মেয়াদোত্তীর্ণ' : 'Overdue Bills', value: formatTaka(ap.totalOverdue, language), tone: 'negative' },
          { label: isBn ? '৭ দিনে পরিশোধ্য' : 'Due Next 7d', value: formatTaka(ap.urgentNext7Days, language), tone: 'accent' },
          { label: isBn ? 'ইতিমধ্যে পরিশোধিত' : 'Paid to Date', value: formatTaka(ap.totalPaidToDate, language), tone: 'positive' },
        ],
        columns: [
          { header: isBn ? 'সাপ্লায়ার / মহাজন' : 'Supplier', widthRatio: 0.3, align: 'left' },
          { header: isBn ? 'খাত' : 'Category', widthRatio: 0.22, align: 'left' },
          { header: isBn ? 'পরিশোধ তারিখ' : 'Due Date', widthRatio: 0.16, align: 'center' },
          { header: isBn ? 'বকেয়া দেনা' : 'Balance', widthRatio: 0.2, align: 'right' },
          { header: isBn ? 'অগ্রাধিকার' : 'Priority', widthRatio: 0.12, align: 'center' },
        ],
        rows: ap.itemizedPayables.map((p) => ({
          cells: [
            p.supplierName,
            p.category,
            p.dueDate,
            formatTaka(p.balancePayable, language),
            p.priority,
          ],
          tone: p.isOverdue ? 'negative' : 'normal',
        })),
        basisTitle: isBn ? 'দেনা সূচি নীতি:' : 'Payables Basis:',
        basisText: isBn ? ap.reportingBasisBn : ap.reportingBasis,
        filename: `SME-AP-Aging-${profile.id}-${ap.asOfDate}.pdf`,
      };
    }

    case 'loan_schedule': {
      const loan = data as LoanScheduleReportData;
      return {
        title: isBn ? 'ঋণ পরিশোধ ও কিস্তি সূচি (Loan Amortization)' : 'Reducing-Balance Loan Amortization Schedule',
        subtitle: isBn
          ? `আসল ${formatTaka(loan.principal, language)} · সুদ ${loan.annualInterestRate}% · মেয়াদ ${loan.tenureMonths} মাস`
          : `Principal ${formatTaka(loan.principal, language)} · Rate ${loan.annualInterestRate}% · ${loan.tenureMonths} Months`,
        periodText: `${isBn ? 'গ্রেস পিরিয়ড:' : 'Grace Period:'} ${loan.gracePeriodMonths} ${isBn ? 'মাস' : 'Months'}`,
        kpis: [
          { label: isBn ? 'মাসিক কিস্তি (EMI)' : 'Monthly EMI', value: formatTaka(loan.monthlyEMI, language), tone: 'accent' },
          { label: isBn ? 'মোট সুদ' : 'Total Interest', value: formatTaka(loan.totalInterest, language), tone: 'negative' },
          { label: isBn ? 'মোট পরিশোধ' : 'Total Repayment', value: formatTaka(loan.totalRepayment, language), tone: 'neutral' },
          { label: 'DSCR / Burden', value: `${loan.dscr}x (${loan.debtBurdenRatioPercent}%)`, tone: loan.dscr >= 1.25 ? 'positive' : 'negative' },
        ],
        columns: [
          { header: isBn ? 'মাস' : 'Mo', widthRatio: 0.1, align: 'center' },
          { header: isBn ? 'প্রারম্ভিক জের' : 'Beginning', widthRatio: 0.2, align: 'right' },
          { header: isBn ? 'মাসিক কিস্তি' : 'EMI', widthRatio: 0.18, align: 'right' },
          { header: isBn ? 'আসল' : 'Principal', widthRatio: 0.18, align: 'right' },
          { header: isBn ? 'সুদ' : 'Interest', widthRatio: 0.14, align: 'right' },
          { header: isBn ? 'সমাপনী জের' : 'Ending', widthRatio: 0.2, align: 'right' },
        ],
        rows: loan.amortizationSchedule.map((r) => ({
          cells: [
            String(r.month),
            formatTaka(r.beginningBalance, language),
            formatTaka(r.emi, language),
            formatTaka(r.principalPayment, language),
            formatTaka(r.interestPayment, language),
            formatTaka(r.endingBalance, language),
          ],
          tone: r.isGracePeriod ? 'muted' : 'normal',
        })),
        basisTitle: isBn ? 'কিস্তি হিসাব নীতি:' : 'Amortization Basis:',
        basisText: isBn ? loan.reportingBasisBn : loan.reportingBasis,
        filename: `SME-Loan-Schedule-${profile.id}-${loan.tenureMonths}m.pdf`,
      };
    }

    case 'transaction_ledger':
    default: {
      const led = data as TransactionLedgerReportData;
      return {
        title: isBn ? 'লেনদেন খতিয়ান (Transaction Ledger)' : 'General Transaction Ledger',
        subtitle: isBn ? 'কালানুক্রমিক জমা-খরচ ও চলমান ব্যালেন্স' : 'Chronological Cash Receipts, Payments & Running Balance',
        periodText,
        kpis: [
          { label: isBn ? 'মোট জমা (Inflow)' : 'Total Inflows', value: `+${formatTaka(led.totalInflows, language)}`, tone: 'positive' },
          { label: isBn ? 'মোট খরচ (Outflow)' : 'Total Outflows', value: `-${formatTaka(led.totalOutflows, language)}`, tone: 'negative' },
          { label: isBn ? 'নিট প্রবাহ' : 'Net Movement', value: formatTaka(led.netMovement, language), tone: led.netMovement >= 0 ? 'positive' : 'negative' },
          { label: isBn ? 'লেনদেন সংখ্যা' : 'Transactions', value: String(led.transactionCount), tone: 'neutral' },
        ],
        columns: [
          { header: isBn ? 'তারিখ' : 'Date', widthRatio: 0.14, align: 'left' },
          { header: isBn ? 'বিবরণ' : 'Description', widthRatio: 0.3, align: 'left' },
          { header: isBn ? 'খাত' : 'Category', widthRatio: 0.2, align: 'left' },
          { header: isBn ? 'মাধ্যম' : 'Method', widthRatio: 0.1, align: 'center' },
          { header: isBn ? 'টাকা' : 'Amount', widthRatio: 0.13, align: 'right' },
          { header: isBn ? 'ব্যালেন্স' : 'Balance', widthRatio: 0.13, align: 'right' },
        ],
        rows: led.ledgerRows.map((r) => ({
          cells: [
            r.date,
            r.description,
            r.category,
            r.paymentMethod,
            `${r.type === 'inflow' ? '+' : '-'}${formatTaka(r.amount, language)}`,
            formatTaka(r.runningBalance, language),
          ],
          tone: r.type === 'inflow' ? 'positive' : 'negative',
        })),
        basisTitle: isBn ? 'খতিয়ান নীতি:' : 'Bookkeeping Basis:',
        basisText: isBn ? led.reportingBasisBn : led.reportingBasis,
        filename: `SME-Ledger-${profile.id}-${periodRange.startDate}.pdf`,
      };
    }
  }
}

export async function exportFinancialReportToPDF(params: {
  activeTab: ReportTabKey;
  reportData: unknown;
  profile: BusinessProfile;
  periodRange: ReportingPeriodRange;
  language: Language;
}): Promise<string> {
  const { activeTab, reportData, profile, periodRange, language } = params;
  const spec = buildReportSpec(activeTab, reportData, profile, periodRange, language);
  return renderPdfSpecToDownload(spec, profile, language);
}

async function renderPdfSpecToDownload(
  spec: PdfReportDocSpec,
  profile: BusinessProfile,
  language: Language
): Promise<string> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Ignore font readiness failures and continue with system fallback
    }
  }

  const isBn = language === 'bn';
  const contentWidth = A4_PX_W - MARGIN_X * 2;
  const pagesDataUrls: PdfImagePage[] = [];

  const drawFirstPageHeader = (ctx: CanvasRenderingContext2D): number => {
    let y = 64;
    // Brand Header
    ctx.fillStyle = '#0f172a';
    ctx.font = `700 32px ${FONT_FAMILY}`;
    ctx.textAlign = 'left';
    ctx.fillText(isBn ? profile.nameBn : profile.name, MARGIN_X, y);

    ctx.fillStyle = '#0d9488';
    ctx.font = `700 20px ${FONT_FAMILY}`;
    ctx.textAlign = 'right';
    ctx.fillText(isBn ? 'অডিট-রেডি আর্থিক বিবরণী' : 'AUDIT-READY STATEMENT', A4_PX_W - MARGIN_X, y - 4);

    y += 30;
    ctx.fillStyle = '#475569';
    ctx.font = `500 19px ${FONT_FAMILY}`;
    ctx.textAlign = 'left';
    const metaLine = [
      profile.location,
      isBn ? profile.industryBn : profile.industry,
      profile.phone ? `Tel: ${profile.phone}` : null,
      profile.binOrTin ? `BIN/TIN: ${profile.binOrTin}` : null,
    ]
      .filter(Boolean)
      .join(' · ');
    ctx.fillText(fitTextToWidth(ctx, metaLine, contentWidth * 0.7), MARGIN_X, y);

    ctx.textAlign = 'right';
    ctx.fillText(
      `${isBn ? 'প্রস্তুতির তারিখ:' : 'Generated:'} ${new Date().toISOString().slice(0, 10)}`,
      A4_PX_W - MARGIN_X,
      y
    );

    y += 22;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(MARGIN_X, y);
    ctx.lineTo(A4_PX_W - MARGIN_X, y);
    ctx.stroke();

    y += 40;
    ctx.fillStyle = '#0f172a';
    ctx.font = `700 28px ${FONT_FAMILY}`;
    ctx.textAlign = 'left';
    ctx.fillText(spec.title, MARGIN_X, y);

    y += 28;
    ctx.fillStyle = '#475569';
    ctx.font = `500 19px ${FONT_FAMILY}`;
    ctx.fillText(`${spec.subtitle}  |  ${spec.periodText}`, MARGIN_X, y);

    y += 24;

    // KPI Cards Row
    if (spec.kpis.length > 0) {
      const gap = 16;
      const cardW = (contentWidth - gap * (spec.kpis.length - 1)) / spec.kpis.length;
      const cardH = 88;
      spec.kpis.forEach((kpi, idx) => {
        const x = MARGIN_X + idx * (cardW + gap);
        drawRoundedRect(ctx, x, y, cardW, cardH, 10, '#f8fafc', '#cbd5e1');

        ctx.fillStyle = '#64748b';
        ctx.font = `600 16px ${FONT_FAMILY}`;
        ctx.textAlign = 'left';
        ctx.fillText(fitTextToWidth(ctx, kpi.label, cardW - 24), x + 14, y + 30);

        ctx.fillStyle =
          kpi.tone === 'positive'
            ? '#047857'
            : kpi.tone === 'negative'
            ? '#be123c'
            : kpi.tone === 'accent'
            ? '#0f766e'
            : '#0f172a';
        ctx.font = `700 22px ${FONT_FAMILY}`;
        ctx.fillText(fitTextToWidth(ctx, kpi.value, cardW - 24), x + 14, y + 66);
      });
      y += cardH + 26;
    }

    return y;
  };

  const drawContinuationHeader = (ctx: CanvasRenderingContext2D): number => {
    let y = 58;
    ctx.fillStyle = '#0f172a';
    ctx.font = `700 22px ${FONT_FAMILY}`;
    ctx.textAlign = 'left';
    ctx.fillText(`${isBn ? profile.nameBn : profile.name} — ${spec.title}`, MARGIN_X, y);
    y += 18;
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(MARGIN_X, y);
    ctx.lineTo(A4_PX_W - MARGIN_X, y);
    ctx.stroke();
    return y + 24;
  };

  const drawTableHeader = (ctx: CanvasRenderingContext2D, y: number): number => {
    const headerH = 44;
    drawRoundedRect(ctx, MARGIN_X, y, contentWidth, headerH, 6, '#f1f5f9', '#cbd5e1');
    let colX = MARGIN_X;
    ctx.fillStyle = '#0f172a';
    ctx.font = `700 18px ${FONT_FAMILY}`;

    spec.columns.forEach((col) => {
      const colW = contentWidth * col.widthRatio;
      const align = col.align || 'left';
      ctx.textAlign = align;
      const textX =
        align === 'right' ? colX + colW - 12 : align === 'center' ? colX + colW / 2 : colX + 12;
      ctx.fillText(fitTextToWidth(ctx, col.header, colW - 20), textX, y + 28);
      colX += colW;
    });
    return y + headerH;
  };

  const rowH = 40;
  const maxBodyBottomY = A4_PX_H - 180;
  const closingBlockHeight = 250;

  let { canvas, ctx } = createA4Canvas();
  let y = drawFirstPageHeader(ctx);
  y = drawTableHeader(ctx, y);

  const pageCanvases: { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D }[] = [
    { canvas, ctx },
  ];

  const rowsToRender =
    spec.rows.length > 0
      ? spec.rows
      : [
          {
            cells: [
              isBn ? 'এই সময়সীমায় কোনো লেনদেন পাওয়া যায়নি' : 'No records found in selected window',
              ...Array(Math.max(0, spec.columns.length - 1)).fill('-'),
            ],
            tone: 'muted' as const,
          },
        ];

  rowsToRender.forEach((row, idx) => {
    if (y + rowH > maxBodyBottomY) {
      const nextPage = createA4Canvas();
      canvas = nextPage.canvas;
      ctx = nextPage.ctx;
      pageCanvases.push(nextPage);
      y = drawContinuationHeader(ctx);
      y = drawTableHeader(ctx, y);
    }

    if (idx % 2 === 1) {
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(MARGIN_X, y, contentWidth, rowH);
    }
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(MARGIN_X, y + rowH);
    ctx.lineTo(MARGIN_X + contentWidth, y + rowH);
    ctx.stroke();

    const isBold = row.tone === 'bold' || row.tone === 'positive' || row.tone === 'negative';
    ctx.font = `${isBold ? 700 : 500} 18px ${FONT_FAMILY}`;

    let colX = MARGIN_X;
    spec.columns.forEach((col, cIdx) => {
      const colW = contentWidth * col.widthRatio;
      const align = col.align || 'left';
      ctx.textAlign = align;

      if (cIdx === spec.columns.length - 1 && row.tone === 'positive') ctx.fillStyle = '#047857';
      else if (cIdx === spec.columns.length - 1 && row.tone === 'negative') ctx.fillStyle = '#be123c';
      else if (row.tone === 'muted') ctx.fillStyle = '#64748b';
      else ctx.fillStyle = '#0f172a';

      const textX =
        align === 'right' ? colX + colW - 12 : align === 'center' ? colX + colW / 2 : colX + 12;
      const cellText = row.cells[cIdx] ?? '';
      ctx.fillText(fitTextToWidth(ctx, cellText, colW - 20), textX, y + 26);
      colX += colW;
    });

    y += rowH;
  });

  // Ensure Accounting Basis + Official Signature Block fit cleanly on the final page
  if (y + closingBlockHeight > maxBodyBottomY) {
    const nextPage = createA4Canvas();
    canvas = nextPage.canvas;
    ctx = nextPage.ctx;
    pageCanvases.push(nextPage);
    y = drawContinuationHeader(ctx);
  }

  y += 24;
  drawRoundedRect(ctx, MARGIN_X, y, contentWidth, 86, 8, '#f8fafc', '#cbd5e1');
  ctx.fillStyle = '#0f172a';
  ctx.font = `700 18px ${FONT_FAMILY}`;
  ctx.textAlign = 'left';
  ctx.fillText(spec.basisTitle, MARGIN_X + 18, y + 28);

  ctx.fillStyle = '#475569';
  ctx.font = `500 17px ${FONT_FAMILY}`;
  const basisLines = wrapTextLines(ctx, spec.basisText, contentWidth - 36).slice(0, 2);
  basisLines.forEach((ln, i) => {
    ctx.fillText(ln, MARGIN_X + 18, y + 54 + i * 22);
  });

  // 3-Column Signature Block
  const sigY = y + 150;
  const sigColW = (contentWidth - 64) / 3;
  const sigLabels = isBn
    ? ['প্রস্তুতকারীর স্বাক্ষর (Accountant)', 'স্বত্বাধিকারী / সিএফও', 'প্রতিষ্ঠানের অফিসিয়াল সিল']
    : ['Prepared By (Accountant)', 'Reviewed By / Proprietor', 'Official Business Seal'];

  sigLabels.forEach((lbl, idx) => {
    const sx = MARGIN_X + idx * (sigColW + 32);
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(sx, sigY);
    ctx.lineTo(sx + sigColW, sigY);
    ctx.stroke();

    ctx.fillStyle = '#0f172a';
    ctx.font = `600 17px ${FONT_FAMILY}`;
    ctx.textAlign = 'center';
    ctx.fillText(lbl, sx + sigColW / 2, sigY + 26);
  });

  // Stamp footers with total page count and encode JPEGs
  const totalPages = pageCanvases.length;
  pageCanvases.forEach((pg, idx) => {
    drawPageFooter(pg.ctx, idx + 1, totalPages, profile, language);
    pagesDataUrls.push({
      dataUrl: pg.canvas.toDataURL('image/jpeg', 0.92),
      widthPx: A4_PX_W,
      heightPx: A4_PX_H,
    });
  });

  const pdfBytes = buildPdfFromJpegDataUrls(pagesDataUrls);
  triggerPdfDownload(pdfBytes, spec.filename);
  return spec.filename;
}

export async function exportProfileAndSettingsToPDF(params: {
  profile: BusinessProfile;
  appSettings: AppSettings;
  language: Language;
}): Promise<string> {
  const { profile, appSettings, language } = params;
  const isBn = language === 'bn';
  const curMeta = getCurrencyMeta(
    profile.currency || appSettings.currency,
    appSettings.customCurrencyCode,
    profile.currencySymbol || appSettings.customCurrencySymbol
  );

  const boolStr = (v: boolean) => (isBn ? (v ? 'চালু (Enabled)' : 'বন্ধ (Disabled)') : v ? 'Enabled' : 'Disabled');
  const today = new Date().toISOString().slice(0, 10);

  const rows: PdfReportDocSpec['rows'] = [
    {
      cells: [
        isBn ? 'ব্যবসার নাম (বাংলা / ইংরেজি)' : 'Business Name (Bn / En)',
        `${profile.nameBn} / ${profile.name}`,
        isBn ? 'প্রোফাইল আইডি' : 'Profile ID',
      ],
      tone: 'bold',
    },
    {
      cells: [
        isBn ? 'স্বত্বাধিকারী ও ব্যবসার ধরন' : 'Owner & Industry',
        `${profile.ownerName || '-'} · ${isBn ? profile.industryBn : profile.industry}`,
        profile.location,
      ],
    },
    {
      cells: [
        isBn ? 'যোগাযোগ ও ট্যাক্স নম্বর' : 'Contact & Tax ID',
        `${profile.phone || '-'} · ${profile.email || '-'}`,
        profile.binOrTin || '-',
      ],
    },
    {
      cells: [
        isBn ? 'নগদ, বিকাশ, নগদ ও ব্যাংক ব্যালেন্স' : 'Cash, bKash, Nagad & Bank Balances',
        `${formatTaka(profile.cashInHand || 0, language)} / ${formatTaka(profile.bkashBalance || 0, language)} / ${formatTaka(profile.nagadBalance || 0, language)} / ${formatTaka(profile.bankBalance || 0, language)}`,
        formatTaka(profile.currentCashBalance || 0, language),
      ],
      tone: 'positive',
    },
    {
      cells: [
        isBn ? 'MFS পেমেন্ট নম্বর ও চার্জ' : 'MFS Numbers & Fee %',
        `bKash: ${profile.bkashNumber || '-'} · Nagad: ${profile.nagadNumber || '-'}`,
        `${profile.mfsFeePercent ?? 1.85}%`,
      ],
    },
    {
      cells: [
        isBn ? 'মাসিক বিক্রি, খরচ ও দৈনিক লক্ষ্য' : 'Monthly Rev / Burn / Daily Target',
        `${formatTaka(profile.monthlyRevenueAverage || 0, language)} / ${formatTaka(profile.monthlyBurnRate || 0, language)}`,
        formatTaka(profile.dailySalesAverage || 0, language),
      ],
    },
    {
      cells: [
        isBn ? 'ভ্যাট, বাকির মেয়াদ ও রিজার্ভ বাফার' : 'VAT, Credit Terms & Reserve Buffer',
        `VAT: ${profile.vatPercent ?? 0}% · Terms: ${profile.defaultCreditTermsDays ?? 14}d`,
        `${profile.targetReserveMonths ?? 2} mo`,
      ],
    },
    {
      cells: [
        isBn ? 'অর্থবছর ও ইনভয়েস ফুটনোট' : 'Fiscal Year & Invoice Footer',
        profile.fiscalYearStartMonth === 'january' ? 'Jan - Dec' : 'Jul - Jun',
        profile.invoiceFooterNote || '-',
      ],
    },
    {
      cells: [
        isBn ? 'থিম মোড, অ্যাক্সেন্ট ও ফন্ট স্কেল' : 'Theme, Accent Color & Font Scale',
        `${appSettings.theme.toUpperCase()} · ${appSettings.accentColor}`,
        `${appSettings.fontScalePercent}%`,
      ],
      tone: 'bold',
    },
    {
      cells: [
        isBn ? 'ভাষা ও সংখ্যার ধরন (Numerals)' : 'Language & Numeral Preference',
        appSettings.language === 'bn' ? 'বাংলা (bn)' : 'English (en)',
        appSettings.numeralPreference,
      ],
    },
    {
      cells: [
        isBn ? 'মুদ্রা নির্বাচন, গ্রুপিং ও দশমিক ঘর' : 'Currency, Grouping & Decimals',
        `${curMeta.code} (${curMeta.symbol}) · ${appSettings.currencyGrouping}`,
        `${appSettings.decimalPlaces} dec`,
      ],
    },
    {
      cells: [
        isBn ? 'তারিখ ফরম্যাট ও স্ক্রিন ঘনত্ব' : 'Date Format & UI Density',
        appSettings.dateFormat,
        appSettings.uiDensity,
      ],
    },
    {
      cells: [
        isBn ? 'ডিফল্ট রিপোর্ট সময়কাল' : 'Default Reports Period',
        appSettings.defaultReportPeriod === 'custom'
          ? `${appSettings.customReportStartDate} -> ${appSettings.customReportEndDate}`
          : appSettings.defaultReportPeriod,
        isBn ? 'কনফিগারড' : 'Configured',
      ],
    },
    {
      cells: [
        isBn ? 'লো-ক্যাশ ও রানওয়ে সতর্কতা সীমা' : 'Low-Cash & Min Runway Thresholds',
        `${formatTaka(appSettings.lowCashAlertThreshold, language)} · ${appSettings.minRunwayMonths} mo`,
        boolStr(appSettings.enableCashRunwayAlerts),
      ],
    },
    {
      cells: [
        isBn ? 'বাজেট %, বাকি গ্রেস ও বিল নোটিশ' : 'Budget %, Due Grace & Supplier Notice',
        `Budget ${appSettings.budgetThresholdPercent}% · Due +${appSettings.overdueGraceDays}d · Bill -${appSettings.supplierAdvanceNoticeDays}d`,
        boolStr(appSettings.enableBudgetAlerts && appSettings.enableDueAlerts),
      ],
    },
    {
      cells: [
        isBn ? 'স্বয়ংক্রিয় ডাটাবেজ সিঙ্ক (DB Sync)' : 'Auto Database Sync',
        isBn ? 'ক্লাউড/স্থানীয় সিঙ্ক স্ট্যাটাস' : 'Automatic Ledger Sync',
        boolStr(appSettings.enableAutoDbSync),
      ],
    },
  ];

  const spec: PdfReportDocSpec = {
    title: isBn
      ? 'পূর্ণাঙ্গ ব্যবসা প্রোফাইল ও অ্যাপ্লিকেশন সেটিংস ব্যাকআপ'
      : 'Full Business Profile & Application Settings Backup',
    subtitle: isBn
      ? 'কনফিগারেশন ও আর্থিক নীতিমালা স্টেটমেন্ট'
      : 'Official Configuration & Financial Policy Snapshot',
    periodText: formatDateBD(today, language),
    kpis: [
      {
        label: isBn ? 'সক্রিয় ব্যবসা' : 'Active Workspace',
        value: isBn ? profile.nameBn : profile.name,
        tone: 'accent',
      },
      {
        label: isBn ? 'মুদ্রা ও নগদ তহবিল' : 'Currency & Total Cash',
        value: `${curMeta.code} · ${formatTaka(profile.currentCashBalance || 0, language)}`,
        tone: 'positive',
      },
      {
        label: isBn ? 'থিম ও স্ক্রিন' : 'Theme & Density',
        value: `${appSettings.theme} · ${appSettings.uiDensity}`,
        tone: 'neutral',
      },
      {
        label: isBn ? 'লো-ক্যাশ সীমা' : 'Low-Cash Alert',
        value: formatTaka(appSettings.lowCashAlertThreshold, language),
        tone: 'negative',
      },
    ],
    columns: [
      { header: isBn ? 'কনফিগারেশন ক্ষেত্র' : 'Configuration Item', widthRatio: 0.34, align: 'left' },
      { header: isBn ? 'সংরক্ষিত মান / বিবরণ' : 'Configured Value / Details', widthRatio: 0.44, align: 'left' },
      { header: isBn ? 'সারসংক্ষেপ' : 'Summary / Unit', widthRatio: 0.22, align: 'right' },
    ],
    rows,
    basisTitle: isBn ? 'ব্যাকআপ ও নিরাপত্তা তথ্য' : 'Backup Verification Note',
    basisText: isBn
      ? 'এই পিডিএফ দলিলটিতে আপনার বর্তমান ব্যবসার প্রোফাইল, MFS চ্যানেল, আর্থিক নীতি ও কাস্টম অ্যাপ্লিকেশন সেটিংসের পূর্ণাঙ্গ বিবরণ সংরক্ষিত রয়েছে।'
      : 'This document records your active business profile, MFS payment channels, tax/credit policies, and all customized application settings.',
    filename: `SME-Profile-Settings-Backup-${profile.id}.pdf`,
  };

  return renderPdfSpecToDownload(spec, profile, language);
}

export async function exportInvoiceOrReceiptToPDF(params: {
  mode: 'invoice' | 'receipt';
  customerDue: CustomerDue;
  paymentRecord?: PaymentRecord | null;
  profile: BusinessProfile;
  language: Language;
}): Promise<string> {
  const { mode, customerDue, paymentRecord, profile, language } = params;
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Ignore font readiness failures
    }
  }

  const isBn = language === 'bn';
  const remaining = Math.max(0, customerDue.amountDue - (customerDue.paidAmount || 0));
  const invoiceNumber = customerDue.invoiceNumber || `INV-${customerDue.id.replace('due-', '2026-')}`;
  const receiptNumber = paymentRecord?.receiptNumber || `MR-${customerDue.id.replace('due-', '2026-')}`;
  const receiptDate = paymentRecord?.date || customerDue.dateGiven || new Date().toISOString().slice(0, 10);
  const receiptAmount = paymentRecord?.amount || customerDue.paidAmount || 0;

  const { canvas, ctx } = createA4Canvas();
  const contentWidth = A4_PX_W - MARGIN_X * 2;
  let y = 76;

  // Store Header
  ctx.fillStyle = '#0f172a';
  ctx.font = `700 36px ${FONT_FAMILY}`;
  ctx.textAlign = 'left';
  ctx.fillText(profile.nameBn || profile.name, MARGIN_X, y);

  // Badge on right
  const badgeText =
    mode === 'invoice'
      ? isBn
        ? 'চালান / ইনভয়েস'
        : 'TAX INVOICE'
      : isBn
      ? 'টাকা প্রাপ্তি রসিদ'
      : 'MONEY RECEIPT';
  drawRoundedRect(ctx, A4_PX_W - MARGIN_X - 240, y - 34, 240, 44, 6, '#0f172a');
  ctx.fillStyle = '#ffffff';
  ctx.font = `700 20px ${FONT_FAMILY}`;
  ctx.textAlign = 'center';
  ctx.fillText(badgeText, A4_PX_W - MARGIN_X - 120, y - 6);

  y += 34;
  ctx.fillStyle = '#475569';
  ctx.font = `500 20px ${FONT_FAMILY}`;
  ctx.textAlign = 'left';
  ctx.fillText(profile.name, MARGIN_X, y);

  ctx.textAlign = 'right';
  ctx.fillText(
    `${mode === 'invoice' ? 'Invoice #:' : 'Receipt #:'} ${mode === 'invoice' ? invoiceNumber : receiptNumber}`,
    A4_PX_W - MARGIN_X,
    y
  );

  y += 28;
  ctx.textAlign = 'left';
  const contactLine = [
    profile.location,
    profile.phone || profile.bkashNumber ? `Tel/MFS: ${profile.phone || profile.bkashNumber}` : null,
    profile.binOrTin ? `BIN/TIN: ${profile.binOrTin}` : null,
  ]
    .filter(Boolean)
    .join(' · ');
  ctx.fillText(fitTextToWidth(ctx, contactLine, contentWidth * 0.65), MARGIN_X, y);
  ctx.textAlign = 'right';
  ctx.fillText(
    `${isBn ? 'তারিখ:' : 'Date:'} ${formatDateBD(mode === 'invoice' ? customerDue.dateGiven : receiptDate, language)}`,
    A4_PX_W - MARGIN_X,
    y
  );

  y += 24;
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(MARGIN_X, y);
  ctx.lineTo(A4_PX_W - MARGIN_X, y);
  ctx.stroke();

  // Customer info box
  y += 28;
  drawRoundedRect(ctx, MARGIN_X, y, contentWidth, 118, 10, '#f8fafc', '#cbd5e1');
  ctx.fillStyle = '#64748b';
  ctx.font = `700 17px ${FONT_FAMILY}`;
  ctx.textAlign = 'left';
  ctx.fillText(isBn ? 'গ্রাহকের বিবরণ (BILL TO)' : 'BILL TO CUSTOMER', MARGIN_X + 20, y + 32);

  ctx.fillStyle = '#0f172a';
  ctx.font = `700 25px ${FONT_FAMILY}`;
  ctx.fillText(customerDue.customerName, MARGIN_X + 20, y + 66);

  ctx.fillStyle = '#475569';
  ctx.font = `500 19px ${FONT_FAMILY}`;
  ctx.fillText(
    `${customerDue.phone || ''}${customerDue.customerAddress ? ` · ${customerDue.customerAddress}` : ''}`,
    MARGIN_X + 20,
    y + 96
  );

  const statusText =
    customerDue.status === 'paid'
      ? isBn
        ? 'সম্পূর্ণ পরিশোধিত'
        : 'PAID IN FULL'
      : remaining < customerDue.amountDue
      ? isBn
        ? 'আংশিক পরিশোধিত'
        : 'PARTIALLY PAID'
      : isBn
      ? 'বকেয়া'
      : 'UNPAID';
  ctx.textAlign = 'right';
  ctx.fillStyle =
    customerDue.status === 'paid' ? '#047857' : remaining < customerDue.amountDue ? '#b45309' : '#be123c';
  ctx.font = `700 22px ${FONT_FAMILY}`;
  ctx.fillText(statusText, A4_PX_W - MARGIN_X - 24, y + 70);

  y += 150;

  if (mode === 'invoice') {
    const items =
      customerDue.items && customerDue.items.length > 0
        ? customerDue.items
        : [
            {
              id: '1',
              description: customerDue.itemsDescription || (isBn ? 'সাধারণ পণ্যসামগ্রী' : 'General Merchandise'),
              quantity: 1,
              unitPrice: customerDue.amountDue,
              total: customerDue.amountDue,
            },
          ];

    const colWidths = [0.08, 0.44, 0.12, 0.18, 0.18];
    const headers = [
      '#',
      isBn ? 'মালের বিবরণ' : 'Item Description',
      isBn ? 'পরিমাণ' : 'Qty',
      isBn ? 'দর' : 'Rate',
      isBn ? 'মোট টাকা' : 'Total (BDT)',
    ];

    drawRoundedRect(ctx, MARGIN_X, y, contentWidth, 46, 6, '#f1f5f9', '#cbd5e1');
    let cx = MARGIN_X;
    ctx.fillStyle = '#0f172a';
    ctx.font = `700 18px ${FONT_FAMILY}`;
    headers.forEach((h, i) => {
      const cw = contentWidth * colWidths[i];
      ctx.textAlign = i >= 3 ? 'right' : i === 2 ? 'center' : 'left';
      const tx = i >= 3 ? cx + cw - 12 : i === 2 ? cx + cw / 2 : cx + 12;
      ctx.fillText(h, tx, y + 30);
      cx += cw;
    });
    y += 46;

    items.slice(0, 14).forEach((item, idx) => {
      const rh = 44;
      if (idx % 2 === 1) {
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(MARGIN_X, y, contentWidth, rh);
      }
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(MARGIN_X, y + rh);
      ctx.lineTo(MARGIN_X + contentWidth, y + rh);
      ctx.stroke();

      const vals = [
        String(idx + 1),
        item.description,
        String(item.quantity),
        formatTaka(item.unitPrice, language),
        formatTaka(item.total, language),
      ];
      let x = MARGIN_X;
      ctx.fillStyle = '#0f172a';
      ctx.font = `500 18px ${FONT_FAMILY}`;
      vals.forEach((v, i) => {
        const cw = contentWidth * colWidths[i];
        ctx.textAlign = i >= 3 ? 'right' : i === 2 ? 'center' : 'left';
        const tx = i >= 3 ? x + cw - 12 : i === 2 ? x + cw / 2 : x + 12;
        ctx.fillText(fitTextToWidth(ctx, v, cw - 20), tx, y + 29);
        x += cw;
      });
      y += rh;
    });

    y += 32;
    const sumX = A4_PX_W - MARGIN_X - 420;
    const sumRows = [
      { label: isBn ? 'মোট ইনভয়েস মূল্য:' : 'Subtotal:', val: formatTaka(customerDue.amountDue, language), color: '#0f172a' },
      { label: isBn ? 'পরিশোধিত টাকা:' : 'Amount Paid:', val: `- ${formatTaka(customerDue.paidAmount || 0, language)}`, color: '#047857' },
      { label: isBn ? 'অবশিষ্ট বকেয়া:' : 'Net Due Balance:', val: formatTaka(remaining, language), color: '#be123c', bold: true },
    ];
    sumRows.forEach((sr) => {
      if (sr.bold) {
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(sumX, y - 10);
        ctx.lineTo(A4_PX_W - MARGIN_X, y - 10);
        ctx.stroke();
        y += 14;
      }
      ctx.font = `${sr.bold ? 700 : 500} ${sr.bold ? 24 : 19}px ${FONT_FAMILY}`;
      ctx.fillStyle = '#475569';
      ctx.textAlign = 'left';
      ctx.fillText(sr.label, sumX, y + 18);
      ctx.fillStyle = sr.color;
      ctx.textAlign = 'right';
      ctx.fillText(sr.val, A4_PX_W - MARGIN_X, y + 18);
      y += 36;
    });
  } else {
    drawRoundedRect(ctx, MARGIN_X, y, contentWidth, 250, 12, '#f8fafc', '#cbd5e1');
    ctx.fillStyle = '#0f172a';
    ctx.font = `500 22px ${FONT_FAMILY}`;
    ctx.textAlign = 'left';
    const ackLine = isBn
      ? `${customerDue.customerName} (${customerDue.phone}) এর কাছ থেকে চালান নং ${invoiceNumber} বাবদ সর্বমোট প্রাপ্তি:`
      : `Received with thanks from ${customerDue.customerName} (${customerDue.phone}) for Invoice ${invoiceNumber}:`;
    const lines = wrapTextLines(ctx, ackLine, contentWidth - 48);
    lines.forEach((ln, i) => {
      ctx.fillText(ln, MARGIN_X + 24, y + 48 + i * 32);
    });

    drawRoundedRect(ctx, MARGIN_X + 24, y + 114, contentWidth - 48, 72, 8, '#ffffff', '#94a3b8');
    ctx.fillStyle = '#475569';
    ctx.font = `600 20px ${FONT_FAMILY}`;
    ctx.fillText(isBn ? 'প্রাপ্ত টাকার পরিমাণ:' : 'Received Amount:', MARGIN_X + 44, y + 158);

    ctx.fillStyle = '#047857';
    ctx.font = `700 32px ${FONT_FAMILY}`;
    ctx.textAlign = 'right';
    ctx.fillText(formatTaka(receiptAmount, language), A4_PX_W - MARGIN_X - 44, y + 160);

    ctx.fillStyle = '#334155';
    ctx.font = `600 19px ${FONT_FAMILY}`;
    ctx.textAlign = 'left';
    const methodLabel = paymentRecord?.paymentMethod ? paymentRecord.paymentMethod.toUpperCase() : 'CASH';
    ctx.fillText(`${isBn ? 'পেমেন্ট মাধ্যম:' : 'Payment Mode:'} ${methodLabel}`, MARGIN_X + 24, y + 224);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#be123c';
    ctx.fillText(`${isBn ? 'অবশিষ্ট বকেয়া:' : 'Remaining Balance:'} ${formatTaka(remaining, language)}`, A4_PX_W - MARGIN_X - 24, y + 224);
    y += 280;
  }

  // Notes & Signature
  y = Math.min(Math.max(y + 40, A4_PX_H - 300), A4_PX_H - 270);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(MARGIN_X, y);
  ctx.lineTo(A4_PX_W - MARGIN_X, y);
  ctx.stroke();

  y += 32;
  ctx.fillStyle = '#475569';
  ctx.font = `500 17px ${FONT_FAMILY}`;
  ctx.textAlign = 'left';
  const noteText =
    customerDue.notes ||
    profile.invoiceFooterNote ||
    (isBn
      ? 'বিক্রিত মাল ফেরতযোগ্য নয়। বাকি বিল সময়মতো পরিশোধ করে ব্যবসায়িক আস্থা বজায় রাখুন।'
      : 'Thank you for your business. Please clear pending dues on or before the due date.');
  wrapTextLines(ctx, noteText, contentWidth * 0.56).slice(0, 3).forEach((ln, i) => {
    ctx.fillText(ln, MARGIN_X, y + i * 24);
  });

  const sigX = A4_PX_W - MARGIN_X - 260;
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(sigX, y + 36);
  ctx.lineTo(A4_PX_W - MARGIN_X, y + 36);
  ctx.stroke();
  ctx.fillStyle = '#0f172a';
  ctx.font = `600 18px ${FONT_FAMILY}`;
  ctx.textAlign = 'center';
  ctx.fillText(isBn ? 'কর্তৃপক্ষের স্বাক্ষর ও সিল' : 'Authorized Signatory', sigX + 130, y + 64);

  drawPageFooter(ctx, 1, 1, profile, language);
  const pdfBytes = buildPdfFromJpegDataUrls([
    { dataUrl: canvas.toDataURL('image/jpeg', 0.92), widthPx: A4_PX_W, heightPx: A4_PX_H },
  ]);

  const filename =
    mode === 'invoice'
      ? `${invoiceNumber}-${profile.id}.pdf`
      : `${receiptNumber}-${profile.id}.pdf`;
  triggerPdfDownload(pdfBytes, filename);
  return filename;
}
