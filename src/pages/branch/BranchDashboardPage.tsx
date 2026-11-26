import React, { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { MetricCard } from '../../components/MetricCard';
import { StatusIndicator } from '../../components/StatusIndicator';
import { daysUntilExpiry, roundCurrency } from '../../utils/pharmaEngine';
import type { PreviewDatabaseState } from '../../utils/seedData';

export function BranchDashboardPage({
  branchId,
  data,
}: {
  branchId: string;
  data: PreviewDatabaseState;
}) {
  const navigate = useNavigate();
  const branch = data.branches.find((b) => b.id === branchId) ?? data.branches[0];

  const stats = useMemo(() => {
    const localBatches = data.batches.filter((b) => b.branchId === branchId);
    const localSales = data.sales.filter((s) => s.branchId === branchId);
    const pendingOps = data.outbox.filter(
      (o) => o.branchId === branchId && o.status !== 'ACKNOWLEDGED'
    ).length;

    const totalStock = localBatches
      .filter((b) => b.status === 'ACTIVE')
      .reduce((s, b) => s + b.availableBaseUnits, 0);
    const expiringSoon = localBatches.filter(
      (b) => b.status === 'ACTIVE' && daysUntilExpiry(b.expiryDate, data.businessDate) <= 90
    ).length;
    const revenue30d = roundCurrency(localSales.reduce((s, x) => s + x.totalAmount, 0));

    return { totalStock, expiringSoon, revenue30d, salesCount: localSales.length, pendingOps };
  }, [branchId, data]);

  const dailyChart = useMemo(() => {
    const byDay = new Map<string, number>();
    for (const s of data.sales.filter((x) => x.branchId === branchId)) {
      const k = s.soldAt.slice(5, 10);
      byDay.set(k, roundCurrency((byDay.get(k) ?? 0) + s.totalAmount));
    }
    return Array.from(byDay.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .slice(-10)
      .map(([date, total]) => ({ date, total }));
  }, [branchId, data.sales]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">{branch.name} — Branch Dashboard</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {branch.code} · {branch.regionCode} · Independent local branch node
          </p>
        </div>
        <div className="flex items-center gap-2">
          <StatusIndicator status={branch.connectionState} />
          <button
            type="button"
            onClick={() => navigate(`/branch/${branchId}/pos`)}
            className="px-3.5 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-md"
          >
            Open POS Counter
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <MetricCard
          label="Local Active Stock"
          value={stats.totalStock.toLocaleString()}
          detail="Base dispensing units"
          onClick={() => navigate(`/branch/${branchId}/inventory`)}
        />
        <MetricCard
          label="30-Day Local Sales"
          value={`$${stats.revenue30d.toLocaleString()}`}
          detail={`${stats.salesCount} receipts recorded`}
          tone="emerald"
          onClick={() => navigate(`/branch/${branchId}/sales`)}
        />
        <MetricCard
          label="Expiring <=90d Batches"
          value={stats.expiringSoon}
          detail="FEFO prioritized"
          tone={stats.expiringSoon > 0 ? 'amber' : 'neutral'}
          onClick={() => navigate(`/branch/${branchId}/expiry`)}
        />
        <MetricCard
          label="Sync Outbox Queue"
          value={stats.pendingOps}
          detail={`Last sync: ${new Date(branch.lastSyncAt).toLocaleTimeString()}`}
          tone={stats.pendingOps > 0 ? 'crimson' : 'emerald'}
          onClick={() => navigate(`/branch/${branchId}/sync`)}
        />
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4">
        <h2 className="text-sm font-semibold mb-3">Branch Revenue Trend</h2>
        <div className="h-60">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={dailyChart}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis dataKey="date" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip />
              <Bar dataKey="total" fill="#047857" radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
