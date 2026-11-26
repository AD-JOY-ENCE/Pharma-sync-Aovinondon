export type RoleType =
  | 'SUPER_ADMIN'
  | 'HEAD_OFFICE_MANAGER'
  | 'BRANCH_MANAGER'
  | 'PHARMACIST_CASHIER';

export type BatchStatus = 'ACTIVE' | 'QUARANTINED' | 'RECALLED' | 'EXPIRED';

export type TransferStatus = 'DRAFT' | 'DISPATCHED' | 'IN_TRANSIT' | 'RECEIVED';

export type UnitType = 'BOX' | 'STRIP' | 'TABLET';

export type SyncConnectionState = 'ONLINE' | 'OFFLINE' | 'SYNCING' | 'SYNC_ERROR';

export type SyncOperationStatus =
  | 'PENDING'
  | 'IN_FLIGHT'
  | 'ACKNOWLEDGED'
  | 'CONFLICT_FLAGGED'
  | 'FAILED_RETRYABLE';

export type OperationType =
  | 'SALE_COMPLETED'
  | 'SALE_RETURNED'
  | 'STOCK_RECEIVED'
  | 'STOCK_ADJUSTED'
  | 'STOCK_COUNT_RECORDED'
  | 'TRANSFER_DISPATCHED'
  | 'TRANSFER_RECEIVED'
  | 'RECALL_ACKNOWLEDGED';

export type ConflictType =
  | 'OUTDATED_PRICE'
  | 'NEGATIVE_STOCK'
  | 'OFFLINE_POST_RECALL_SALE'
  | 'TRANSFER_QUANTITY_DISCREPANCY';

export interface UserAccount {
  id: string;
  username: string;
  fullName: string;
  role: RoleType;
  branchId: string | null;
  active: boolean;
  passwordHash?: string;
}

export interface Branch {
  id: string;
  code: string;
  name: string;
  regionCode: string;
  city: string;
  address: string;
  connectionState: SyncConnectionState;
  lastSyncAt: string;
  lastAckClock: number;
  catalogueVersion: number;
}

export interface Supplier {
  id: string;
  name: string;
  leadTimeDays: number;
  contactEmail: string;
}

export interface Medicine {
  id: string;
  sku: string;
  barcode: string;
  genericName: string;
  brandName: string;
  strength: string;
  dosageForm: string;
  manufacturer: string;
  category: string;
  prescriptionOnly: boolean;
  active: boolean;
  stripsPerBox: number;
  tabletsPerStrip: number;
  baseUnitName: string;
  safetyStockUnits: number;
  preferredSupplierId: string;
  catalogueVersion: number;
}

export interface RegionalPrice {
  id: string;
  medicineId: string;
  regionCode: string;
  unitPriceBase: number;
  version: number;
  effectiveFrom: string;
}

export interface Batch {
  id: string;
  batchNumber: string;
  medicineId: string;
  branchId: string;
  supplierId: string;
  manufacturingDate: string;
  expiryDate: string;
  receivedBaseUnits: number;
  availableBaseUnits: number;
  purchasePriceBase: number;
  sellingPriceBase: number;
  status: BatchStatus;
  recalledAt?: string;
}

export interface PrescriptionRecord {
  id: string;
  saleId: string;
  branchId: string;
  prescriberRegNumber: string;
  patientName: string;
  prescriptionDate: string;
  recordedAt: string;
}

export interface SaleBatchAllocation {
  batchId: string;
  batchNumber: string;
  allocatedBaseUnits: number;
}

export interface SaleItem {
  medicineId: string;
  medicineName: string;
  unitSold: UnitType;
  quantityInUnit: number;
  baseUnitsDeducted: number;
  unitPriceBase: number;
  lineTotal: number;
  allocations: SaleBatchAllocation[];
}

export interface Sale {
  id: string;
  idempotencyKey: string;
  branchId: string;
  cashierId: string;
  cashierName: string;
  items: SaleItem[];
  subtotalAmount: number;
  discountAmount: number;
  totalAmount: number;
  paymentMethod: 'CASH' | 'CARD' | 'MOBILE_PAY';
  prescriptionId?: string;
  soldAt: string;
  synced: boolean;
  returnedAmount?: number;
}

export interface StockTransfer {
  id: string;
  fromBranchId: string;
  toBranchId: string;
  medicineId: string;
  batchId: string;
  batchNumber: string;
  dispatchedBaseUnits: number;
  receivedBaseUnits: number | null;
  status: TransferStatus;
  dispatchedAt: string | null;
  receivedAt: string | null;
  hasDiscrepancy: boolean;
}

export interface MedicineRecall {
  id: string;
  batchNumber: string;
  medicineId: string;
  reason: string;
  officialRecallAt: string;
  acknowledgedBranchIds: string[];
  postRecallSalesCount: number;
}

export interface SyncOperation {
  operationId: string;
  branchId: string;
  deviceId: string;
  operationType: OperationType;
  entityId: string;
  payload: Record<string, unknown>;
  logicalClock: number;
  createdAt: string;
  schemaVersion: number;
  status: SyncOperationStatus;
  retryCount: number;
  serverAckSequence?: number;
  lastError?: string;
}

export interface SyncConflict {
  id: string;
  branchId: string;
  operationId: string;
  conflictType: ConflictType;
  resolutionStrategy: string;
  detail: string;
  varianceAmount?: number;
  resolved: boolean;
  createdAt: string;
}

export interface StockCountTask {
  id: string;
  branchId: string;
  medicineId: string;
  batchId: string;
  reason: string;
  status: 'OPEN' | 'COMPLETED';
  createdAt: string;
}

export interface AuditLogEntry {
  id: string;
  actorId: string;
  actorName: string;
  branchId: string | null;
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
  createdAt: string;
}

export interface CentralUpdateMessage {
  eventId: string;
  catalogueVersion: number;
  type: 'PRICE_UPDATE' | 'BATCH_RECALL' | 'CATALOGUE_UPDATE';
  summary: string;
  publishedAt: string;
  payload: Record<string, unknown>;
}
