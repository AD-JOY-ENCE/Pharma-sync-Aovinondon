import type { PreviewDatabaseState } from '../utils/seedData';
import type { RoleType, UnitType, UserAccount } from '../types/pharma';

let inMemoryBearerToken: string | null = null;

export function setAuthToken(token: string | null) {
  inMemoryBearerToken = token;
}

export function getAuthToken(): string | null {
  return inMemoryBearerToken;
}

export class ApiError extends Error {
  status: number;
  title: string;
  constructor(status: number, title: string, detail: string) {
    super(detail);
    this.status = status;
    this.title = title;
  }
}

async function request<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (inMemoryBearerToken) {
    headers.set('Authorization', `Bearer ${inMemoryBearerToken}`);
  }

  const res = await fetch(url, { ...options, headers });
  if (res.status === 204) {
    return undefined as T;
  }

  const text = await res.text();
  let parsed: Record<string, unknown> = {};
  try {
    parsed = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  } catch {
    parsed = { detail: text };
  }

  if (!res.ok) {
    throw new ApiError(
      res.status,
      String(parsed.title || 'Request Error'),
      String(parsed.detail || res.statusText || 'Operation failed')
    );
  }
  return parsed as T;
}

export const apiClient = {
  getPreviewAccounts: () =>
    request<{ previewMode: boolean; accounts: UserAccount[] }>('/api/v1/preview-accounts'),

  login: (username: string, password: string) =>
    request<{ token: string; user: UserAccount; previewMode: boolean }>('/api/v1/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    }),

  previewRoleLogin: (userId: string) =>
    request<{ token: string; user: UserAccount; previewMode: boolean }>('/api/v1/auth/preview-role', {
      method: 'POST',
      body: JSON.stringify({ userId }),
    }),

  logout: () => request<void>('/api/v1/auth/logout', { method: 'POST' }),

  getState: () => request<PreviewDatabaseState>('/api/v1/state'),

  createMedicine: (payload: Record<string, unknown>) =>
    request('/api/v1/medicines', { method: 'POST', body: JSON.stringify(payload) }),

  updateRegionalPrice: (payload: { medicineId: string; regionCode: string; unitPriceBase: number }) =>
    request('/api/v1/pricing', { method: 'POST', body: JSON.stringify(payload) }),

  checkoutSale: (
    branchId: string,
    payload: {
      idempotencyKey: string;
      items: Array<{ medicineId: string; unitSold: UnitType; quantityInUnit: number }>;
      discountAmount: number;
      paymentMethod: 'CASH' | 'CARD' | 'MOBILE_PAY';
      prescription?: {
        prescriberRegNumber: string;
        patientName: string;
        prescriptionDate: string;
      };
    }
  ) =>
    request<{ sale: PreviewDatabaseState['sales'][number]; deduplicated: boolean }>(
      `/api/v1/branches/${branchId}/sales`,
      { method: 'POST', body: JSON.stringify(payload) }
    ),

  returnSale: (branchId: string, saleId: string, reason: string) =>
    request(`/api/v1/branches/${branchId}/returns`, {
      method: 'POST',
      body: JSON.stringify({ saleId, reason }),
    }),

  receiveStock: (branchId: string, payload: Record<string, unknown>) =>
    request(`/api/v1/branches/${branchId}/receiving`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  recordStockCount: (
    branchId: string,
    payload: { batchId: string; countedBaseUnits: number; reason: string }
  ) =>
    request(`/api/v1/branches/${branchId}/stock-counts`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateBatchStatus: (batchId: string, status: string) =>
    request(`/api/v1/batches/${batchId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),

  createTransfer: (payload: Record<string, unknown>) =>
    request('/api/v1/transfers', { method: 'POST', body: JSON.stringify(payload) }),

  dispatchTransfer: (id: string) =>
    request(`/api/v1/transfers/${id}/dispatch`, { method: 'POST' }),

  receiveTransfer: (id: string, receivedBaseUnits: number) =>
    request(`/api/v1/transfers/${id}/receive`, {
      method: 'POST',
      body: JSON.stringify({ receivedBaseUnits }),
    }),

  createRecall: (payload: { medicineId: string; batchNumber: string; reason: string }) =>
    request('/api/v1/recalls', { method: 'POST', body: JSON.stringify(payload) }),

  setBranchConnection: (branchId: string, connectionState: 'ONLINE' | 'OFFLINE' | 'SYNC_ERROR') =>
    request(`/api/v1/branches/${branchId}/connection`, {
      method: 'POST',
      body: JSON.stringify({ connectionState }),
    }),

  syncBranch: (branchId: string, simulateLostAck = false) =>
    request<{ status: string; processedCentrally: number; acknowledgedLocally: number }>(
      `/api/v1/branches/${branchId}/sync`,
      { method: 'POST', body: JSON.stringify({ simulateLostAck }) }
    ),

  simulateOfflineSale: (
    branchId: string,
    scenario: 'STANDARD_OFFLINE' | 'OUTDATED_PRICE' | 'NEGATIVE_STOCK'
  ) =>
    request(`/api/v1/branches/${branchId}/simulate-offline-sale`, {
      method: 'POST',
      body: JSON.stringify({ scenario }),
    }),

  resolveConflict: (conflictId: string) =>
    request(`/api/v1/conflicts/${conflictId}/resolve`, { method: 'POST' }),

  createBranch: (payload: Record<string, unknown>) =>
    request('/api/v1/branches', { method: 'POST', body: JSON.stringify(payload) }),

  createUser: (payload: {
    username: string;
    fullName: string;
    role: RoleType;
    branchId: string | null;
    password?: string;
  }) => request('/api/v1/users', { method: 'POST', body: JSON.stringify(payload) }),

  resetDemo: () => request('/api/v1/reset-demo', { method: 'POST' }),
};
