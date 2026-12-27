import {
  BusinessProfile,
  FinancialHealthMetrics,
  CustomerDue,
  SupplierPayable,
  Transaction,
  LoanSimulation,
} from '@/lib/types';
import { Language } from '@/lib/i18n';

export interface GenerateAnalysisParams {
  analysisType: 'full_audit' | 'dues_triage' | 'loan_assessment' | 'cashflow_defense';
  language: Language;
  profile: BusinessProfile;
  metrics: FinancialHealthMetrics;
  customerDues?: CustomerDue[];
  supplierPayables?: SupplierPayable[];
  transactions?: Transaction[];
  anomalies?: any[];
  loanParams?: LoanSimulation;
  targetCustomer?: CustomerDue;
  customPrompt?: string;
}

export interface ChatParams {
  message: string;
  history?: Array<{ role: 'user' | 'assistant'; content: string }>;
  language: Language;
  profile: BusinessProfile;
  metrics: FinancialHealthMetrics;
  customerDues?: CustomerDue[];
  supplierPayables?: SupplierPayable[];
  transactions?: Transaction[];
  anomalies?: any[];
}

export const AIService = {
  async generateAnalysis(params: GenerateAnalysisParams): Promise<{ success: boolean; report?: string; error?: string }> {
    try {
      const res = await fetch('/api/cfo/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params),
      });
      const data = await res.json();
      return data;
    } catch (e: unknown) {
      const err = e as Error;
      return { success: false, error: err.message || 'Network request failed' };
    }
  },

  async sendChatMessage(params: ChatParams): Promise<{ success: boolean; reply?: string; error?: string }> {
    try {
      const res = await fetch('/api/cfo/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params),
      });
      const data = await res.json();
      return data;
    } catch (e: unknown) {
      const err = e as Error;
      return { success: false, error: err.message || 'Network request failed' };
    }
  },
};
