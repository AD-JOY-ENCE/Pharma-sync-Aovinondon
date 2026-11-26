import React, { useMemo, useState } from 'react';
import { RefreshCw, Wifi, WifiOff } from 'lucide-react';
import { DataTable } from '../../components/DataTable';
import { MetricCard } from '../../components/MetricCard';
import { ReceiptModal } from '../../components/ReceiptModal';
import { StatusIndicator } from '../../components/StatusIndicator';
import { apiClient } from '../../services/apiClient';
import { roundCurrency } from '../../utils/pharmaEngine';
import type { PreviewDatabaseState } from '../../utils/seedData';
import type { Sale } from '../../types/pharma';

export function BranchSyncCenterPage({
  branchId,
  data,
  onRefresh,
}: {
  branchId: string;
  data: PreviewDatabaseState;
  onRefresh: () => void;
}) {
  const branch = data.branches.find((b) => b.id === branchId) ?? data.branches[0];
  const [feedback, setFeedback] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const branchOutbox = useMemo(
    () => data.outbox.filter((o) => o.branchId === branchId),
    [data.outbox, branchId]
  );
  const pendingCount = branchOutbox.filter((o) => o.status !== 'ACKNOWLEDGED').length;
  const ackedCount = branchOutbox.filter((o) => o.status === 'ACKNOWLEDGED').length;
  const failedCount = branchOutbox.filter((o) => o.status === 'FAILED_RETRYABLE').length;

  const exec = async (fn: () => Promise<unknown>, msg: string) => {
    setBusy(true);
    setFeedback(null);
    try {
      await fn();
      setFeedback(msg);
      onRefresh();
    } catch (e) {
      setFeedback(e instanceof Error ? e.message : 'Operation error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">Branch Synchronization Center — {branch.name}</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Section 11 · Persistent outbox, durable checkpoint acks, and simulated partition controls
          </p>
        </div>
        <StatusIndicator status={branch.connectionState} />
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <MetricCard label="Connection State" value={branch.connectionState} detail={`Cat v${branch.catalogueVersion} / HO v${data.catalogueVersion}`} />
        <MetricCard label="Pending Outbox Ops" value={pendingCount} detail={`Ack Checkpoint Clock #${branch.lastAckClock}`} tone={pendingCount > 0 ? 'amber' : 'emerald'} />
        <MetricCard label="Acknowledged (Session)" value={ackedCount} detail="Idempotent checkpointed" />
        <MetricCard label="Retryable / Failed" value={failedCount} detail={`Last sync: ${new Date(branch.lastSyncAt).toLocaleTimeString()}`} tone={failedCount > 0 ? 'crimson' : 'neutral'} />
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold">Simulated Synchronization & Fault Controls (Preview Mode)</span>
          {feedback && <span className="text-xs font-mono text-emerald-700 dark:text-emerald-400">{feedback}</span>}
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => exec(() => apiClient.setBranchConnection(branchId, 'OFFLINE'), `Disconnected ${branch.code}`)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-red-300 dark:border-red-900 text-red-700 dark:text-red-400 rounded hover:bg-red-50 dark:hover:bg-red-950"
          >
            <WifiOff className="w-3.5 h-3.5" />
            Disconnect Branch
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => exec(() => apiClient.simulateOfflineSale(branchId, 'STANDARD_OFFLINE'), 'Generated offline sale in Outbox')}
            className="px-3 py-1.5 text-xs font-medium border border-slate-300 dark:border-slate-700 rounded hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            Generate Offline Sale
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => exec(() => apiClient.simulateOfflineSale(branchId, 'NEGATIVE_STOCK'), 'Generated concurrent negative-stock sale')}
            className="px-3 py-1.5 text-xs font-medium border border-amber-300 dark:border-amber-800 text-amber-700 dark:text-amber-400 rounded"
          >
            Simulate Negative Stock Sale
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => exec(() => apiClient.syncBranch(branchId, true), 'Simulated Lost ACK: Head Office committed, branch marked retryable')}
            className="px-3 py-1.5 text-xs font-medium border border-slate-300 dark:border-slate-700 rounded"
          >
            Interrupt Sync (Lost ACK)
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => exec(() => apiClient.syncBranch(branchId, false), `Reconnected & synchronized ${branch.code}`)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded"
          >
            <Wifi className="w-3.5 h-3.5" />
            <RefreshCw className="w-3.5 h-3.5" />
            Reconnect & Resume Sync
          </button>
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 space-y-2">
          <h2 className="text-sm font-semibold">Branch Outbox Queue</h2>
          <DataTable
            rows={branchOutbox}
            rowKey={(o) => o.operationId}
            columns={[
              { key: 'id', header: 'Operation ID', render: (o) => <span className="font-mono text-xs">{o.operationId}</span> },
              { key: 'tp', header: 'Type', render: (o) => <span className="font-mono text-xs">{o.operationType}</span> },
              { key: 'clk', header: 'Clock', align: 'right', render: (o) => <span className="font-mono text-xs">{o.logicalClock}</span> },
              { key: 'rt', header: 'Retries', align: 'right', render: (o) => <span className="font-mono text-xs">{o.retryCount}</span> },
              { key: 'st', header: 'Status', render: (o) => <StatusIndicator status={o.status} /> },
            ]}
          />
        </div>

        <div className="lg:col-span-5 space-y-2">
          <h2 className="text-sm font-semibold">Received Central Updates (Observer Feed)</h2>
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg divide-y divide-slate-100 dark:divide-slate-800">
            {data.centralUpdates.slice(0, 8).map((u) => (
              <div key={u.eventId} className="p-3 text-xs space-y-0.5">
                <div className="flex justify-between font-mono text-[11px] text-slate-500">
                  <span>{u.type}</span>
                  <span>Cat v{u.catalogueVersion}</span>
                </div>
                <div className="font-medium text-slate-900 dark:text-slate-100">{u.summary}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function BranchSalesHistoryPage({
  branchId,
  data,
}: {
  branchId: string;
  data: PreviewDatabaseState;
}) {
  const [selectedSale, setSelectedSale] = useState<Sale | null>(null);
  const branch = data.branches.find((b) => b.id === branchId) ?? data.branches[0];
  const sales = useMemo(
    () => data.sales.filter((s) => s.branchId === branchId),
    [data.sales, branchId]
  );

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold">Branch Sales History ({branch.code})</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Receipts, FEFO batch allocations, and outbox sync status
        </p>
      </div>
      <DataTable<Sale>
        rows={sales}
        rowKey={(s) => s.id}
        searchPlaceholder="Search sale ID or cashier..."
        searchPredicate={(s, q) =>
          s.id.toLowerCase().includes(q) || s.cashierName.toLowerCase().includes(q)
        }
        columns={[
          { key: 'id', header: 'Sale ID', render: (s) => <span className="font-mono text-xs font-medium">{s.id}</span> },
          { key: 'dt', header: 'Sold At', render: (s) => <span className="font-mono text-xs">{new Date(s.soldAt).toLocaleString()}</span> },
          { key: 'cs', header: 'Cashier', render: (s) => <span className="text-xs">{s.cashierName}</span> },
          { key: 'pm', header: 'Payment', render: (s) => <span className="font-mono text-xs">{s.paymentMethod}</span> },
          { key: 'tot', header: 'Total', align: 'right', render: (s) => <span className="font-mono text-xs font-semibold">${s.totalAmount.toFixed(2)}</span> },
          { key: 'sy', header: 'Sync', render: (s) => <StatusIndicator status={s.synced ? 'ACKNOWLEDGED' : 'PENDING'} /> },
          {
            key: 'rc',
            header: 'Receipt',
            render: (s) => (
              <button
                type="button"
                onClick={() => setSelectedSale(s)}
                className="text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:underline"
              >
                View Receipt
              </button>
            ),
          },
        ]}
      />
      <ReceiptModal
        sale={selectedSale}
        branchName={branch.name}
        prescription={
          selectedSale?.prescriptionId
            ? data.prescriptions.find((p) => p.id === selectedSale.prescriptionId)
            : undefined
        }
        onClose={() => setSelectedSale(null)}
      />
    </div>
  );
}

export function BranchReturnsPage({
  branchId,
  data,
  onRefresh,
}: {
  branchId: string;
  data: PreviewDatabaseState;
  onRefresh: () => void;
}) {
  const [reason, setReason] = useState('Customer unopened return');
  const [msg, setMsg] = useState<string | null>(null);
  const eligibleSales = useMemo(
    () => data.sales.filter((s) => s.branchId === branchId && !s.returnedAmount),
    [data.sales, branchId]
  );

  const handleReturn = async (saleId: string) => {
    await apiClient.returnSale(branchId, saleId, reason);
    setMsg(`Processed return for ${saleId}, restored batch stock, and queued SALE_RETURNED op`);
    onRefresh();
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold">Sales Returns & Batch Restoration</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          FR3 · Restores allocated batch quantities atomically and emits SALE_RETURNED outbox command
        </p>
      </div>
      {msg && <div className="p-3 rounded bg-emerald-50 dark:bg-emerald-950/40 text-xs text-emerald-700">{msg}</div>}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3 flex items-center gap-3">
        <label htmlFor="ret-reason" className="text-xs font-medium whitespace-nowrap">Return Reason:</label>
        <input
          id="ret-reason"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          className="flex-1 px-3 py-1.5 text-xs border border-slate-300 dark:border-slate-700 rounded bg-slate-50 dark:bg-slate-950"
        />
      </div>
      <DataTable
        rows={eligibleSales}
        rowKey={(s) => s.id}
        columns={[
          { key: 'id', header: 'Sale ID', render: (s) => <span className="font-mono text-xs">{s.id}</span> },
          { key: 'dt', header: 'Date', render: (s) => <span className="font-mono text-xs">{new Date(s.soldAt).toLocaleString()}</span> },
          { key: 'it', header: 'Items', render: (s) => <span className="text-xs">{s.items.map((i) => i.medicineName).join(', ')}</span> },
          { key: 'tot', header: 'Amount', align: 'right', render: (s) => <span className="font-mono text-xs">${s.totalAmount.toFixed(2)}</span> },
          {
            key: 'act',
            header: 'Action',
            render: (s) => (
              <button
                type="button"
                onClick={() => handleReturn(s.id)}
                className="px-2.5 py-1 text-xs border border-amber-300 dark:border-amber-800 text-amber-700 dark:text-amber-400 rounded"
              >
                Process Return
              </button>
            ),
          },
        ]}
      />
    </div>
  );
}

export function BranchTransfersPage({
  branchId,
  data,
  onRefresh,
}: {
  branchId: string;
  data: PreviewDatabaseState;
  onRefresh: () => void;
}) {
  const [receiveQty, setReceiveQty] = useState<Record<string, number>>({});
  const relevant = useMemo(
    () => data.transfers.filter((t) => t.fromBranchId === branchId || t.toBranchId === branchId),
    [data.transfers, branchId]
  );

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold">Branch Stock Transfers ({branchId})</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          FR6 · Dispatch outgoing or receive incoming transfers with discrepancy preservation
        </p>
      </div>
      <DataTable
        rows={relevant}
        rowKey={(t) => t.id}
        columns={[
          { key: 'id', header: 'ID', render: (t) => <span className="font-mono text-xs">{t.id}</span> },
          { key: 'dir', header: 'Direction', render: (t) => <span className="font-mono text-xs">{t.fromBranchId} → {t.toBranchId}</span> },
          { key: 'bn', header: 'Batch', render: (t) => <span className="font-mono text-xs">{t.batchNumber}</span> },
          { key: 'qty', header: 'Dispatched / Received', align: 'right', render: (t) => <span className="font-mono text-xs">{t.dispatchedBaseUnits} / {t.receivedBaseUnits ?? '—'}</span> },
          { key: 'st', header: 'Status', render: (t) => <StatusIndicator status={t.status} /> },
          {
            key: 'act',
            header: 'Action',
            render: (t) => (
              <div className="flex items-center gap-1.5">
                {t.fromBranchId === branchId && t.status === 'DRAFT' && (
                  <button
                    type="button"
                    onClick={async () => { await apiClient.dispatchTransfer(t.id); onRefresh(); }}
                    className="px-2.5 py-1 text-xs bg-slate-900 text-white rounded"
                  >
                    Dispatch
                  </button>
                )}
                {t.toBranchId === branchId && (t.status === 'IN_TRANSIT' || t.status === 'DISPATCHED') && (
                  <>
                    <input
                      type="number"
                      min={0}
                      value={receiveQty[t.id] ?? t.dispatchedBaseUnits}
                      onChange={(e) => setReceiveQty({ ...receiveQty, [t.id]: Number(e.target.value) })}
                      className="w-16 px-2 py-1 text-xs font-mono border rounded bg-white dark:bg-slate-950"
                    />
                    <button
                      type="button"
                      onClick={async () => { await apiClient.receiveTransfer(t.id, receiveQty[t.id] ?? t.dispatchedBaseUnits); onRefresh(); }}
                      className="px-2.5 py-1 text-xs bg-emerald-700 text-white rounded"
                    >
                      Receive
                    </button>
                  </>
                )}
              </div>
            ),
          },
        ]}
      />
    </div>
  );
}

export function BranchPrescriptionsPage({
  branchId,
  data,
}: {
  branchId: string;
  data: PreviewDatabaseState;
}) {
  const rows = useMemo(
    () => data.prescriptions.filter((p) => p.branchId === branchId),
    [data.prescriptions, branchId]
  );

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold">Prescription Register (Authorized Access Only)</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          FR8 · Searchable Rx dispensing ledger (fictional demo patient records; excluded from server logs)
        </p>
      </div>
      <DataTable
        rows={rows}
        rowKey={(p) => p.id}
        searchPlaceholder="Search patient name, prescriber reg #, or sale ID..."
        searchPredicate={(p, q) =>
          p.patientName.toLowerCase().includes(q) ||
          p.prescriberRegNumber.toLowerCase().includes(q) ||
          p.saleId.toLowerCase().includes(q)
        }
        columns={[
          { key: 'id', header: 'Rx Record', render: (p) => <span className="font-mono text-xs">{p.id}</span> },
          { key: 'reg', header: 'Prescriber Reg #', render: (p) => <span className="font-mono text-xs font-semibold">{p.prescriberRegNumber}</span> },
          { key: 'pt', header: 'Patient Name', render: (p) => <span className="text-xs font-medium">{p.patientName}</span> },
          { key: 'dt', header: 'Rx Date', render: (p) => <span className="font-mono text-xs">{p.prescriptionDate}</span> },
          { key: 'sl', header: 'Linked Sale', render: (p) => <span className="font-mono text-xs">{p.saleId}</span> },
        ]}
      />
    </div>
  );
}

export function BranchReportsPage({
  branchId,
  data,
}: {
  branchId: string;
  data: PreviewDatabaseState;
}) {
  const localSales = data.sales.filter((s) => s.branchId === branchId);
  const gross = roundCurrency(localSales.reduce((s, x) => s + x.subtotalAmount, 0));
  const discounts = roundCurrency(localSales.reduce((s, x) => s + x.discountAmount, 0));
  const returns = roundCurrency(localSales.reduce((s, x) => s + (x.returnedAmount ?? 0), 0));
  const net = roundCurrency(gross - discounts - returns);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold">Branch Financial & Dispensing Summary ({branchId})</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">Local branch ledger calculated from embedded database records</p>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <MetricCard label="Total Receipts" value={localSales.length} />
        <MetricCard label="Gross Sales" value={`$${gross.toFixed(2)}`} />
        <MetricCard label="Discounts & Returns" value={`$${roundCurrency(discounts + returns).toFixed(2)}`} tone="amber" />
        <MetricCard label="Net Branch Revenue" value={`$${net.toFixed(2)}`} tone="emerald" />
      </div>
    </div>
  );
}

export function BranchSettingsPage({
  branchId,
  data,
}: {
  branchId: string;
  data: PreviewDatabaseState;
}) {
  const branch = data.branches.find((b) => b.id === branchId) ?? data.branches[0];
  return (
    <div className="space-y-4 max-w-2xl">
      <div>
        <h1 className="text-xl font-bold">Branch Node Settings — {branch.name}</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Hardware adapters & embedded H2 persistence profile
        </p>
      </div>
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-3 text-xs">
        <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
          <span className="text-slate-500">Branch Identifier</span>
          <span className="font-mono font-semibold">{branch.id} ({branch.code})</span>
        </div>
        <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
          <span className="text-slate-500">Region Price Zone</span>
          <span className="font-mono">{branch.regionCode}</span>
        </div>
        <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
          <span className="text-slate-500">Barcode Scanner Adapter</span>
          <span className="font-mono">KeyboardBarcodeScannerAdapter (USB HID)</span>
        </div>
        <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
          <span className="text-slate-500">Receipt Printer Adapter</span>
          <span className="font-mono">ThermalReceiptPrinterMockAdapter (ESC/POS)</span>
        </div>
        <div className="flex justify-between py-1.5">
          <span className="text-slate-500">Local H2 Persistence Path</span>
          <span className="font-mono">./data/branch-{branch.id.slice(-3)}/pharmasync-branch</span>
        </div>
      </div>
    </div>
  );
}
