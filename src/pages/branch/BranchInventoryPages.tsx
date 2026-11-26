import React, { useMemo, useState } from 'react';
import { DataTable } from '../../components/DataTable';
import { StatusIndicator } from '../../components/StatusIndicator';
import { apiClient } from '../../services/apiClient';
import { daysUntilExpiry } from '../../utils/pharmaEngine';
import type { PreviewDatabaseState } from '../../utils/seedData';
import type { Batch } from '../../types/pharma';

export function BranchInventoryPage({
  branchId,
  data,
}: {
  branchId: string;
  data: PreviewDatabaseState;
}) {
  const rows = useMemo(() => {
    return data.medicines.map((med) => {
      const batches = data.batches.filter(
        (b) => b.branchId === branchId && b.medicineId === med.id
      );
      const activeUnits = batches
        .filter((b) => b.status === 'ACTIVE' && daysUntilExpiry(b.expiryDate, data.businessDate) > 0)
        .reduce((s, b) => s + b.availableBaseUnits, 0);
      const price = batches[0]?.sellingPriceBase ?? 0;
      return { med, activeUnits, batchCount: batches.length, price };
    });
  }, [branchId, data]);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold">Local Branch Inventory ({branchId})</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Eligible sellable stock aggregated across local batches
        </p>
      </div>
      <DataTable
        rows={rows}
        rowKey={(r) => r.med.id}
        searchPlaceholder="Search brand, generic, or barcode..."
        searchPredicate={(r, q) =>
          r.med.brandName.toLowerCase().includes(q) ||
          r.med.genericName.toLowerCase().includes(q) ||
          r.med.barcode.includes(q)
        }
        columns={[
          {
            key: 'med',
            header: 'Medicine',
            render: (r) => (
              <div>
                <div className="font-medium text-xs">{r.med.brandName} ({r.med.strength})</div>
                <div className="text-[11px] text-slate-500">{r.med.genericName} · {r.med.barcode}</div>
              </div>
            ),
          },
          { key: 'cat', header: 'Category', render: (r) => <span className="text-xs">{r.med.category}</span> },
          { key: 'bc', header: 'Batches', align: 'right', render: (r) => <span className="font-mono text-xs">{r.batchCount}</span> },
          { key: 'pr', header: 'Local Price', align: 'right', render: (r) => <span className="font-mono text-xs">${r.price.toFixed(2)}</span> },
          {
            key: 'qty',
            header: 'Sellable Stock',
            align: 'right',
            render: (r) => (
              <span className={`font-mono text-xs font-semibold ${r.activeUnits <= r.med.safetyStockUnits ? 'text-amber-700 dark:text-amber-400' : ''}`}>
                {r.activeUnits.toLocaleString()} {r.med.baseUnitName.toLowerCase()}s
              </span>
            ),
          },
        ]}
      />
    </div>
  );
}

export function BranchBatchesPage({
  branchId,
  data,
  onRefresh,
}: {
  branchId: string;
  data: PreviewDatabaseState;
  onRefresh: () => void;
}) {
  const localBatches = useMemo(
    () =>
      data.batches
        .filter((b) => b.branchId === branchId)
        .sort((a, b) => a.expiryDate.localeCompare(b.expiryDate)),
    [branchId, data.batches]
  );

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold">Branch Medicine Batches (FEFO Order)</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Sorted by earliest expiry date · Quarantine / Release controls
        </p>
      </div>
      <DataTable<Batch>
        rows={localBatches}
        rowKey={(b) => b.id}
        searchPlaceholder="Filter batch number..."
        searchPredicate={(b, q) => b.batchNumber.toLowerCase().includes(q)}
        columns={[
          { key: 'bn', header: 'Batch #', render: (b) => <span className="font-mono text-xs font-medium">{b.batchNumber}</span> },
          {
            key: 'med',
            header: 'Medicine',
            render: (b) => {
              const m = data.medicines.find((x) => x.id === b.medicineId);
              return <span className="text-xs">{m ? `${m.brandName} (${m.strength})` : b.medicineId}</span>;
            },
          },
          { key: 'exp', header: 'Expiry Date', render: (b) => <span className="font-mono text-xs">{b.expiryDate}</span> },
          { key: 'qty', header: 'Available', align: 'right', render: (b) => <span className="font-mono text-xs">{b.availableBaseUnits}</span> },
          { key: 'st', header: 'Status', render: (b) => <StatusIndicator status={b.status} /> },
          {
            key: 'act',
            header: 'Action',
            render: (b) =>
              b.status === 'ACTIVE' ? (
                <button
                  type="button"
                  onClick={async () => { await apiClient.updateBatchStatus(b.id, 'QUARANTINED'); onRefresh(); }}
                  className="px-2 py-1 text-[11px] border border-amber-300 dark:border-amber-800 text-amber-700 dark:text-amber-400 rounded"
                >
                  Quarantine
                </button>
              ) : b.status === 'QUARANTINED' ? (
                <button
                  type="button"
                  onClick={async () => { await apiClient.updateBatchStatus(b.id, 'ACTIVE'); onRefresh(); }}
                  className="px-2 py-1 text-[11px] border border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-400 rounded"
                >
                  Release
                </button>
              ) : null,
          },
        ]}
      />
    </div>
  );
}

export function BranchReceivingPage({
  branchId,
  data,
  onRefresh,
}: {
  branchId: string;
  data: PreviewDatabaseState;
  onRefresh: () => void;
}) {
  const [medicineId, setMedicineId] = useState(data.medicines[0]?.id || 'MED-001');
  const [supplierId, setSupplierId] = useState(data.suppliers[0]?.id || 'SUP-01');
  const [batchNumber, setBatchNumber] = useState('');
  const [expiryDate, setExpiryDate] = useState('2028-06-30');
  const [receivedBaseUnits, setReceivedBaseUnits] = useState(200);
  const [purchasePriceBase, setPurchasePriceBase] = useState(0.12);
  const [msg, setMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    await apiClient.receiveStock(branchId, {
      medicineId,
      supplierId,
      batchNumber,
      expiryDate,
      receivedBaseUnits,
      purchasePriceBase,
    });
    setBatchNumber('');
    setMsg('Stock received locally & queued in Sync Outbox');
    onRefresh();
  };

  return (
    <div className="space-y-4 max-w-2xl">
      <div>
        <h1 className="text-xl font-bold">Stock Receiving (Offline-Capable)</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          FR2 & FR3 · Creates durable batch record locally and emits STOCK_RECEIVED operation
        </p>
      </div>

      {msg && (
        <div className="p-3 rounded bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-700 dark:text-emerald-300">
          {msg}
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-3"
      >
        <div className="grid sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs text-slate-500 mb-1">Medicine</label>
            <select
              value={medicineId}
              onChange={(e) => setMedicineId(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded bg-slate-50 dark:bg-slate-950"
            >
              {data.medicines.map((m) => (
                <option key={m.id} value={m.id}>{m.brandName} ({m.strength})</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">Supplier</label>
            <select
              value={supplierId}
              onChange={(e) => setSupplierId(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded bg-slate-50 dark:bg-slate-950"
            >
              {data.suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">Batch Number</label>
            <input
              required
              placeholder="e.g. RCV-2611X"
              value={batchNumber}
              onChange={(e) => setBatchNumber(e.target.value)}
              className="w-full px-3 py-2 text-xs font-mono border border-slate-300 dark:border-slate-700 rounded bg-slate-50 dark:bg-slate-950"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">Expiry Date</label>
            <input
              required
              type="date"
              value={expiryDate}
              onChange={(e) => setExpiryDate(e.target.value)}
              className="w-full px-3 py-2 text-xs font-mono border border-slate-300 dark:border-slate-700 rounded bg-slate-50 dark:bg-slate-950"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">Received Quantity (Base Units)</label>
            <input
              required
              type="number"
              min={1}
              value={receivedBaseUnits}
              onChange={(e) => setReceivedBaseUnits(Number(e.target.value))}
              className="w-full px-3 py-2 text-xs font-mono border border-slate-300 dark:border-slate-700 rounded bg-slate-50 dark:bg-slate-950"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">Purchase Price / Unit ($)</label>
            <input
              required
              type="number"
              step="0.01"
              min="0.01"
              value={purchasePriceBase}
              onChange={(e) => setPurchasePriceBase(Number(e.target.value))}
              className="w-full px-3 py-2 text-xs font-mono border border-slate-300 dark:border-slate-700 rounded bg-slate-50 dark:bg-slate-950"
            />
          </div>
        </div>
        <button type="submit" className="px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded">
          Receive Into Local Inventory
        </button>
      </form>
    </div>
  );
}

export function BranchStockCountsPage({
  branchId,
  data,
  onRefresh,
}: {
  branchId: string;
  data: PreviewDatabaseState;
  onRefresh: () => void;
}) {
  const localBatches = data.batches.filter((b) => b.branchId === branchId);
  const [batchId, setBatchId] = useState(localBatches[0]?.id || '');
  const [countedBaseUnits, setCountedBaseUnits] = useState(100);
  const [reason, setReason] = useState('Scheduled cycle count');
  const [msg, setMsg] = useState<string | null>(null);

  const openTasks = data.stockCountTasks.filter((t) => t.branchId === branchId);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const target = batchId || localBatches[0]?.id;
    if (!target) return;
    await apiClient.recordStockCount(branchId, { batchId: target, countedBaseUnits, reason });
    setMsg('Physical count recorded & outbox updated');
    onRefresh();
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold">Physical Stock Counts & Tasks</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          FR3 & FR5 · Reconciles physical counts and closes negative-stock investigation tasks
        </p>
      </div>

      {msg && (
        <div className="p-3 rounded bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 text-xs text-emerald-700">
          {msg}
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4 grid sm:grid-cols-4 gap-3 items-end"
      >
        <div className="sm:col-span-2">
          <label className="block text-[11px] text-slate-500 mb-1">Batch to Count</label>
          <select
            value={batchId || localBatches[0]?.id || ''}
            onChange={(e) => setBatchId(e.target.value)}
            className="w-full px-3 py-1.5 text-xs border border-slate-300 dark:border-slate-700 rounded bg-slate-50 dark:bg-slate-950"
          >
            {localBatches.slice(0, 40).map((b) => {
              const med = data.medicines.find((m) => m.id === b.medicineId);
              return (
                <option key={b.id} value={b.id}>
                  {b.batchNumber} · {med?.brandName} (System: {b.availableBaseUnits})
                </option>
              );
            })}
          </select>
        </div>
        <div>
          <label className="block text-[11px] text-slate-500 mb-1">Counted Units</label>
          <input
            type="number"
            min={0}
            value={countedBaseUnits}
            onChange={(e) => setCountedBaseUnits(Number(e.target.value))}
            className="w-full px-3 py-1.5 text-xs font-mono border border-slate-300 dark:border-slate-700 rounded bg-slate-50 dark:bg-slate-950"
          />
        </div>
        <button type="submit" className="px-4 py-1.5 text-xs font-semibold text-white bg-emerald-700 rounded">
          Submit Count
        </button>
      </form>

      <DataTable
        rows={openTasks}
        rowKey={(t) => t.id}
        emptyTitle="No discrepancy stock-count tasks assigned to this branch"
        columns={[
          { key: 'id', header: 'Task ID', render: (t) => <span className="font-mono text-xs">{t.id}</span> },
          { key: 'rs', header: 'Reason', render: (t) => <span className="text-xs">{t.reason}</span> },
          { key: 'st', header: 'Status', render: (t) => <StatusIndicator status={t.status} /> },
          { key: 'dt', header: 'Created', render: (t) => <span className="font-mono text-xs">{new Date(t.createdAt).toLocaleString()}</span> },
        ]}
      />
    </div>
  );
}

export function BranchExpiryPage({
  branchId,
  data,
}: {
  branchId: string;
  data: PreviewDatabaseState;
}) {
  const alerts = useMemo(() => {
    return data.batches
      .filter((b) => b.branchId === branchId)
      .map((b) => ({ batch: b, days: daysUntilExpiry(b.expiryDate, data.businessDate) }))
      .filter((r) => r.days <= 90)
      .sort((a, b) => a.days - b.days);
  }, [branchId, data]);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold">Branch Expiry Alerts</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Batches expired (blocked from sale) or expiring within 90 days
        </p>
      </div>
      <DataTable
        rows={alerts}
        rowKey={(r) => r.batch.id}
        columns={[
          { key: 'bn', header: 'Batch', render: (r) => <span className="font-mono text-xs">{r.batch.batchNumber}</span> },
          {
            key: 'med',
            header: 'Medicine',
            render: (r) => <span className="text-xs font-medium">{data.medicines.find((m) => m.id === r.batch.medicineId)?.brandName}</span>,
          },
          { key: 'exp', header: 'Expiry', render: (r) => <span className="font-mono text-xs">{r.batch.expiryDate}</span> },
          { key: 'days', header: 'Days Left', align: 'right', render: (r) => <span className="font-mono text-xs">{r.days <= 0 ? 'EXPIRED' : `${r.days}d`}</span> },
          { key: 'st', header: 'Status', render: (r) => <StatusIndicator status={r.batch.status} /> },
        ]}
      />
    </div>
  );
}

export function BranchRecallsPage({
  branchId,
  data,
}: {
  branchId: string;
  data: PreviewDatabaseState;
}) {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold">Branch Medicine Recall Alerts</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          FR7 · Recalled batches known to this branch are immediately blocked from POS checkout
        </p>
      </div>
      <DataTable
        rows={data.recalls}
        rowKey={(r) => r.id}
        columns={[
          { key: 'id', header: 'Recall ID', render: (r) => <span className="font-mono text-xs">{r.id}</span> },
          { key: 'bn', header: 'Batch', render: (r) => <span className="font-mono text-xs font-semibold">{r.batchNumber}</span> },
          { key: 'rs', header: 'Reason', render: (r) => <span className="text-xs">{r.reason}</span> },
          {
            key: 'ack',
            header: 'Branch Status',
            render: (r) => (
              <StatusIndicator
                status={r.acknowledgedBranchIds.includes(branchId) ? 'ACKNOWLEDGED' : 'PENDING'}
              />
            ),
          },
        ]}
      />
    </div>
  );
}
