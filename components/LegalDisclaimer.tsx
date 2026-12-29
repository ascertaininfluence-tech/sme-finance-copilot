'use client';

import React from 'react';
import { Scale } from 'lucide-react';
import type { Language } from '@/lib/types';
import {
  LEGAL_DISCLAIMER_BN,
  LEGAL_DISCLAIMER_EN,
} from '@/lib/legal-disclaimer';

interface LegalDisclaimerProps {
  language: Language;
  variant?: 'footer' | 'panel';
  showBothLanguages?: boolean;
  className?: string;
}

export default function LegalDisclaimer({
  language,
  variant = 'footer',
  showBothLanguages = true,
  className = '',
}: LegalDisclaimerProps) {
  const isBangla = language === 'bn';
  const primaryText = isBangla ? LEGAL_DISCLAIMER_BN : LEGAL_DISCLAIMER_EN;
  const secondaryText = isBangla ? LEGAL_DISCLAIMER_EN : LEGAL_DISCLAIMER_BN;

  if (variant === 'panel') {
    return (
      <div
        role="note"
        aria-label="Legal and Trademark Disclaimer"
        className={`rounded-xl border border-slate-800/80 bg-slate-900/50 px-3.5 py-2.5 text-[11px] leading-relaxed text-slate-400 ${className}`}
      >
        <div className="flex items-start gap-2">
          <Scale className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-500" aria-hidden="true" />
          <div className="space-y-1 min-w-0">
            <p className="text-slate-400">{primaryText}</p>
            {showBothLanguages && (
              <p className="text-[10.5px] text-slate-500">{secondaryText}</p>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      role="note"
      aria-label="Legal and Trademark Disclaimer"
      className={`border-t border-slate-900/80 pt-3 text-[11px] leading-relaxed text-slate-500 ${className}`}
    >
      <div className="flex items-start justify-center gap-2 text-left sm:text-center">
        <Scale className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-600" aria-hidden="true" />
        <div className="space-y-1 max-w-5xl">
          <p>{primaryText}</p>
          {showBothLanguages && (
            <p className="text-[10.5px] text-slate-500/80">{secondaryText}</p>
          )}
        </div>
      </div>
    </div>
  );
}
