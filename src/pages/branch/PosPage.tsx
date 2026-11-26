import React, { useRef, useState } from 'react';
import { Barcode, CheckCircle2, FileWarning, Plus, ShoppingCart, Trash2, WifiOff } from 'lucide-react';
import { ReceiptModal } from '../../components/ReceiptModal';
import { usePosViewModel } from '../../view-models/usePosViewModel';
import type { PreviewDatabaseState } from '../../utils/seedData';
import type { UnitType } from '../../types/pharma';

export function PosPage({
  branchId,
  data,
  onRefresh,
}: {
  branchId: string;
  data: PreviewDatabaseState;
  onRefresh: () => void;
}) {
  const branch = data.branches.find((b) => b.id === branchId) ?? data.branches[0];
  const searchRef = useRef<HTMLInputElement>(null);
  const [scanFeedback, setScanFeedback] = useState<string | null>(null);

  const vm = usePosViewModel({
    branchId,
    medicines: data.medicines,
    batches: data.batches,
    businessDate: data.businessDate,
    onSaleSuccess: onRefresh,
  });

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && vm.searchQuery.trim().length >= 6) {
      e.preventDefault();
      const matched = vm.handleBarcodeScan(vm.searchQuery);
      setScanFeedback(matched ? 'Barcode scanned into cart' : 'No medicine matched scanned barcode');
    }
  };

  const receiptRx = vm.lastReceipt?.prescriptionId
    ? data.prescriptions.find((p) => p.id === vm.lastReceipt?.prescriptionId)
    : undefined;

  return (
    <div className="space-y-4">
      {branch.connectionState !== 'ONLINE' && (
        <div className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-md bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-300">
          <div className="flex items-center gap-2 font-medium">
            <WifiOff className="w-4 h-4 shrink-0" />
            <span>
              Offline Mode Active ({branch.name}) — Sales commit atomically to local store & queue in Sync Outbox.
            </span>
          </div>
          <span className="font-mono text-[11px]">72h Continuity Ready</span>
        </div>
      )}

      <div className="grid lg:grid-cols-12 gap-4 items-start">
        {/* Left: Barcode Search & Medicine Selection */}
        <section className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h1 className="text-base font-bold">Point of Sale Counter — {branch.name}</h1>
              <p className="text-xs text-slate-500">
                Scan USB barcode or search · FEFO auto-allocation · Expired & known recalled batches excluded
              </p>
            </div>
            {scanFeedback && (
              <span className="text-xs font-mono text-emerald-700 dark:text-emerald-400">
                {scanFeedback}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Barcode className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                ref={searchRef}
                type="search"
                value={vm.searchQuery}
                onChange={(e) => {
                  vm.setSearchQuery(e.target.value);
                  setScanFeedback(null);
                }}
                onKeyDown={handleSearchKeyDown}
                placeholder="Scan barcode (e.g. 8901234560001) or search generic / brand..."
                aria-label="Barcode or medicine search"
                className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>
            <button
              type="button"
              onClick={() => {
                if (vm.searchQuery.trim()) {
                  const ok = vm.handleBarcodeScan(vm.searchQuery);
                  setScanFeedback(ok ? 'Added via barcode lookup' : 'Barcode not found');
                }
              }}
              className="px-3 py-2 text-xs font-semibold border border-slate-300 dark:border-slate-700 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              Scan Lookup
            </button>
          </div>

          {/* Category Filter Strip */}
          <div className="flex flex-wrap items-center gap-1.5 pb-1">
            {vm.categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => vm.setSelectedCategory(cat)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md whitespace-nowrap transition-colors ${
                  vm.selectedCategory === cat
                    ? 'bg-emerald-700 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* Product Grid */}
          <div className="grid sm:grid-cols-2 gap-2.5 max-h-[540px] overflow-y-auto pr-1">
            {vm.filteredMedicines.slice(0, 30).map((med) => {
              const avail = vm.getEligibleStock(med.id);
              const priceBase = vm.getUnitPriceBase(med.id);
              return (
                <div
                  key={med.id}
                  className="p-3 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 flex flex-col justify-between gap-2"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {med.brandName} · {med.strength}
                      </div>
                      {med.prescriptionOnly && (
                        <span className="text-[11px] font-mono font-semibold text-amber-700 dark:text-amber-400 shrink-0">
                          Rx
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-500 truncate">
                      {med.genericName} · {med.barcode}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <div className="text-xs font-mono tabular-nums">
                      <span className={avail <= 0 ? 'text-red-600 font-semibold' : 'text-slate-700 dark:text-slate-300'}>
                        {avail} {med.baseUnitName.toLowerCase()}s
                      </span>
                      <span className="text-slate-400"> · ${priceBase.toFixed(2)}/ea</span>
                    </div>
                    <button
                      type="button"
                      disabled={avail <= 0}
                      onClick={() => vm.addMedicineToCart(med, 'STRIP')}
                      aria-label={`Add ${med.brandName} to cart`}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-40 rounded"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add Strip
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Right: Active Cart, FEFO Preview, Rx Enforcement & Checkout */}
        <section className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4 space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-2 text-sm font-bold">
              <ShoppingCart className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
              <span>Checkout Basket ({vm.cartPreview.length})</span>
            </div>
            <span className="text-xs font-mono text-slate-500">FEFO Active</span>
          </div>

          {vm.errorMsg && (
            <div
              role="alert"
              className="p-3 rounded-md bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300 flex items-start gap-2"
            >
              <FileWarning className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{vm.errorMsg}</span>
            </div>
          )}

          {vm.cartPreview.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500">
              Scan a barcode or select a medicine from the catalogue to begin dispensing.
            </div>
          ) : (
            <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
              {vm.cartPreview.map((line) => (
                <div
                  key={`${line.medicine.id}-${line.unitSold}`}
                  className="p-2.5 rounded-md border border-slate-200 dark:border-slate-800 space-y-1.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                        {line.medicine.brandName} ({line.medicine.strength})
                      </div>
                      <div className="text-[11px] font-mono text-slate-500">
                        {line.baseUnits} base units · FEFO:{' '}
                        {line.allocations.length > 0
                          ? line.allocations.map((a) => `${a.batchNumber}(${a.allocatedBaseUnits})`).join(', ')
                          : 'Unavailable'}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => vm.removeFromCart(line.medicine.id, line.unitSold)}
                      aria-label={`Remove ${line.medicine.brandName}`}
                      className="text-slate-400 hover:text-red-600 p-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {line.lineError && (
                    <div className="text-[11px] text-red-600 font-medium">{line.lineError}</div>
                  )}

                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <select
                        value={line.unitSold}
                        aria-label={`Unit for ${line.medicine.brandName}`}
                        onChange={(e) =>
                          vm.updateCartItem(
                            line.medicine.id,
                            line.unitSold,
                            e.target.value as UnitType,
                            line.quantityInUnit
                          )
                        }
                        className="px-2 py-1 text-xs border border-slate-300 dark:border-slate-700 rounded bg-slate-50 dark:bg-slate-950"
                      >
                        <option value="TABLET">Tablet (x1)</option>
                        <option value="STRIP">Strip (x{line.medicine.tabletsPerStrip})</option>
                        <option value="BOX">
                          Box (x{line.medicine.stripsPerBox * line.medicine.tabletsPerStrip})
                        </option>
                      </select>
                      <input
                        type="number"
                        min={1}
                        value={line.quantityInUnit}
                        aria-label={`Quantity for ${line.medicine.brandName}`}
                        onChange={(e) =>
                          vm.updateCartItem(
                            line.medicine.id,
                            line.unitSold,
                            line.unitSold,
                            Number(e.target.value)
                          )
                        }
                        className="w-16 px-2 py-1 text-xs font-mono border border-slate-300 dark:border-slate-700 rounded bg-slate-50 dark:bg-slate-950"
                      />
                    </div>
                    <div className="font-mono text-xs font-semibold tabular-nums">
                      ${line.lineTotal.toFixed(2)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* FR8 Mandatory Prescription Enforcement Form */}
          {vm.requiresPrescription && (
            <div className="p-3 rounded-md bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 space-y-2">
              <div className="text-xs font-semibold text-amber-900 dark:text-amber-300">
                Prescription Record Required (FR8 / QA4)
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label htmlFor="rx-reg" className="block text-[11px] text-slate-600 dark:text-slate-400">
                    Prescriber Reg #
                  </label>
                  <input
                    id="rx-reg"
                    type="text"
                    placeholder="e.g. BMDC-48219"
                    value={vm.prescriberRegNumber}
                    onChange={(e) => vm.setPrescriberRegNumber(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded"
                  />
                </div>
                <div>
                  <label htmlFor="rx-date" className="block text-[11px] text-slate-600 dark:text-slate-400">
                    Prescription Date
                  </label>
                  <input
                    id="rx-date"
                    type="date"
                    value={vm.prescriptionDate}
                    onChange={(e) => vm.setPrescriptionDate(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="rx-patient" className="block text-[11px] text-slate-600 dark:text-slate-400">
                  Patient Full Name
                </label>
                <input
                  id="rx-patient"
                  type="text"
                  placeholder="Enter patient name"
                  value={vm.patientName}
                  onChange={(e) => vm.setPatientName(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded"
                />
              </div>
            </div>
          )}

          {/* Totals & Payment */}
          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="pos-discount" className="text-slate-600 dark:text-slate-400">
                Discount ($)
              </label>
              <input
                id="pos-discount"
                type="number"
                min={0}
                step="0.50"
                value={vm.discountAmount}
                onChange={(e) => vm.setDiscountAmount(Number(e.target.value))}
                className="w-24 px-2 py-1 text-right font-mono border border-slate-300 dark:border-slate-700 rounded bg-slate-50 dark:bg-slate-950"
              />
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-600 dark:text-slate-400">Payment Method</span>
              <div className="flex gap-1">
                {(['CASH', 'CARD', 'MOBILE_PAY'] as const).map((pm) => (
                  <button
                    key={pm}
                    type="button"
                    onClick={() => vm.setPaymentMethod(pm)}
                    className={`px-2 py-1 rounded text-[11px] font-medium ${
                      vm.paymentMethod === pm
                        ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {pm}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex justify-between text-base font-bold pt-2 border-t border-slate-200 dark:border-slate-800">
              <span>Payable Total</span>
              <span className="font-mono tabular-nums">${vm.total.toFixed(2)}</span>
            </div>

            <button
              type="button"
              disabled={vm.isSubmitting || vm.cartPreview.length === 0}
              onClick={vm.submitCheckout}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-40 rounded-md transition-colors"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{vm.isSubmitting ? 'Recording Sale...' : 'Complete Checkout'}</span>
            </button>
          </div>
        </section>
      </div>

      <ReceiptModal
        sale={vm.lastReceipt}
        branchName={branch.name}
        prescription={receiptRx}
        onClose={() => vm.setLastReceipt(null)}
      />
    </div>
  );
}
