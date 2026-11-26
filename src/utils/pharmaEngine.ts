import type {
  Batch,
  BatchStatus,
  Medicine,
  SaleBatchAllocation,
  StockTransfer,
  TransferStatus,
  UnitType,
} from '../types/pharma.ts';

/**
 * Decimal-safe monetary rounding to 2 decimal places using integer-cent math.
 */
export function roundCurrency(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/**
 * Composite Pattern (FR1): Converts Box / Strip / Tablet quantities to base units (tablets).
 */
export function toBaseUnits(
  medicine: Pick<Medicine, 'stripsPerBox' | 'tabletsPerStrip'>,
  unit: UnitType,
  quantity: number
): number {
  if (!Number.isInteger(quantity) || quantity <= 0) {
    throw new Error('Quantity must be a positive integer');
  }
  switch (unit) {
    case 'TABLET':
      return quantity;
    case 'STRIP':
      return quantity * medicine.tabletsPerStrip;
    case 'BOX':
      return quantity * medicine.stripsPerBox * medicine.tabletsPerStrip;
  }
}

/**
 * State Pattern (FR2): Enforces valid BatchStatus lifecycle transitions.
 */
const BATCH_TRANSITIONS: Record<BatchStatus, BatchStatus[]> = {
  ACTIVE: ['QUARANTINED', 'RECALLED', 'EXPIRED'],
  QUARANTINED: ['ACTIVE', 'RECALLED', 'EXPIRED'],
  RECALLED: ['EXPIRED'],
  EXPIRED: [],
};

export function transitionBatchStatus(current: BatchStatus, next: BatchStatus): BatchStatus {
  if (current === next) return current;
  if (!BATCH_TRANSITIONS[current].includes(next)) {
    throw new Error(`Illegal batch state transition from ${current} to ${next}`);
  }
  return next;
}

/**
 * State Pattern (FR6): Enforces valid StockTransfer lifecycle transitions.
 */
const TRANSFER_TRANSITIONS: Record<TransferStatus, TransferStatus[]> = {
  DRAFT: ['DISPATCHED'],
  DISPATCHED: ['IN_TRANSIT', 'RECEIVED'],
  IN_TRANSIT: ['RECEIVED'],
  RECEIVED: [],
};

export function transitionTransferStatus(current: TransferStatus, next: TransferStatus): TransferStatus {
  if (!TRANSFER_TRANSITIONS[current].includes(next)) {
    throw new Error(`Invalid stock transfer transition from ${current} to ${next}`);
  }
  return next;
}

/**
 * FR2 & QA4: Evaluates whether a batch is strictly eligible for sale on businessDate.
 */
export function isBatchEligibleForSale(batch: Batch, businessDateIso: string): boolean {
  if (batch.status !== 'ACTIVE') return false;
  if (batch.availableBaseUnits <= 0) return false;
  // Strictly exclude batches expiring on or before businessDate
  return batch.expiryDate.slice(0, 10) > businessDateIso.slice(0, 10);
}

/**
 * Strategy Pattern (FR2): First-Expiry-First-Out (FEFO) batch allocation.
 * Splits across multiple eligible batches when needed, with deterministic tie-breaking by batch.id.
 */
export function allocateFefoBatches(
  batches: Batch[],
  requiredBaseUnits: number,
  businessDateIso: string
): SaleBatchAllocation[] {
  if (!Number.isInteger(requiredBaseUnits) || requiredBaseUnits <= 0) {
    throw new Error('requiredBaseUnits must be a positive integer');
  }

  const eligible = batches
    .filter((b) => isBatchEligibleForSale(b, businessDateIso))
    .sort((a, b) => {
      const cmp = a.expiryDate.localeCompare(b.expiryDate);
      return cmp !== 0 ? cmp : a.id.localeCompare(b.id);
    });

  const totalAvailable = eligible.reduce((sum, b) => sum + b.availableBaseUnits, 0);
  if (totalAvailable < requiredBaseUnits) {
    throw new Error(
      `Insufficient eligible non-expired/non-recalled stock: requested ${requiredBaseUnits} base units, available ${totalAvailable}`
    );
  }

  const allocations: SaleBatchAllocation[] = [];
  let remaining = requiredBaseUnits;
  for (const batch of eligible) {
    if (remaining === 0) break;
    const take = Math.min(remaining, batch.availableBaseUnits);
    allocations.push({
      batchId: batch.id,
      batchNumber: batch.batchNumber,
      allocatedBaseUnits: take,
    });
    remaining -= take;
  }

  return allocations;
}

/**
 * FR8 & QA4: Validates mandatory prescription metadata for Rx-only dispensing.
 */
export function validatePrescription(
  requiresPrescription: boolean,
  input: {
    prescriberRegNumber?: string;
    patientName?: string;
    prescriptionDate?: string;
  } | null | undefined,
  businessDateIso: string
): void {
  if (!requiresPrescription) return;
  if (!input) {
    throw new Error('Prescription details are required for Rx-only medicines');
  }
  if (!input.prescriberRegNumber || input.prescriberRegNumber.trim().length < 4) {
    throw new Error('Valid prescriber registration number (min 4 chars) is required');
  }
  if (!input.patientName || input.patientName.trim().length < 2) {
    throw new Error('Patient name is required for Rx-only medicines');
  }
  if (!input.prescriptionDate) {
    throw new Error('Prescription date is required');
  }
  const rxDate = input.prescriptionDate.slice(0, 10);
  const today = businessDateIso.slice(0, 10);
  if (rxDate > today) {
    throw new Error('Prescription date cannot be in the future');
  }
  const rxTime = new Date(rxDate).getTime();
  const todayTime = new Date(today).getTime();
  const diffDays = (todayTime - rxTime) / (1000 * 60 * 60 * 24);
  if (Number.isNaN(diffDays) || diffDays > 180) {
    throw new Error('Prescription has expired (older than 180 days)');
  }
}

/**
 * FR9: Transparent Reorder Recommendation math without double-counting incoming transfers.
 * Only transfers in DISPATCHED or IN_TRANSIT status count as incoming; RECEIVED transfers are
 * already reflected in branch Batch.availableBaseUnits.
 */
export function calculateReorderRecommendation(params: {
  branchId: string;
  medicineId: string;
  totalUnitsSoldLast30Days: number;
  supplierLeadTimeDays: number;
  safetyStockUnits: number;
  availableOnHandUnits: number;
  transfers: StockTransfer[];
}): {
  avgDailySales: number;
  reorderPointUnits: number;
  incomingInTransitUnits: number;
  inventoryPositionUnits: number;
  suggestedOrderUnits: number;
  urgent: boolean;
  reason: string;
} {
  const avgDailySales = roundCurrency(params.totalUnitsSoldLast30Days / 30);
  const reorderPointUnits =
    Math.ceil(avgDailySales * params.supplierLeadTimeDays) + params.safetyStockUnits;

  const incomingInTransitUnits = params.transfers
    .filter(
      (t) =>
        t.toBranchId === params.branchId &&
        t.medicineId === params.medicineId &&
        (t.status === 'DISPATCHED' || t.status === 'IN_TRANSIT')
    )
    .reduce((sum, t) => sum + t.dispatchedBaseUnits, 0);

  const inventoryPositionUnits = params.availableOnHandUnits + incomingInTransitUnits;
  const suggestedOrderUnits = Math.max(0, reorderPointUnits - inventoryPositionUnits);
  const urgent =
    params.availableOnHandUnits <= params.safetyStockUnits || suggestedOrderUnits > 0;

  let reason = 'Stock healthy above reorder point';
  if (params.availableOnHandUnits <= params.safetyStockUnits) {
    reason = `On-hand (${params.availableOnHandUnits}) at or below safety stock (${params.safetyStockUnits})`;
  } else if (suggestedOrderUnits > 0) {
    reason = `Inventory position (${inventoryPositionUnits}) below reorder point (${reorderPointUnits})`;
  }

  return {
    avgDailySales,
    reorderPointUnits,
    incomingInTransitUnits,
    inventoryPositionUnits,
    suggestedOrderUnits,
    urgent,
    reason,
  };
}

/**
 * QA2: Verifies exact stock convergence equation:
 * Opening Stock + Receipts - Sales + Returns + Net Transfers +/- Adjustments
 */
export function verifyStockReconciliation(ledger: {
  openingUnits: number;
  receiptsUnits: number;
  salesUnits: number;
  returnsUnits: number;
  incomingReceivedTransfersUnits: number;
  outgoingDispatchedTransfersUnits: number;
  adjustmentsNetUnits: number;
  actualClosingOnHandUnits: number;
}): { expectedClosingUnits: number; delta: number; converged: boolean } {
  const netTransfers =
    ledger.incomingReceivedTransfersUnits - ledger.outgoingDispatchedTransfersUnits;
  const expectedClosingUnits =
    ledger.openingUnits +
    ledger.receiptsUnits -
    ledger.salesUnits +
    ledger.returnsUnits +
    netTransfers +
    ledger.adjustmentsNetUnits;
  const delta = ledger.actualClosingOnHandUnits - expectedClosingUnits;
  return {
    expectedClosingUnits,
    delta,
    converged: delta === 0,
  };
}

/**
 * FR5: Deterministic Conflict Resolution Helpers
 */
export function resolveOutdatedPriceConflict(params: {
  branchUnitPrice: number;
  centralUnitPrice: number;
  baseUnitsSold: number;
}): {
  preservedPaidTotal: number;
  centralExpectedTotal: number;
  varianceAmount: number;
  hasPriceConflict: boolean;
} {
  const preservedPaidTotal = roundCurrency(params.branchUnitPrice * params.baseUnitsSold);
  const centralExpectedTotal = roundCurrency(params.centralUnitPrice * params.baseUnitsSold);
  const varianceAmount = roundCurrency(centralExpectedTotal - preservedPaidTotal);
  return {
    preservedPaidTotal,
    centralExpectedTotal,
    varianceAmount,
    hasPriceConflict: Math.abs(varianceAmount) > 0.009,
  };
}

export function daysUntilExpiry(expiryDateIso: string, businessDateIso: string): number {
  const exp = new Date(expiryDateIso.slice(0, 10)).getTime();
  const cur = new Date(businessDateIso.slice(0, 10)).getTime();
  return Math.ceil((exp - cur) / (1000 * 60 * 60 * 24));
}
