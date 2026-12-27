'use client';

import React from 'react';

export function LoadingCardSkeleton() {
  return (
    <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800/80 space-y-3">
      <div className="flex justify-between items-center">
        <div className="h-3 w-24 rounded skeleton-shimmer" />
        <div className="h-4 w-4 rounded-full skeleton-shimmer" />
      </div>
      <div className="h-7 w-32 rounded skeleton-shimmer" />
      <div className="h-3 w-40 rounded skeleton-shimmer" />
    </div>
  );
}

export function LoadingTableSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="rounded-xl border border-slate-800 overflow-hidden bg-slate-900/40 p-4 space-y-3">
      <div className="h-4 w-48 rounded skeleton-shimmer mb-4" />
      {Array.from({ length: rows }).map((_, idx) => (
        <div key={idx} className="flex items-center justify-between gap-4 py-2 border-b border-slate-800/40">
          <div className="h-3.5 w-32 rounded skeleton-shimmer" />
          <div className="h-3.5 w-24 rounded skeleton-shimmer" />
          <div className="h-3.5 w-16 rounded skeleton-shimmer" />
          <div className="h-3.5 w-20 rounded skeleton-shimmer" />
        </div>
      ))}
    </div>
  );
}
