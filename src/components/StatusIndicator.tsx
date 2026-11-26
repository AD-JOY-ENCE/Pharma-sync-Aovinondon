import React from 'react';
import { AlertTriangle, CheckCircle2, Clock, WifiOff, XCircle } from 'lucide-react';

interface StatusIndicatorProps {
  status: string;
}

export function StatusIndicator({ status }: StatusIndicatorProps) {
  const s = status.toUpperCase();

  if (['ONLINE', 'ACTIVE', 'ACKNOWLEDGED', 'RECEIVED', 'PASSED', 'COMPLETED', 'RESOLVED'].includes(s)) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>{status}</span>
      </span>
    );
  }

  if (['OFFLINE', 'SYNC_ERROR', 'RECALLED', 'EXPIRED', 'FAILED', 'FAILED_RETRYABLE', 'CRITICAL'].includes(s)) {
    const Icon = s === 'OFFLINE' ? WifiOff : XCircle;
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700 dark:text-red-400 whitespace-nowrap">
        <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>{status}</span>
      </span>
    );
  }

  if (['QUARANTINED', 'PENDING', 'IN_TRANSIT', 'DISPATCHED', 'CONFLICT_FLAGGED', 'WARNING', 'SIMULATED', 'OPEN'].includes(s)) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-400 whitespace-nowrap">
        <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>{status}</span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-400 whitespace-nowrap">
      <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{status}</span>
    </span>
  );
}
