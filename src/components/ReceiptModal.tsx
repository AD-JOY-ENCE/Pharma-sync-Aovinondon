import React from 'react';
import { Printer, X } from 'lucide-react';
import type { PrescriptionRecord, Sale } from '../types/pharma';

interface ReceiptModalProps {
  sale: Sale | null;
  branchName: string;
  prescription?: PrescriptionRecord;
  onClose: () => void;
}

export function ReceiptModal({ sale, branchName, prescription, onClose }: ReceiptModalProps) {
  if (!sale) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="receipt-modal-title"
    >
      <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-slate-800">
          <h2 id="receipt-modal-title" className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            POS Receipt — {sale.id}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close receipt"
            className="p-1.5 rounded text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div id="printable-receipt" className="p-5 font-mono text-xs text-slate-800 dark:text-slate-200 space-y-3">
          <div className="text-center border-b border-dashed border-slate-300 dark:border-slate-700 pb-3">
            <div className="text-sm font-bold tracking-tight">PHARMASYNC PHARMACY</div>
            <div className="text-slate-500 dark:text-slate-400">{branchName}</div>
            <div className="text-slate-500 dark:text-slate-400 mt-1">
              {sale.id} · {new Date(sale.soldAt).toLocaleString()}
            </div>
            <div className="text-slate-500 dark:text-slate-400">Cashier: {sale.cashierName}</div>
          </div>

          {prescription && (
            <div className="border-b border-dashed border-slate-300 dark:border-slate-700 pb-2 text-[11px]">
              <div>Rx Reg: {prescription.prescriberRegNumber}</div>
              <div>Patient: {prescription.patientName}</div>
              <div>Rx Date: {prescription.prescriptionDate}</div>
            </div>
          )}

          <div className="space-y-2 border-b border-dashed border-slate-300 dark:border-slate-700 pb-3">
            {sale.items.map((item, idx) => (
              <div key={idx}>
                <div className="flex justify-between gap-2">
                  <span className="font-medium">{item.medicineName}</span>
                  <span className="tabular-nums">${item.lineTotal.toFixed(2)}</span>
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {item.quantityInUnit} {item.unitSold} ({item.baseUnitsDeducted} base units) · FEFO:{' '}
                  {item.allocations.map((a) => `${a.batchNumber}(${a.allocatedBaseUnits})`).join(', ')}
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-1">
            <div className="flex justify-between">
              <span>Subtotal</span>
              <span className="tabular-nums">${sale.subtotalAmount.toFixed(2)}</span>
            </div>
            <div className="flex justify-between">
              <span>Discount</span>
              <span className="tabular-nums">-${sale.discountAmount.toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-sm font-bold pt-1 border-t border-slate-200 dark:border-slate-800">
              <span>TOTAL ({sale.paymentMethod})</span>
              <span className="tabular-nums">${sale.totalAmount.toFixed(2)}</span>
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 pt-1">
              Sync status: {sale.synced ? 'Synchronized with Head Office' : 'Saved locally in Outbox (Offline)'}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 px-4 py-3 bg-slate-50 dark:bg-slate-950 border-t border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-md"
          >
            <Printer className="w-3.5 h-3.5" />
            Print Receipt
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
