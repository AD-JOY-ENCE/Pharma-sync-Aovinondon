import React, { useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import { DataTable } from '../../components/DataTable';
import { StatusIndicator } from '../../components/StatusIndicator';
import { apiClient } from '../../services/apiClient';
import { daysUntilExpiry, roundCurrency } from '../../utils/pharmaEngine';
import type { PreviewDatabaseState } from '../../utils/seedData';
import type { Batch, Medicine } from '../../types/pharma';

export function HoCataloguePage({
  data,
  onRefresh,
}: {
  data: PreviewDatabaseState;
  onRefresh: () => void;
}) {
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({
    genericName: '',
    brandName: '',
    strength: '500mg',
    dosageForm: 'Tablet',
    manufacturer: 'Square Pharma',
    category: 'Antibiotics',
    sku: '',
    barcode: '',
    prescriptionOnly: false,
    stripsPerBox: 10,
    tabletsPerStrip: 10,
    basePrice: 0.15,
  });
  const [error, setError] = useState<string | null>(null);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await apiClient.createMedicine(form);
      setShowAdd(false);
      setForm({ ...form, genericName: '', brandName: '', sku: '', barcode: '' });
      onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add medicine');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">Master Medicine Catalogue</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            FR1 · Packaging Composite (Box → Strip → Tablet) · Catalogue Version {data.catalogueVersion}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAdd((s) => !s)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-md"
        >
          <Plus className="w-4 h-4" />
          Add Medicine
        </button>
      </div>

      {showAdd && (
        <form
          onSubmit={handleCreate}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4 grid sm:grid-cols-4 gap-3"
        >
          {error && <div className="sm:col-span-4 text-xs text-red-600">{error}</div>}
          <input
            required
            placeholder="Generic Name"
            value={form.genericName}
            onChange={(e) => setForm({ ...form, genericName: e.target.value })}
            className="px-3 py-1.5 text-sm border border-slate-300 dark:border-slate-700 rounded bg-slate-50 dark:bg-slate-950"
          />
          <input
            required
            placeholder="Brand Name"
            value={form.brandName}
            onChange={(e) => setForm({ ...form, brandName: e.target.value })}
            className="px-3 py-1.5 text-sm border border-slate-300 dark:border-slate-700 rounded bg-slate-50 dark:bg-slate-950"
          />
          <input
            required
            placeholder="SKU (e.g. PS-ANT-099)"
            value={form.sku}
            onChange={(e) => setForm({ ...form, sku: e.target.value })}
            className="px-3 py-1.5 text-sm border border-slate-300 dark:border-slate-700 rounded bg-slate-50 dark:bg-slate-950"
          />
          <input
            required
            placeholder="Barcode (13 digits)"
            value={form.barcode}
            onChange={(e) => setForm({ ...form, barcode: e.target.value })}
            className="px-3 py-1.5 text-sm border border-slate-300 dark:border-slate-700 rounded bg-slate-50 dark:bg-slate-950"
          />
          <input
            placeholder="Strength"
            value={form.strength}
            onChange={(e) => setForm({ ...form, strength: e.target.value })}
            className="px-3 py-1.5 text-sm border border-slate-300 dark:border-slate-700 rounded bg-slate-50 dark:bg-slate-950"
          />
          <input
            type="number"
            min={1}
            placeholder="Strips/Box"
            value={form.stripsPerBox}
            onChange={(e) => setForm({ ...form, stripsPerBox: Number(e.target.value) })}
            className="px-3 py-1.5 text-sm border border-slate-300 dark:border-slate-700 rounded bg-slate-50 dark:bg-slate-950"
          />
          <input
            type="number"
            min={1}
            placeholder="Tabs/Strip"
            value={form.tabletsPerStrip}
            onChange={(e) => setForm({ ...form, tabletsPerStrip: Number(e.target.value) })}
            className="px-3 py-1.5 text-sm border border-slate-300 dark:border-slate-700 rounded bg-slate-50 dark:bg-slate-950"
          />
          <label className="flex items-center gap-2 text-xs">
            <input
              type="checkbox"
              checked={form.prescriptionOnly}
              onChange={(e) => setForm({ ...form, prescriptionOnly: e.target.checked })}
            />
            Prescription-Only (Rx)
          </label>
          <div className="sm:col-span-4 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              className="px-3 py-1.5 text-xs border border-slate-300 dark:border-slate-700 rounded"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 text-xs font-semibold text-white bg-emerald-700 rounded"
            >
              Save Medicine (v{data.catalogueVersion + 1})
            </button>
          </div>
        </form>
      )}

      <DataTable<Medicine>
        rows={data.medicines}
        rowKey={(m) => m.id}
        searchPlaceholder="Search brand, generic, SKU, or barcode..."
        searchPredicate={(m, q) =>
          m.brandName.toLowerCase().includes(q) ||
          m.genericName.toLowerCase().includes(q) ||
          m.sku.toLowerCase().includes(q) ||
          m.barcode.includes(q)
        }
        columns={[
          {
            key: 'name',
            header: 'Medicine',
            render: (m) => (
              <div>
                <div className="font-medium text-slate-900 dark:text-slate-100">
                  {m.brandName} · {m.strength}
                </div>
                <div className="text-xs text-slate-500">
                  {m.genericName} · {m.manufacturer}
                </div>
              </div>
            ),
          },
          { key: 'cat', header: 'Category', render: (m) => <span className="text-xs">{m.category}</span> },
          {
            key: 'codes',
            header: 'SKU / Barcode',
            render: (m) => (
              <div className="font-mono text-xs">
                <div>{m.sku}</div>
                <div className="text-slate-500">{m.barcode}</div>
              </div>
            ),
          },
          {
            key: 'pack',
            header: 'Pack Hierarchy (Composite)',
            render: (m) => (
              <span className="font-mono text-xs tabular-nums">
                1 Box = {m.stripsPerBox} Strips = {m.stripsPerBox * m.tabletsPerStrip} {m.baseUnitName}s
              </span>
            ),
          },
          {
            key: 'rx',
            header: 'Dispensing',
            render: (m) => (
              <span className={`text-xs font-medium ${m.prescriptionOnly ? 'text-amber-700 dark:text-amber-400' : 'text-slate-500'}`}>
                {m.prescriptionOnly ? 'Rx Required' : 'OTC'}
              </span>
            ),
          },
        ]}
      />
    </div>
  );
}

export function HoGlobalInventoryPage({ data }: { data: PreviewDatabaseState }) {
  const rows = useMemo(() => {
    return data.medicines.map((med) => {
      const byBranch = data.branches.map((br) => {
        const qty = data.batches
          .filter((b) => b.branchId === br.id && b.medicineId === med.id && b.status === 'ACTIVE')
          .reduce((s, b) => s + b.availableBaseUnits, 0);
        return { branchId: br.id, code: br.code, qty, offline: br.connectionState !== 'ONLINE' };
      });
      const total = byBranch.reduce((s, b) => s + b.qty, 0);
      return { med, byBranch, total };
    });
  }, [data]);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold">Global Consolidated Inventory</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          FR10 · Live stock by medicine across all 3 pharmacy branches (base units)
        </p>
      </div>
      <DataTable
        rows={rows}
        rowKey={(r) => r.med.id}
        searchPlaceholder="Filter medicine..."
        searchPredicate={(r, q) =>
          r.med.brandName.toLowerCase().includes(q) || r.med.genericName.toLowerCase().includes(q)
        }
        columns={[
          {
            key: 'med',
            header: 'Medicine',
            render: (r) => (
              <div>
                <div className="font-medium">{r.med.brandName} ({r.med.strength})</div>
                <div className="text-xs text-slate-500">{r.med.genericName}</div>
              </div>
            ),
          },
          ...data.branches.map((br, idx) => ({
            key: br.id,
            header: `${br.code} ${br.connectionState !== 'ONLINE' ? '(Stale)' : ''}`,
            align: 'right' as const,
            render: (r: (typeof rows)[number]) => (
              <span className="font-mono text-xs tabular-nums">
                {r.byBranch[idx].qty.toLocaleString()}
              </span>
            ),
          })),
          {
            key: 'total',
            header: 'Chain Total',
            align: 'right',
            render: (r) => (
              <span className="font-mono font-semibold tabular-nums">
                {r.total.toLocaleString()}
              </span>
            ),
          },
        ]}
      />
    </div>
  );
}

export function HoBatchesPage({
  data,
  onRefresh,
}: {
  data: PreviewDatabaseState;
  onRefresh: () => void;
}) {
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  const filtered = useMemo(
    () => (statusFilter === 'ALL' ? data.batches : data.batches.filter((b) => b.status === statusFilter)),
    [data.batches, statusFilter]
  );

  const handleTransition = async (batchId: string, status: string) => {
    await apiClient.updateBatchStatus(batchId, status);
    onRefresh();
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold">Global Batch Management</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          FR2 · State-enforced batch lifecycle (Active, Quarantined, Recalled, Expired)
        </p>
      </div>

      <DataTable<Batch>
        rows={filtered}
        rowKey={(b) => b.id}
        searchPlaceholder="Search batch number or medicine..."
        searchPredicate={(b, q) => {
          const med = data.medicines.find((m) => m.id === b.medicineId);
          return (
            b.batchNumber.toLowerCase().includes(q) ||
            (med?.brandName.toLowerCase().includes(q) ?? false)
          );
        }}
        toolbarExtra={
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-950 rounded-md">
            {['ALL', 'ACTIVE', 'QUARANTINED', 'RECALLED', 'EXPIRED'].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-2.5 py-1 text-xs font-medium rounded ${
                  statusFilter === st
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        }
        columns={[
          { key: 'bn', header: 'Batch #', render: (b) => <span className="font-mono text-xs font-medium">{b.batchNumber}</span> },
          {
            key: 'med',
            header: 'Medicine',
            render: (b) => {
              const med = data.medicines.find((m) => m.id === b.medicineId);
              return <span className="text-xs">{med ? `${med.brandName} ${med.strength}` : b.medicineId}</span>;
            },
          },
          { key: 'br', header: 'Branch', render: (b) => <span className="font-mono text-xs">{b.branchId}</span> },
          { key: 'exp', header: 'Expiry', render: (b) => <span className="font-mono text-xs tabular-nums">{b.expiryDate}</span> },
          { key: 'qty', header: 'Available', align: 'right', render: (b) => <span className="font-mono text-xs tabular-nums">{b.availableBaseUnits}</span> },
          { key: 'st', header: 'State', render: (b) => <StatusIndicator status={b.status} /> },
          {
            key: 'act',
            header: 'Lifecycle Action',
            render: (b) => (
              <div className="flex items-center gap-1.5">
                {b.status === 'ACTIVE' && (
                  <button
                    type="button"
                    onClick={() => handleTransition(b.id, 'QUARANTINED')}
                    className="px-2 py-1 text-[11px] border border-amber-300 dark:border-amber-800 text-amber-700 dark:text-amber-400 rounded hover:bg-amber-50 dark:hover:bg-amber-950"
                  >
                    Quarantine
                  </button>
                )}
                {b.status === 'QUARANTINED' && (
                  <button
                    type="button"
                    onClick={() => handleTransition(b.id, 'ACTIVE')}
                    className="px-2 py-1 text-[11px] border border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-400 rounded hover:bg-emerald-50 dark:hover:bg-emerald-950"
                  >
                    Release
                  </button>
                )}
              </div>
            ),
          },
        ]}
      />
    </div>
  );
}

export function HoExpiryPage({ data }: { data: PreviewDatabaseState }) {
  const expiringRows = useMemo(() => {
    return data.batches
      .map((b) => ({ batch: b, daysLeft: daysUntilExpiry(b.expiryDate, data.businessDate) }))
      .filter((r) => r.daysLeft <= 90)
      .sort((a, b) => a.daysLeft - b.daysLeft);
  }, [data.batches, data.businessDate]);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold">Expiry Risk Management (≤ 90 Days & Expired)</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          FR2 · Candidates for clearance discounting, supplier return, or disposal quarantine
        </p>
      </div>
      <DataTable
        rows={expiringRows}
        rowKey={(r) => r.batch.id}
        searchPlaceholder="Filter batch or branch..."
        searchPredicate={(r, q) =>
          r.batch.batchNumber.toLowerCase().includes(q) || r.batch.branchId.toLowerCase().includes(q)
        }
        columns={[
          { key: 'bn', header: 'Batch', render: (r) => <span className="font-mono text-xs">{r.batch.batchNumber}</span> },
          {
            key: 'med',
            header: 'Medicine',
            render: (r) => {
              const med = data.medicines.find((m) => m.id === r.batch.medicineId);
              return <span className="text-xs font-medium">{med?.brandName ?? r.batch.medicineId}</span>;
            },
          },
          { key: 'br', header: 'Branch', render: (r) => <span className="font-mono text-xs">{r.batch.branchId}</span> },
          { key: 'exp', header: 'Expiry Date', render: (r) => <span className="font-mono text-xs">{r.batch.expiryDate}</span> },
          {
            key: 'days',
            header: 'Window',
            align: 'right',
            render: (r) => (
              <span className={`font-mono text-xs font-semibold ${r.daysLeft <= 0 ? 'text-red-600' : 'text-amber-700 dark:text-amber-400'}`}>
                {r.daysLeft <= 0 ? `Expired (${Math.abs(r.daysLeft)}d ago)` : `${r.daysLeft}d left`}
              </span>
            ),
          },
          {
            key: 'val',
            header: 'At-Risk Value',
            align: 'right',
            render: (r) => (
              <span className="font-mono text-xs tabular-nums">
                ${roundCurrency(r.batch.availableBaseUnits * r.batch.sellingPriceBase).toFixed(2)}
              </span>
            ),
          },
          { key: 'st', header: 'Status', render: (r) => <StatusIndicator status={r.batch.status} /> },
        ]}
      />
    </div>
  );
}

export function HoPricingPage({
  data,
  onRefresh,
}: {
  data: PreviewDatabaseState;
  onRefresh: () => void;
}) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [newPrice, setNewPrice] = useState<string>('');

  const handleSave = async (medicineId: string, regionCode: string) => {
    const val = Number(newPrice);
    if (!Number.isFinite(val) || val <= 0) return;
    await apiClient.updateRegionalPrice({ medicineId, regionCode, unitPriceBase: val });
    setEditingId(null);
    onRefresh();
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold">Regional Price Lists</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          FR1 & FR4 · Central price changes bump catalogue version ({data.catalogueVersion}) and propagate to online branches immediately; offline branches reconcile via OutdatedPrice strategy
        </p>
      </div>
      <DataTable
        rows={data.regionalPrices}
        rowKey={(rp) => rp.id}
        searchPlaceholder="Search medicine or region (REG-DHK, REG-CTG, REG-SYL)..."
        searchPredicate={(rp, q) => {
          const med = data.medicines.find((m) => m.id === rp.medicineId);
          return (
            rp.regionCode.toLowerCase().includes(q) ||
            (med?.brandName.toLowerCase().includes(q) ?? false)
          );
        }}
        columns={[
          {
            key: 'med',
            header: 'Medicine',
            render: (rp) => {
              const med = data.medicines.find((m) => m.id === rp.medicineId);
              return <span className="text-xs font-medium">{med ? `${med.brandName} (${med.strength})` : rp.medicineId}</span>;
            },
          },
          { key: 'reg', header: 'Region', render: (rp) => <span className="font-mono text-xs">{rp.regionCode}</span> },
          { key: 'ver', header: 'Price Ver', render: (rp) => <span className="font-mono text-xs">v{rp.version}</span> },
          {
            key: 'price',
            header: 'Unit Price (Base)',
            align: 'right',
            render: (rp) =>
              editingId === rp.id ? (
                <div className="inline-flex items-center gap-1.5">
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    value={newPrice}
                    onChange={(e) => setNewPrice(e.target.value)}
                    className="w-20 px-2 py-1 text-xs font-mono border rounded bg-white dark:bg-slate-950"
                  />
                  <button
                    type="button"
                    onClick={() => handleSave(rp.medicineId, rp.regionCode)}
                    className="px-2 py-1 text-xs bg-emerald-700 text-white rounded"
                  >
                    Save
                  </button>
                </div>
              ) : (
                <span className="font-mono text-xs tabular-nums">${rp.unitPriceBase.toFixed(2)}</span>
              ),
          },
          {
            key: 'edit',
            header: 'Action',
            render: (rp) => (
              <button
                type="button"
                onClick={() => {
                  setEditingId(rp.id);
                  setNewPrice(String(rp.unitPriceBase));
                }}
                className="text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:underline"
              >
                Update Price
              </button>
            ),
          },
        ]}
      />
    </div>
  );
}
