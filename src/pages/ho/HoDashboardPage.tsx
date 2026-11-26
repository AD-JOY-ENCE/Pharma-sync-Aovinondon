import React, { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { MetricCard } from '../../components/MetricCard';
import { StatusIndicator } from '../../components/StatusIndicator';
import { calculateReorderRecommendation, daysUntilExpiry, roundCurrency } from '../../utils/pharmaEngine';
import type { PreviewDatabaseState } from '../../utils/seedData';

export function HoDashboardPage({ data }: { data: PreviewDatabaseState }) {
  const navigate = useNavigate();

  const metrics = useMemo(() => {
    const onlineBranches = data.branches.filter((b) => b.connectionState === 'ONLINE').length;
    const offlineBranches = data.branches.length - onlineBranches;
    const activeMeds = data.medicines.filter((m) => m.active).length;

    let totalStockUnits = 0;
    let totalValuation = 0;
    let expiredBatches = 0;
    let expiring90Value = 0;

    for (const bt of data.batches) {
      if (bt.availableBaseUnits > 0) {
        totalStockUnits += bt.availableBaseUnits;
        totalValuation += bt.availableBaseUnits * bt.purchasePriceBase;
      }
      const days = daysUntilExpiry(bt.expiryDate, data.businessDate);
      if (bt.status === 'EXPIRED' || days <= 0) {
        expiredBatches += 1;
      } else if (days <= 90 && bt.availableBaseUnits > 0) {
        expiring90Value += bt.availableBaseUnits * bt.sellingPriceBase;
      }
    }

    const todayStr = data.businessDate;
    const todaySales = data.sales
      .filter((s) => s.soldAt.slice(0, 10) === todayStr)
      .reduce((sum, s) => sum + s.totalAmount, 0);
    const monthlySales = data.sales.reduce((sum, s) => sum + s.totalAmount, 0);

    let lowStockCount = 0;
    for (const br of data.branches) {
      for (const med of data.medicines) {
        const onHand = data.batches
          .filter((b) => b.branchId === br.id && b.medicineId === med.id && b.status === 'ACTIVE')
          .reduce((s, b) => s + b.availableBaseUnits, 0);
        const sup = data.suppliers.find((sp) => sp.id === med.preferredSupplierId);
        const sold30 = data.sales
          .filter((sl) => sl.branchId === br.id)
          .flatMap((sl) => sl.items)
          .filter((it) => it.medicineId === med.id)
          .reduce((s, it) => s + it.baseUnitsDeducted, 0);
        const rec = calculateReorderRecommendation({
          branchId: br.id,
          medicineId: med.id,
          totalUnitsSoldLast30Days: sold30,
          supplierLeadTimeDays: sup?.leadTimeDays ?? 5,
          safetyStockUnits: med.safetyStockUnits,
          availableOnHandUnits: onHand,
          transfers: data.transfers,
        });
        if (rec.urgent) lowStockCount += 1;
      }
    }

    const pendingTransfers = data.transfers.filter((t) => t.status !== 'RECEIVED').length;
    const pendingSyncOps = data.outbox.filter((o) => o.status !== 'ACKNOWLEDGED').length;

    return {
      onlineBranches,
      offlineBranches,
      activeMeds,
      totalStockUnits,
      totalValuation: roundCurrency(totalValuation),
      todaySales: roundCurrency(todaySales),
      monthlySales: roundCurrency(monthlySales),
      lowStockCount,
      expiredBatches,
      expiring90Value: roundCurrency(expiring90Value),
      activeRecalls: data.recalls.length,
      pendingTransfers,
      pendingSyncOps,
    };
  }, [data]);

  const dailySalesChart = useMemo(() => {
    const byDate = new Map<string, number>();
    for (const sale of data.sales) {
      const d = sale.soldAt.slice(5, 10);
      byDate.set(d, roundCurrency((byDate.get(d) ?? 0) + sale.totalAmount));
    }
    return Array.from(byDate.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .slice(-14)
      .map(([date, revenue]) => ({ date, revenue }));
  }, [data.sales]);

  const branchComparisonChart = useMemo(() => {
    return data.branches.map((br) => {
      const revenue = roundCurrency(
        data.sales.filter((s) => s.branchId === br.id).reduce((sum, s) => sum + s.totalAmount, 0)
      );
      const valuation = roundCurrency(
        data.batches
          .filter((b) => b.branchId === br.id && b.availableBaseUnits > 0)
          .reduce((sum, b) => sum + b.availableBaseUnits * b.purchasePriceBase, 0)
      );
      return { name: br.code, revenue, valuation };
    });
  }, [data]);

  const expiryRiskChart = useMemo(() => {
    let expired = 0;
    let under90 = 0;
    let healthy = 0;
    for (const b of data.batches) {
      const d = daysUntilExpiry(b.expiryDate, data.businessDate);
      if (b.status === 'EXPIRED' || d <= 0) expired += 1;
      else if (d <= 90) under90 += 1;
      else healthy += 1;
    }
    return [
      { name: 'Healthy (>90d)', value: healthy, color: '#047857' },
      { name: 'Expiring <=90d', value: under90, color: '#D97706' },
      { name: 'Expired', value: expired, color: '#DC2626' },
    ];
  }, [data.batches, data.businessDate]);

  const topMedicines = useMemo(() => {
    const totals = new Map<string, { name: string; revenue: number; units: number }>();
    for (const s of data.sales) {
      for (const it of s.items) {
        const cur = totals.get(it.medicineId) ?? { name: it.medicineName, revenue: 0, units: 0 };
        cur.revenue = roundCurrency(cur.revenue + it.lineTotal);
        cur.units += it.baseUnitsDeducted;
        totals.set(it.medicineId, cur);
      }
    }
    return Array.from(totals.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 6);
  }, [data.sales]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Chain Overview Dashboard
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Consolidated inventory, sales, expiry risk, and synchronization health · Offline branches display last known synced snapshots
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('/ho/sync-monitor')}
          className="px-3.5 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-md whitespace-nowrap"
        >
          Open Sync Monitor
        </button>
      </div>

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        <MetricCard
          label="Branches Online"
          value={`${metrics.onlineBranches} / ${data.branches.length}`}
          detail={`${metrics.offlineBranches} offline`}
          tone={metrics.offlineBranches > 0 ? 'amber' : 'emerald'}
          onClick={() => navigate('/ho/branches')}
        />
        <MetricCard
          label="Catalogue Medicines"
          value={metrics.activeMeds}
          detail={`${metrics.totalStockUnits.toLocaleString()} base units`}
          onClick={() => navigate('/ho/catalogue')}
        />
        <MetricCard
          label="Inventory Valuation"
          value={`$${metrics.totalValuation.toLocaleString()}`}
          detail="At purchase cost"
          onClick={() => navigate('/ho/inventory')}
        />
        <MetricCard
          label="Today / 30d Sales"
          value={`$${metrics.todaySales.toFixed(2)}`}
          detail={`30d: $${metrics.monthlySales.toLocaleString()}`}
          tone="emerald"
          onClick={() => navigate('/ho/reports')}
        />
        <MetricCard
          label="Expiring <=90d Value"
          value={`$${metrics.expiring90Value.toLocaleString()}`}
          detail={`${metrics.expiredBatches} expired batches`}
          tone="amber"
          onClick={() => navigate('/ho/expiry')}
        />
        <MetricCard
          label="Pending Sync Ops"
          value={metrics.pendingSyncOps}
          detail={`${metrics.activeRecalls} recall · ${metrics.pendingTransfers} transfers`}
          tone={metrics.pendingSyncOps > 0 ? 'crimson' : 'emerald'}
          onClick={() => navigate('/ho/sync-monitor')}
        />
      </div>

      {/* Charts Row 1 */}
      <div className="grid lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold">Daily Chain Revenue (Last 14 Days)</h2>
            <span className="text-xs text-slate-500 font-mono">USD</span>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={dailySalesChart}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="revenue" fill="#047857" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold">Sales & Valuation by Branch</h2>
            <span className="text-xs text-slate-500">3 Branch Nodes</span>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={branchComparisonChart}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis yAxisId="left" tick={{ fontSize: 11 }} />
                <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar yAxisId="right" dataKey="revenue" name="30d Sales ($)" fill="#0F766E" radius={[3, 3, 0, 0]} />
                <Bar yAxisId="left" dataKey="valuation" name="Stock Value ($)" fill="#1E3A8A" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Charts Row 2: Expiry Risk, Top Medicines, Branch Sync Health */}
      <div className="grid lg:grid-cols-12 gap-4">
        <div className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4">
          <h2 className="text-sm font-semibold mb-3">Batch Expiry Risk Breakdown</h2>
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={expiryRiskChart} dataKey="value" nameKey="name" innerRadius={48} outerRadius={78} paddingAngle={2}>
                  {expiryRiskChart.map((entry, idx) => (
                    <Cell key={idx} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="space-y-1 text-xs mt-2">
            {expiryRiskChart.map((e) => (
              <div key={e.name} className="flex justify-between">
                <span className="text-slate-600 dark:text-slate-400">{e.name}</span>
                <span className="font-mono tabular-nums font-medium">{e.value} batches</span>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4">
          <h2 className="text-sm font-semibold mb-3">Top-Selling Medicines (30d)</h2>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {topMedicines.map((m) => (
              <div key={m.name} className="py-2 flex items-center justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <div className="font-medium text-slate-900 dark:text-slate-100 truncate">{m.name}</div>
                  <div className="text-slate-500 tabular-nums">{m.units} base units sold</div>
                </div>
                <div className="font-mono font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                  ${m.revenue.toFixed(2)}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold">Branch Sync & Staleness</h2>
            <span className="text-xs text-slate-500">Cat v{data.catalogueVersion}</span>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {data.branches.map((b) => {
              const pending = data.outbox.filter((o) => o.branchId === b.id && o.status !== 'ACKNOWLEDGED').length;
              return (
                <div key={b.id} className="py-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <button
                      type="button"
                      onClick={() => navigate(`/branch/${b.id}/dashboard`)}
                      className="text-xs font-semibold text-slate-900 dark:text-slate-100 hover:underline truncate block"
                    >
                      {b.name}
                    </button>
                    <div className="text-[11px] text-slate-500 font-mono">
                      Last sync: {new Date(b.lastSyncAt).toLocaleTimeString()} · {pending} pending
                    </div>
                    {b.connectionState !== 'ONLINE' && (
                      <div className="text-[11px] text-amber-700 dark:text-amber-400">
                        Stale central view (branch disconnected)
                      </div>
                    )}
                  </div>
                  <StatusIndicator status={b.connectionState} />
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
