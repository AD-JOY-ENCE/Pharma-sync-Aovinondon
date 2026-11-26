import React, { useMemo, useState } from 'react';
import { DataTable } from '../../components/DataTable';
import { StatusIndicator } from '../../components/StatusIndicator';
import { apiClient } from '../../services/apiClient';
import { calculateReorderRecommendation, roundCurrency } from '../../utils/pharmaEngine';
import type { PreviewDatabaseState } from '../../utils/seedData';
import type { StockTransfer } from '../../types/pharma';

export function HoBranchesPage({
  data,
  onRefresh,
}: {
  data: PreviewDatabaseState;
  onRefresh: () => void;
}) {
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [regionCode, setRegionCode] = useState('REG-DHK');
  const [city, setCity] = useState('');

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiClient.createBranch({ code, name, regionCode, city, address: `${city} Pharmacy Hub` });
    setName('');
    setCode('');
    setCity('');
    onRefresh();
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold">Branch Management</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Independent Spring Boot + File-Based H2 Branch Nodes
        </p>
      </div>

      <form
        onSubmit={handleAdd}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4 grid sm:grid-cols-5 gap-3 items-end"
      >
        <input
          required
          placeholder="Code (e.g. RAJ-04)"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          className="px-3 py-1.5 text-sm border border-slate-300 dark:border-slate-700 rounded bg-slate-50 dark:bg-slate-950"
        />
        <input
          required
          placeholder="Branch Name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="px-3 py-1.5 text-sm border border-slate-300 dark:border-slate-700 rounded bg-slate-50 dark:bg-slate-950"
        />
        <select
          value={regionCode}
          onChange={(e) => setRegionCode(e.target.value)}
          className="px-3 py-1.5 text-sm border border-slate-300 dark:border-slate-700 rounded bg-slate-50 dark:bg-slate-950"
        >
          <option value="REG-DHK">REG-DHK</option>
          <option value="REG-CTG">REG-CTG</option>
          <option value="REG-SYL">REG-SYL</option>
        </select>
        <input
          required
          placeholder="City"
          value={city}
          onChange={(e) => setCity(e.target.value)}
          className="px-3 py-1.5 text-sm border border-slate-300 dark:border-slate-700 rounded bg-slate-50 dark:bg-slate-950"
        />
        <button type="submit" className="px-4 py-1.5 text-xs font-semibold text-white bg-emerald-700 rounded">
          Register Branch
        </button>
      </form>

      <DataTable
        rows={data.branches}
        rowKey={(b) => b.id}
        columns={[
          { key: 'code', header: 'Branch ID / Code', render: (b) => <span className="font-mono text-xs font-semibold">{b.id} · {b.code}</span> },
          { key: 'name', header: 'Name & City', render: (b) => <div><div className="font-medium text-xs">{b.name}</div><div className="text-[11px] text-slate-500">{b.address}</div></div> },
          { key: 'reg', header: 'Region', render: (b) => <span className="font-mono text-xs">{b.regionCode}</span> },
          { key: 'ver', header: 'Cat Ver', render: (b) => <span className="font-mono text-xs">v{b.catalogueVersion}</span> },
          { key: 'sync', header: 'Last Sync', render: (b) => <span className="font-mono text-xs">{new Date(b.lastSyncAt).toLocaleString()}</span> },
          { key: 'st', header: 'Connectivity', render: (b) => <StatusIndicator status={b.connectionState} /> },
        ]}
      />
    </div>
  );
}

export function HoTransfersPage({
  data,
  onRefresh,
}: {
  data: PreviewDatabaseState;
  onRefresh: () => void;
}) {
  const [fromBranchId, setFromBranchId] = useState('BR-001');
  const [toBranchId, setToBranchId] = useState('BR-002');
  const [batchId, setBatchId] = useState('');
  const [qty, setQty] = useState(50);
  const [receiveInputs, setReceiveInputs] = useState<Record<string, number>>({});

  const availableSourceBatches = useMemo(
    () => data.batches.filter((b) => b.branchId === fromBranchId && b.status === 'ACTIVE' && b.availableBaseUnits > 10),
    [data.batches, fromBranchId]
  );

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const chosenBatchId = batchId || availableSourceBatches[0]?.id;
    if (!chosenBatchId) return;
    await apiClient.createTransfer({ fromBranchId, toBranchId, batchId: chosenBatchId, dispatchedBaseUnits: qty });
    onRefresh();
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold">Inter-Branch Stock Transfers</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          FR6 · Draft → Dispatched → In Transit → Received · Preserves in-transit units & flags receipt discrepancies
        </p>
      </div>

      <form
        onSubmit={handleCreate}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4 grid sm:grid-cols-5 gap-3 items-end"
      >
        <div>
          <label className="block text-[11px] text-slate-500 mb-1">From Branch</label>
          <select
            value={fromBranchId}
            onChange={(e) => { setFromBranchId(e.target.value); setBatchId(''); }}
            className="w-full px-2.5 py-1.5 text-xs border border-slate-300 dark:border-slate-700 rounded bg-slate-50 dark:bg-slate-950"
          >
            {data.branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-[11px] text-slate-500 mb-1">To Branch</label>
          <select
            value={toBranchId}
            onChange={(e) => setToBranchId(e.target.value)}
            className="w-full px-2.5 py-1.5 text-xs border border-slate-300 dark:border-slate-700 rounded bg-slate-50 dark:bg-slate-950"
          >
            {data.branches.filter((b) => b.id !== fromBranchId).map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
        </div>
        <div className="sm:col-span-2">
          <label className="block text-[11px] text-slate-500 mb-1">Active Source Batch</label>
          <select
            value={batchId || availableSourceBatches[0]?.id || ''}
            onChange={(e) => setBatchId(e.target.value)}
            className="w-full px-2.5 py-1.5 text-xs border border-slate-300 dark:border-slate-700 rounded bg-slate-50 dark:bg-slate-950"
          >
            {availableSourceBatches.slice(0, 30).map((bt) => {
              const med = data.medicines.find((m) => m.id === bt.medicineId);
              return (
                <option key={bt.id} value={bt.id}>
                  {bt.batchNumber} · {med?.brandName} ({bt.availableBaseUnits} avail)
                </option>
              );
            })}
          </select>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="number"
            min={1}
            value={qty}
            onChange={(e) => setQty(Number(e.target.value))}
            className="w-20 px-2.5 py-1.5 text-xs font-mono border border-slate-300 dark:border-slate-700 rounded bg-slate-50 dark:bg-slate-950"
          />
          <button type="submit" className="px-3 py-1.5 text-xs font-semibold text-white bg-emerald-700 rounded whitespace-nowrap">
            Create Draft
          </button>
        </div>
      </form>

      <DataTable<StockTransfer>
        rows={data.transfers}
        rowKey={(t) => t.id}
        columns={[
          { key: 'id', header: 'Transfer', render: (t) => <span className="font-mono text-xs font-semibold">{t.id}</span> },
          { key: 'route', header: 'Route', render: (t) => <span className="text-xs font-mono">{t.fromBranchId} → {t.toBranchId}</span> },
          {
            key: 'med',
            header: 'Medicine / Batch',
            render: (t) => {
              const med = data.medicines.find((m) => m.id === t.medicineId);
              return <span className="text-xs">{med?.brandName} · <span className="font-mono">{t.batchNumber}</span></span>;
            },
          },
          {
            key: 'qty',
            header: 'Dispatched / Received',
            align: 'right',
            render: (t) => (
              <span className="font-mono text-xs tabular-nums">
                {t.dispatchedBaseUnits} / {t.receivedBaseUnits ?? '—'}
                {t.hasDiscrepancy ? ' (Discrepancy)' : ''}
              </span>
            ),
          },
          { key: 'st', header: 'State', render: (t) => <StatusIndicator status={t.status} /> },
          {
            key: 'act',
            header: 'Workflow',
            render: (t) => (
              <div className="flex items-center gap-2">
                {t.status === 'DRAFT' && (
                  <button
                    type="button"
                    onClick={async () => { await apiClient.dispatchTransfer(t.id); onRefresh(); }}
                    className="px-2.5 py-1 text-xs bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 rounded"
                  >
                    Dispatch
                  </button>
                )}
                {(t.status === 'DISPATCHED' || t.status === 'IN_TRANSIT') && (
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      min={0}
                      value={receiveInputs[t.id] ?? t.dispatchedBaseUnits}
                      onChange={(e) => setReceiveInputs({ ...receiveInputs, [t.id]: Number(e.target.value) })}
                      aria-label={`Received quantity for ${t.id}`}
                      className="w-16 px-2 py-1 text-xs font-mono border rounded bg-white dark:bg-slate-950"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        await apiClient.receiveTransfer(t.id, receiveInputs[t.id] ?? t.dispatchedBaseUnits);
                        onRefresh();
                      }}
                      className="px-2.5 py-1 text-xs bg-emerald-700 text-white rounded"
                    >
                      Receive
                    </button>
                  </div>
                )}
              </div>
            ),
          },
        ]}
      />
    </div>
  );
}

export function HoRecallsPage({
  data,
  onRefresh,
}: {
  data: PreviewDatabaseState;
  onRefresh: () => void;
}) {
  const [medicineId, setMedicineId] = useState(data.medicines[0]?.id || 'MED-001');
  const [batchNumber, setBatchNumber] = useState('');
  const [reason, setReason] = useState('');

  const handleIssue = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiClient.createRecall({ medicineId, batchNumber, reason });
    setBatchNumber('');
    setReason('');
    onRefresh();
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold">Medicine Batch Recalls</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          FR7 · Observer propagation blocks recalled batches at online branches immediately and flags offline post-recall sales on sync
        </p>
      </div>

      <form
        onSubmit={handleIssue}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4 grid sm:grid-cols-4 gap-3 items-end"
      >
        <div>
          <label className="block text-[11px] text-slate-500 mb-1">Medicine</label>
          <select
            value={medicineId}
            onChange={(e) => setMedicineId(e.target.value)}
            className="w-full px-2.5 py-1.5 text-xs border border-slate-300 dark:border-slate-700 rounded bg-slate-50 dark:bg-slate-950"
          >
            {data.medicines.map((m) => (
              <option key={m.id} value={m.id}>{m.brandName} ({m.strength})</option>
            ))}
          </select>
        </div>
        <input
          required
          placeholder="Batch Number (e.g. ANT-2601A)"
          value={batchNumber}
          onChange={(e) => setBatchNumber(e.target.value)}
          className="px-3 py-1.5 text-xs font-mono border border-slate-300 dark:border-slate-700 rounded bg-slate-50 dark:bg-slate-950"
        />
        <input
          required
          placeholder="Official Recall Reason"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          className="px-3 py-1.5 text-xs border border-slate-300 dark:border-slate-700 rounded bg-slate-50 dark:bg-slate-950"
        />
        <button type="submit" className="px-4 py-1.5 text-xs font-semibold text-white bg-red-700 hover:bg-red-800 rounded">
          Issue Official Recall
        </button>
      </form>

      <DataTable
        rows={data.recalls}
        rowKey={(r) => r.id}
        columns={[
          { key: 'id', header: 'Recall ID', render: (r) => <span className="font-mono text-xs">{r.id}</span> },
          {
            key: 'med',
            header: 'Medicine & Batch',
            render: (r) => {
              const med = data.medicines.find((m) => m.id === r.medicineId);
              return <div className="text-xs"><span className="font-medium">{med?.brandName}</span> · <span className="font-mono">{r.batchNumber}</span></div>;
            },
          },
          { key: 'reason', header: 'Reason', render: (r) => <span className="text-xs">{r.reason}</span> },
          { key: 'ts', header: 'Official Time', render: (r) => <span className="font-mono text-xs">{new Date(r.officialRecallAt).toLocaleString()}</span> },
          { key: 'acks', header: 'Branch Acks', render: (r) => <span className="font-mono text-xs">{r.acknowledgedBranchIds.length} / {data.branches.length}</span> },
          {
            key: 'post',
            header: 'Post-Recall Sales',
            align: 'right',
            render: (r) => (
              <span className={`font-mono text-xs font-semibold ${r.postRecallSalesCount > 0 ? 'text-red-600' : ''}`}>
                {r.postRecallSalesCount}
              </span>
            ),
          },
        ]}
      />
    </div>
  );
}

export function HoReordersPage({ data }: { data: PreviewDatabaseState }) {
  const rows = useMemo(() => {
    const out: Array<{
      id: string;
      branchCode: string;
      medicineName: string;
      onHand: number;
      inTransit: number;
      avgDaily: number;
      reorderPoint: number;
      suggestedQty: number;
      urgent: boolean;
      reason: string;
    }> = [];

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

        out.push({
          id: `${br.id}-${med.id}`,
          branchCode: br.code,
          medicineName: `${med.brandName} (${med.strength})`,
          onHand,
          inTransit: rec.incomingInTransitUnits,
          avgDaily: rec.avgDailySales,
          reorderPoint: rec.reorderPointUnits,
          suggestedQty: rec.suggestedOrderUnits,
          urgent: rec.urgent,
          reason: rec.reason,
        });
      }
    }
    return out.sort((a, b) => Number(b.urgent) - Number(a.urgent) || b.suggestedQty - a.suggestedQty);
  }, [data]);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold">Reorder Recommendations (FR9)</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Formula: Reorder Point = Avg Daily Sales (30d) × Lead Time + Safety Stock · Inventory Position = On-Hand + In-Transit (excludes Draft/Received to prevent double-counting)
        </p>
      </div>
      <DataTable
        rows={rows}
        rowKey={(r) => r.id}
        searchPlaceholder="Filter medicine or branch code..."
        searchPredicate={(r, q) =>
          r.medicineName.toLowerCase().includes(q) || r.branchCode.toLowerCase().includes(q)
        }
        columns={[
          { key: 'br', header: 'Branch', render: (r) => <span className="font-mono text-xs">{r.branchCode}</span> },
          { key: 'med', header: 'Medicine', render: (r) => <span className="text-xs font-medium">{r.medicineName}</span> },
          { key: 'oh', header: 'On-Hand', align: 'right', render: (r) => <span className="font-mono text-xs tabular-nums">{r.onHand}</span> },
          { key: 'it', header: 'In-Transit', align: 'right', render: (r) => <span className="font-mono text-xs tabular-nums">{r.inTransit}</span> },
          { key: 'rop', header: 'ROP', align: 'right', render: (r) => <span className="font-mono text-xs tabular-nums">{r.reorderPoint}</span> },
          {
            key: 'sug',
            header: 'Suggested Order',
            align: 'right',
            render: (r) => (
              <span className={`font-mono text-xs font-semibold tabular-nums ${r.suggestedQty > 0 ? 'text-red-700 dark:text-red-400' : ''}`}>
                {r.suggestedQty}
              </span>
            ),
          },
          { key: 'rsn', header: 'Calculation Reason', render: (r) => <span className="text-xs text-slate-500">{r.reason}</span> },
        ]}
      />
    </div>
  );
}

export function HoReportsPage({ data }: { data: PreviewDatabaseState }) {
  const byBranch = useMemo(() => {
    return data.branches.map((br) => {
      const branchSales = data.sales.filter((s) => s.branchId === br.id);
      const gross = roundCurrency(branchSales.reduce((s, x) => s + x.subtotalAmount, 0));
      const returns = roundCurrency(branchSales.reduce((s, x) => s + (x.returnedAmount ?? 0), 0));
      const net = roundCurrency(branchSales.reduce((s, x) => s + x.totalAmount - (x.returnedAmount ?? 0), 0));
      return {
        id: br.id,
        name: br.name,
        txCount: branchSales.length,
        gross,
        returns,
        net,
      };
    });
  }, [data]);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold">Consolidated Sales Reports</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          30-day revenue, returns, and transaction volume across all branches
        </p>
      </div>
      <DataTable
        rows={byBranch}
        rowKey={(r) => r.id}
        columns={[
          { key: 'br', header: 'Branch', render: (r) => <span className="font-medium text-xs">{r.name}</span> },
          { key: 'tx', header: 'Transactions', align: 'right', render: (r) => <span className="font-mono text-xs">{r.txCount}</span> },
          { key: 'gr', header: 'Gross Sales', align: 'right', render: (r) => <span className="font-mono text-xs">${r.gross.toFixed(2)}</span> },
          { key: 'rt', header: 'Returns', align: 'right', render: (r) => <span className="font-mono text-xs text-amber-700">${r.returns.toFixed(2)}</span> },
          { key: 'nt', header: 'Net Revenue', align: 'right', render: (r) => <span className="font-mono text-xs font-semibold text-emerald-700 dark:text-emerald-400">${r.net.toFixed(2)}</span> },
        ]}
      />
    </div>
  );
}
