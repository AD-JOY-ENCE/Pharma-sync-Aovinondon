import test from 'node:test';
import assert from 'node:assert/strict';
import {
  allocateFefoBatches,
  calculateReorderRecommendation,
  resolveOutdatedPriceConflict,
  toBaseUnits,
  transitionBatchStatus,
  transitionTransferStatus,
  validatePrescription,
  verifyStockReconciliation,
} from './pharmaEngine.ts';
import type { Batch, StockTransfer } from '../types/pharma.ts';

const TODAY = '2026-11-26';

test('Composite packaging converts Box -> Strip -> Tablet accurately', () => {
  const med = { stripsPerBox: 10, tabletsPerStrip: 10 };
  assert.equal(toBaseUnits(med, 'TABLET', 7), 7);
  assert.equal(toBaseUnits(med, 'STRIP', 3), 30);
  assert.equal(toBaseUnits(med, 'BOX', 2), 200);
});

test('FEFO allocates earliest valid expiry and excludes expired, recalled, and quarantined batches (QA4)', () => {
  const batches: Batch[] = [
    {
      id: 'B-EXP',
      batchNumber: 'EXP-001',
      medicineId: 'MED-1',
      branchId: 'BR-001',
      supplierId: 'SUP-1',
      manufacturingDate: '2025-01-01',
      expiryDate: '2026-11-25',
      receivedBaseUnits: 100,
      availableBaseUnits: 100,
      purchasePriceBase: 1,
      sellingPriceBase: 2,
      status: 'ACTIVE',
    },
    {
      id: 'B-REC',
      batchNumber: 'REC-001',
      medicineId: 'MED-1',
      branchId: 'BR-001',
      supplierId: 'SUP-1',
      manufacturingDate: '2026-01-01',
      expiryDate: '2027-01-15',
      receivedBaseUnits: 100,
      availableBaseUnits: 100,
      purchasePriceBase: 1,
      sellingPriceBase: 2,
      status: 'RECALLED',
    },
    {
      id: 'B-QUA',
      batchNumber: 'QUA-001',
      medicineId: 'MED-1',
      branchId: 'BR-001',
      supplierId: 'SUP-1',
      manufacturingDate: '2026-01-01',
      expiryDate: '2027-02-01',
      receivedBaseUnits: 100,
      availableBaseUnits: 100,
      purchasePriceBase: 1,
      sellingPriceBase: 2,
      status: 'QUARANTINED',
    },
    {
      id: 'B-SOON',
      batchNumber: 'ACT-001',
      medicineId: 'MED-1',
      branchId: 'BR-001',
      supplierId: 'SUP-1',
      manufacturingDate: '2026-02-01',
      expiryDate: '2027-03-01',
      receivedBaseUnits: 50,
      availableBaseUnits: 15,
      purchasePriceBase: 1,
      sellingPriceBase: 2,
      status: 'ACTIVE',
    },
    {
      id: 'B-LATE',
      batchNumber: 'ACT-002',
      medicineId: 'MED-1',
      branchId: 'BR-001',
      supplierId: 'SUP-1',
      manufacturingDate: '2026-03-01',
      expiryDate: '2027-09-01',
      receivedBaseUnits: 50,
      availableBaseUnits: 50,
      purchasePriceBase: 1,
      sellingPriceBase: 2,
      status: 'ACTIVE',
    },
  ];

  const allocations = allocateFefoBatches(batches, 25, TODAY);
  assert.deepEqual(allocations, [
    { batchId: 'B-SOON', batchNumber: 'ACT-001', allocatedBaseUnits: 15 },
    { batchId: 'B-LATE', batchNumber: 'ACT-002', allocatedBaseUnits: 10 },
  ]);
});

test('Rx-only validation blocks checkout when prescriber registration or patient missing (QA4)', () => {
  assert.throws(
    () =>
      validatePrescription(
        true,
        { prescriberRegNumber: 'BM', patientName: 'Amina Rahman', prescriptionDate: TODAY },
        TODAY
      ),
    /prescriber registration/i
  );

  assert.doesNotThrow(() =>
    validatePrescription(
      true,
      { prescriberRegNumber: 'BMDC-48219', patientName: 'Amina Rahman', prescriptionDate: '2026-11-20' },
      TODAY
    )
  );
});

test('State pattern blocks illegal batch and transfer transitions', () => {
  assert.equal(transitionBatchStatus('ACTIVE', 'RECALLED'), 'RECALLED');
  assert.throws(() => transitionBatchStatus('EXPIRED', 'ACTIVE'), /Illegal batch state/);
  assert.equal(transitionTransferStatus('DRAFT', 'DISPATCHED'), 'DISPATCHED');
  assert.throws(() => transitionTransferStatus('RECEIVED', 'IN_TRANSIT'), /Invalid stock transfer/);
});

test('FR9 reorder formula excludes DRAFT and RECEIVED transfers to prevent double-counting', () => {
  const transfers: StockTransfer[] = [
    {
      id: 'TR-1',
      fromBranchId: 'BR-002',
      toBranchId: 'BR-001',
      medicineId: 'MED-1',
      batchId: 'B-1',
      batchNumber: 'BN-1',
      dispatchedBaseUnits: 50,
      receivedBaseUnits: null,
      status: 'IN_TRANSIT',
      dispatchedAt: TODAY,
      receivedAt: null,
      hasDiscrepancy: false,
    },
    {
      id: 'TR-2',
      fromBranchId: 'BR-003',
      toBranchId: 'BR-001',
      medicineId: 'MED-1',
      batchId: 'B-2',
      batchNumber: 'BN-2',
      dispatchedBaseUnits: 100,
      receivedBaseUnits: 100,
      status: 'RECEIVED',
      dispatchedAt: TODAY,
      receivedAt: TODAY,
      hasDiscrepancy: false,
    },
  ];

  const rec = calculateReorderRecommendation({
    branchId: 'BR-001',
    medicineId: 'MED-1',
    totalUnitsSoldLast30Days: 300, // 10/day
    supplierLeadTimeDays: 7, // 70
    safetyStockUnits: 30, // ROP = 100
    availableOnHandUnits: 20, // + 50 IN_TRANSIT = 70 (not 170!)
    transfers,
  });

  assert.equal(rec.avgDailySales, 10);
  assert.equal(rec.reorderPointUnits, 100);
  assert.equal(rec.incomingInTransitUnits, 50);
  assert.equal(rec.inventoryPositionUnits, 70);
  assert.equal(rec.suggestedOrderUnits, 30);
  assert.equal(rec.urgent, true);
});

test('QA2 stock reconciliation equation verifies exact convergence', () => {
  const result = verifyStockReconciliation({
    openingUnits: 500,
    receiptsUnits: 200,
    salesUnits: 140,
    returnsUnits: 10,
    incomingReceivedTransfersUnits: 50,
    outgoingDispatchedTransfersUnits: 20,
    adjustmentsNetUnits: -5,
    actualClosingOnHandUnits: 595,
  });
  assert.equal(result.expectedClosingUnits, 595);
  assert.equal(result.converged, true);
});

test('FR5 outdated price conflict preserves branch paid total and computes central variance', () => {
  const conflict = resolveOutdatedPriceConflict({
    branchUnitPrice: 1.5,
    centralUnitPrice: 1.8,
    baseUnitsSold: 20,
  });
  assert.equal(conflict.preservedPaidTotal, 30);
  assert.equal(conflict.centralExpectedTotal, 36);
  assert.equal(conflict.varianceAmount, 6);
  assert.equal(conflict.hasPriceConflict, true);
});
