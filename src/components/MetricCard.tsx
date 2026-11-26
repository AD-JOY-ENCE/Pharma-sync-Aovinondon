import React from 'react';

interface MetricCardProps {
  label: string;
  value: string | number;
  detail?: string;
  tone?: 'neutral' | 'emerald' | 'amber' | 'crimson';
  onClick?: () => void;
}

export function MetricCard({
  label,
  value,
  detail,
  tone = 'neutral',
  onClick,
}: MetricCardProps) {
  const valueToneClass =
    tone === 'emerald'
      ? 'text-emerald-700 dark:text-emerald-400'
      : tone === 'amber'
        ? 'text-amber-700 dark:text-amber-400'
        : tone === 'crimson'
          ? 'text-red-700 dark:text-red-400'
          : 'text-slate-900 dark:text-slate-100';

  const content = (
    <div className="flex flex-col justify-between gap-2 p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg text-left transition-colors hover:border-slate-300 dark:hover:border-slate-700">
      <div className="text-xs font-medium text-slate-500 dark:text-slate-400 truncate">
        {label}
      </div>
      <div className={`text-2xl font-semibold tracking-tight tabular-nums font-mono ${valueToneClass}`}>
        {value}
      </div>
      {detail && (
        <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
          {detail}
        </div>
      )}
    </div>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="w-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 rounded-lg"
      >
        {content}
      </button>
    );
  }
  return content;
}
