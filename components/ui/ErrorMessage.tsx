'use client';

import React from 'react';
import { AlertCircle, AlertTriangle, X, RefreshCw } from 'lucide-react';

interface ErrorMessageProps {
  title?: string;
  message: string;
  variant?: 'error' | 'warning';
  onRetry?: () => void;
  onDismiss?: () => void;
  className?: string;
}

export function ErrorMessage({
  title,
  message,
  variant = 'error',
  onRetry,
  onDismiss,
  className = '',
}: ErrorMessageProps) {
  const isError = variant === 'error';

  return (
    <div
      role="alert"
      className={`p-3.5 rounded-xl border flex items-start justify-between gap-3 text-xs ${
        isError
          ? 'bg-rose-950/40 border-rose-800/50 text-rose-200'
          : 'bg-amber-950/40 border-amber-800/50 text-amber-200'
      } ${className}`}
    >
      <div className="flex items-start gap-2.5">
        {isError ? (
          <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
        ) : (
          <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
        )}
        <div className="space-y-0.5">
          {title && <div className="font-bold text-white text-xs">{title}</div>}
          <div className="text-[11px] leading-relaxed text-slate-300">{message}</div>
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        {onRetry && (
          <button
            onClick={onRetry}
            className="flex items-center gap-1 px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-[10px] font-semibold transition-colors"
          >
            <RefreshCw className="w-3 h-3" />
            <span>পুনরায় চেষ্টা</span>
          </button>
        )}
        {onDismiss && (
          <button
            onClick={onDismiss}
            className="p-1 rounded text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
            aria-label="Dismiss message"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>
  );
}
