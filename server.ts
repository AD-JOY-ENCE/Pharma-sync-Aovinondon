import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { createServer as createViteServer } from 'vite';
import { createInitialSeedState } from './src/utils/seedData.ts';
import type { PreviewDatabaseState } from './src/utils/seedData.ts';
import {
  allocateFefoBatches,
  resolveOutdatedPriceConflict,
  roundCurrency,
  toBaseUnits,
  transitionBatchStatus,
  transitionTransferStatus,
  validatePrescription,
} from './src/utils/pharmaEngine.ts';
import type {
  Batch,
  BatchStatus,
  RoleType,
  Sale,
  SyncConflict,
  SyncOperation,
  UnitType,
  UserAccount,
} from './src/types/pharma.ts';

const PORT = 3000;
const DATA_DIR = path.resolve(process.cwd(), 'data');
const STATE_FILE = path.join(DATA_DIR, 'preview-runtime-state.json');

const SESSION_SECRET =
  process.env.SESSION_SIGNING_SECRET && process.env.SESSION_SIGNING_SECRET.length >= 16
    ? process.env.SESSION_SIGNING_SECRET
    : crypto.randomBytes(32).toString('hex');

interface SessionRecord {
  userId: string;
  username: string;
  fullName: string;
  role: RoleType;
  branchId: string | null;
  expiresAt: number;
}

const activeSessions = new Map<string, SessionRecord>();

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function signToken(payload: string): string {
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('hex');
  return `${payload}.${sig}`;
}

function loadState(): PreviewDatabaseState {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (fs.existsSync(STATE_FILE)) {
    try {
      const raw = fs.readFileSync(STATE_FILE, 'utf-8');
      return JSON.parse(raw) as PreviewDatabaseState;
    } catch {
      // Fall back to fresh deterministic seed if corrupted
    }
  }
  const initial = createInitialSeedState();
  const defaultHash = hashPassword('pharmasync2026');
  initial.users = initial.users.map((u) => ({ ...u, passwordHash: defaultHash }));
  saveState(initial);
  return initial;
}

function saveState(state: PreviewDatabaseState): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpFile = `${STATE_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(state, null, 2), 'utf-8');
  fs.renameSync(tmpFile, STATE_FILE);
}

let db: PreviewDatabaseState = loadState();

function issueSession(user: UserAccount): string {
  const rawId = crypto.randomBytes(24).toString('hex');
  const token = signToken(rawId);
  activeSessions.set(token, {
    userId: user.id,
    username: user.username,
    fullName: user.fullName,
    role: user.role,
    branchId: user.branchId,
    expiresAt: Date.now() + 8 * 60 * 60 * 1000,
  });
  return token;
}

function problem(
  res: express.Response,
  status: number,
  title: string,
  detail: string,
  type = 'https://pharmasync.local/errors/domain'
) {
  return res.status(status).type('application/problem+json').json({
    type,
    title,
    status,
    detail,
    timestamp: new Date().toISOString(),
  });
}

function getAuthSession(req: express.Request): SessionRecord | null {
  const header = req.header('authorization');
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  const sess = activeSessions.get(token);
  if (!sess) return null;
  if (Date.now() > sess.expiresAt) {
    activeSessions.delete(token);
    return null;
  }
  return sess;
}

function requireAuth(
  req: express.Request,
  res: express.Response,
  allowedRoles?: RoleType[]
): SessionRecord | null {
  const sess = getAuthSession(req);
  if (!sess) {
    problem(res, 401, 'Unauthorized', 'Authentication token is missing or expired');
    return null;
  }
  if (allowedRoles && !allowedRoles.includes(sess.role)) {
    problem(res, 403, 'Forbidden', `Role ${sess.role} is not authorized for this resource`);
    return null;
  }
  return sess;
}

function requireBranchAccess(
  sess: SessionRecord,
  branchId: string,
  res: express.Response
): boolean {
  if (sess.role === 'SUPER_ADMIN' || sess.role === 'HEAD_OFFICE_MANAGER') {
    return true;
  }
  if (sess.branchId !== branchId) {
    problem(
      res,
      403,
      'Branch Access Restricted',
      `User assigned to ${sess.branchId} cannot mutate branch ${branchId}`
    );
    return false;
  }
  return true;
}

function appendAudit(
  actor: SessionRecord,
  branchId: string | null,
  action: string,
  entityType: string,
  entityId: string,
  summary: string
) {
  db.auditLogs.unshift({
    id: `AUD-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
    actorId: actor.userId,
    actorName: actor.fullName,
    branchId,
    action,
    entityType,
    entityId,
    summary,
    createdAt: new Date().toISOString(),
  });
  if (db.auditLogs.length > 250) {
    db.auditLogs.length = 250;
  }
}

function applyCentralUpdatesToBranch(branchId: string) {
  const branch = db.branches.find((b) => b.id === branchId);
  if (!branch) return;

  // Apply central recalls to branch batches
  for (const recall of db.recalls) {
    const affectedBatches = db.batches.filter(
      (bt) =>
        bt.branchId === branchId &&
        bt.medicineId === recall.medicineId &&
        bt.batchNumber === recall.batchNumber
    );
    for (const bt of affectedBatches) {
      if (bt.status === 'ACTIVE' || bt.status === 'QUARANTINED') {
        bt.status = 'RECALLED';
        bt.recalledAt = recall.officialRecallAt;
      }
    }
    if (!recall.acknowledgedBranchIds.includes(branchId)) {
      recall.acknowledgedBranchIds.push(branchId);
    }
  }

  // Propagate regional price updates
  const regional = db.regionalPrices.filter((p) => p.regionCode === branch.regionCode);
  for (const rp of regional) {
    for (const bt of db.batches) {
      if (bt.branchId === branchId && bt.medicineId === rp.medicineId) {
        bt.sellingPriceBase = rp.unitPriceBase;
      }
    }
  }

  branch.catalogueVersion = db.catalogueVersion;
}

function processSyncBatchForBranch(branchId: string, simulateLostAck = false) {
  const branch = db.branches.find((b) => b.id === branchId);
  if (!branch) {
    throw new Error(`Unknown branch ${branchId}`);
  }
  if (branch.connectionState === 'OFFLINE') {
    throw new Error(`Branch ${branch.name} is currently offline`);
  }

  const pendingOps = db.outbox
    .filter((op) => op.branchId === branchId && op.status !== 'ACKNOWLEDGED')
    .sort((a, b) => a.logicalClock - b.logicalClock);

  const ackResults: Array<{ operationId: string; outcome: string; seq: number }> = [];

  for (const op of pendingOps) {
    const existing = db.centralOperations.find(
      (c) => c.branchId === op.branchId && c.operationId === op.operationId
    );
    if (existing) {
      // Idempotent deduplication (lost-ACK replay protection)
      ackResults.push({
        operationId: op.operationId,
        outcome: 'DUPLICATE_ALREADY_PROCESSED',
        seq: existing.serverAckSequence ?? 1000,
      });
      if (!simulateLostAck) {
        op.status = 'ACKNOWLEDGED';
        op.serverAckSequence = existing.serverAckSequence;
        op.lastError = undefined;
      }
      continue;
    }

    // Check deterministic conflicts (FR5)
    let hasConflict = false;
    if (op.operationType === 'SALE_COMPLETED') {
      const sale = db.sales.find((s) => s.id === op.entityId);
      if (sale) {
        for (const item of sale.items) {
          // Scenario 1: Outdated Price Check
          const centralPrice = db.regionalPrices.find(
            (rp) => rp.medicineId === item.medicineId && rp.regionCode === branch.regionCode
          );
          if (centralPrice) {
            const check = resolveOutdatedPriceConflict({
              branchUnitPrice: item.unitPriceBase,
              centralUnitPrice: centralPrice.unitPriceBase,
              baseUnitsSold: item.baseUnitsDeducted,
            });
            if (check.hasPriceConflict) {
              hasConflict = true;
              const conflict: SyncConflict = {
                id: `CNF-${crypto.randomUUID().slice(0, 6).toUpperCase()}`,
                branchId,
                operationId: op.operationId,
                conflictType: 'OUTDATED_PRICE',
                resolutionStrategy: 'OutdatedPricePreservePaidStrategy',
                detail: `Preserved offline sale ${sale.id} at $${item.unitPriceBase}/unit; central price is $${centralPrice.unitPriceBase}/unit.`,
                varianceAmount: check.varianceAmount,
                resolved: false,
                createdAt: new Date().toISOString(),
              };
              db.conflicts.unshift(conflict);
            }
          }

          // Scenario 3: Post-Recall Offline Sale Check
          for (const alloc of item.allocations) {
            const recall = db.recalls.find(
              (r) => r.medicineId === item.medicineId && r.batchNumber === alloc.batchNumber
            );
            if (recall && sale.soldAt > recall.officialRecallAt) {
              hasConflict = true;
              recall.postRecallSalesCount += 1;
              db.conflicts.unshift({
                id: `CNF-${crypto.randomUUID().slice(0, 6).toUpperCase()}`,
                branchId,
                operationId: op.operationId,
                conflictType: 'OFFLINE_POST_RECALL_SALE',
                resolutionStrategy: 'OfflineRecallPreserveAndFlagStrategy',
                detail: `Sale ${sale.id} dispensed ${alloc.allocatedBaseUnits} units of recalled batch ${alloc.batchNumber} while offline after official recall timestamp.`,
                resolved: false,
                createdAt: new Date().toISOString(),
              });
            }

            // Scenario 2: Negative Stock Check
            const batch = db.batches.find((b) => b.id === alloc.batchId);
            if (batch && batch.availableBaseUnits < 0) {
              hasConflict = true;
              db.conflicts.unshift({
                id: `CNF-${crypto.randomUUID().slice(0, 6).toUpperCase()}`,
                branchId,
                operationId: op.operationId,
                conflictType: 'NEGATIVE_STOCK',
                resolutionStrategy: 'NegativeStockCountTaskStrategy',
                detail: `Batch ${batch.batchNumber} reconciled to ${batch.availableBaseUnits} base units after concurrent operations.`,
                varianceAmount: batch.availableBaseUnits,
                resolved: false,
                createdAt: new Date().toISOString(),
              });
              db.stockCountTasks.unshift({
                id: `SCT-${crypto.randomUUID().slice(0, 6).toUpperCase()}`,
                branchId,
                medicineId: batch.medicineId,
                batchId: batch.id,
                reason: `Negative stock balance (${batch.availableBaseUnits}) detected during sync`,
                status: 'OPEN',
                createdAt: new Date().toISOString(),
              });
            }
          }
        }
        if (!simulateLostAck) {
          sale.synced = true;
        }
      }
    }

    const seq = 1100 + db.centralOperations.length + 1;
    const centralEntry: SyncOperation = {
      ...op,
      status: hasConflict ? 'CONFLICT_FLAGGED' : 'ACKNOWLEDGED',
      serverAckSequence: seq,
      lastError: undefined,
    };
    db.centralOperations.unshift(centralEntry);
    ackResults.push({
      operationId: op.operationId,
      outcome: hasConflict ? 'CONFLICT_LOGGED' : 'APPLIED',
      seq,
    });

    if (!simulateLostAck) {
      op.status = hasConflict ? 'CONFLICT_FLAGGED' : 'ACKNOWLEDGED';
      op.serverAckSequence = seq;
      op.lastError = undefined;
      branch.lastAckClock = Math.max(branch.lastAckClock, op.logicalClock);
    } else {
      op.status = 'FAILED_RETRYABLE';
      op.retryCount += 1;
      op.lastError = 'Simulated network drop after central commit (Lost ACK)';
    }
  }

  if (simulateLostAck && pendingOps.length > 0) {
    branch.connectionState = 'SYNC_ERROR';
    saveState(db);
    return {
      status: 'ACK_LOST_SIMULATED',
      branchId,
      processedCentrally: ackResults.length,
      acknowledgedLocally: 0,
      ackResults,
    };
  }

  applyCentralUpdatesToBranch(branchId);
  branch.lastSyncAt = new Date().toISOString();
  branch.connectionState = 'ONLINE';
  saveState(db);

  return {
    status: 'SYNCED',
    branchId,
    processedCentrally: ackResults.length,
    acknowledgedLocally: ackResults.length,
    ackResults,
  };
}

async function bootstrap() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/v1/health', (_req, res) => {
    res.json({
      status: 'UP',
      runtimeMode: 'PREVIEW_SIMULATION',
      note: 'AI Studio preview Express runtime simulating Head Office PostgreSQL & 3 H2 branch nodes',
      catalogueVersion: db.catalogueVersion,
    });
  });

  app.post('/api/v1/auth/login', (req, res) => {
    const { username, password } = req.body ?? {};
    if (!username || !password) {
      return problem(res, 400, 'Missing Credentials', 'Username and password are required');
    }
    const user = db.users.find((u) => u.username === String(username).trim() && u.active);
    if (!user || !user.passwordHash || !verifyPassword(String(password), user.passwordHash)) {
      return problem(res, 401, 'Invalid Credentials', 'Invalid username or password');
    }
    const token = issueSession(user);
    const { passwordHash: _omitted, ...safeUser } = user;
    res.json({ token, user: safeUser, previewMode: true });
  });

  app.post('/api/v1/auth/preview-role', (req, res) => {
    const { userId } = req.body ?? {};
    const user = db.users.find((u) => u.id === userId && u.active);
    if (!user) {
      return problem(res, 404, 'User Not Found', 'Selected demo account was not found');
    }
    const token = issueSession(user);
    const { passwordHash: _omitted, ...safeUser } = user;
    res.json({ token, user: safeUser, previewMode: true });
  });

  app.get('/api/v1/auth/me', (req, res) => {
    const sess = requireAuth(req, res);
    if (!sess) return;
    res.json({ user: sess, previewMode: true });
  });

  app.post('/api/v1/auth/logout', (req, res) => {
    const header = req.header('authorization');
    if (header?.startsWith('Bearer ')) {
      activeSessions.delete(header.slice(7).trim());
    }
    res.status(204).send();
  });

  app.get('/api/v1/preview-accounts', (_req, res) => {
    res.json({
      previewMode: true,
      accounts: db.users.map(({ passwordHash: _h, ...u }) => u),
    });
  });

  app.get('/api/v1/state', (req, res) => {
    const sess = requireAuth(req, res);
    if (!sess) return;

    const safeUsers = db.users.map(({ passwordHash: _h, ...u }) => u);
    const isHo = sess.role === 'SUPER_ADMIN' || sess.role === 'HEAD_OFFICE_MANAGER';

    res.json({
      ...db,
      users: safeUsers,
      prescriptions: isHo
        ? db.prescriptions
        : db.prescriptions.filter((p) => p.branchId === sess.branchId),
      sales: isHo ? db.sales : db.sales.filter((s) => s.branchId === sess.branchId),
      outbox: isHo ? db.outbox : db.outbox.filter((o) => o.branchId === sess.branchId),
    });
  });

  app.post('/api/v1/medicines', (req, res) => {
    const sess = requireAuth(req, res, ['SUPER_ADMIN', 'HEAD_OFFICE_MANAGER']);
    if (!sess) return;

    const body = req.body ?? {};
    if (!body.genericName || !body.brandName || !body.barcode || !body.sku) {
      return problem(res, 400, 'Validation Failed', 'Generic name, brand name, SKU, and barcode are required');
    }
    if (db.medicines.some((m) => m.barcode === body.barcode || m.sku === body.sku)) {
      return problem(res, 409, 'Duplicate Medicine', 'A medicine with this SKU or barcode already exists');
    }

    db.catalogueVersion += 1;
    const medId = `MED-${String(db.medicines.length + 1).padStart(3, '0')}`;
    const newMed = {
      id: medId,
      sku: String(body.sku).trim(),
      barcode: String(body.barcode).trim(),
      genericName: String(body.genericName).trim(),
      brandName: String(body.brandName).trim(),
      strength: String(body.strength || '500mg').trim(),
      dosageForm: String(body.dosageForm || 'Tablet').trim(),
      manufacturer: String(body.manufacturer || 'Square Pharma').trim(),
      category: String(body.category || 'General').trim(),
      prescriptionOnly: Boolean(body.prescriptionOnly),
      active: true,
      stripsPerBox: Number(body.stripsPerBox || 10),
      tabletsPerStrip: Number(body.tabletsPerStrip || 10),
      baseUnitName: String(body.baseUnitName || 'Tablet'),
      safetyStockUnits: Number(body.safetyStockUnits || 100),
      preferredSupplierId: String(body.preferredSupplierId || 'SUP-01'),
      catalogueVersion: db.catalogueVersion,
    };
    db.medicines.unshift(newMed);

    const basePrice = Number(body.basePrice || 0.15);
    for (const region of ['REG-DHK', 'REG-CTG', 'REG-SYL']) {
      db.regionalPrices.push({
        id: `RP-${medId}-${region}`,
        medicineId: medId,
        regionCode: region,
        unitPriceBase: basePrice,
        version: db.catalogueVersion,
        effectiveFrom: new Date().toISOString(),
      });
    }

    appendAudit(sess, null, 'MEDICINE_CREATED', 'Medicine', medId, `Added ${newMed.brandName} (${newMed.sku})`);
    saveState(db);
    res.status(201).json(newMed);
  });

  app.post('/api/v1/pricing', (req, res) => {
    const sess = requireAuth(req, res, ['SUPER_ADMIN', 'HEAD_OFFICE_MANAGER']);
    if (!sess) return;

    const { medicineId, regionCode, unitPriceBase } = req.body ?? {};
    const priceNum = Number(unitPriceBase);
    if (!medicineId || !regionCode || !Number.isFinite(priceNum) || priceNum <= 0) {
      return problem(res, 400, 'Invalid Price Update', 'Valid medicineId, regionCode, and positive unitPriceBase required');
    }

    const existing = db.regionalPrices.find(
      (rp) => rp.medicineId === medicineId && rp.regionCode === regionCode
    );
    db.catalogueVersion += 1;
    const newVersion = db.catalogueVersion;
    const rounded = roundCurrency(priceNum);

    if (existing) {
      existing.unitPriceBase = rounded;
      existing.version = newVersion;
      existing.effectiveFrom = new Date().toISOString();
    } else {
      db.regionalPrices.push({
        id: `RP-${medicineId}-${regionCode}`,
        medicineId,
        regionCode,
        unitPriceBase: rounded,
        version: newVersion,
        effectiveFrom: new Date().toISOString(),
      });
    }

    // Observer pattern: publish event; online branches receive immediately, offline branches keep cached old price until sync!
    const med = db.medicines.find((m) => m.id === medicineId);
    db.centralUpdates.unshift({
      eventId: `EVT-${String(newVersion).padStart(3, '0')}`,
      catalogueVersion: newVersion,
      type: 'PRICE_UPDATE',
      summary: `Updated ${med?.brandName ?? medicineId} in ${regionCode} to $${rounded.toFixed(2)}/unit`,
      publishedAt: new Date().toISOString(),
      payload: { medicineId, regionCode, unitPriceBase: rounded },
    });

    for (const branch of db.branches) {
      if (branch.regionCode === regionCode && branch.connectionState === 'ONLINE') {
        applyCentralUpdatesToBranch(branch.id);
      }
    }

    appendAudit(sess, null, 'PRICE_UPDATED', 'RegionalPrice', `${medicineId}:${regionCode}`, `Set price to $${rounded.toFixed(2)} (v${newVersion})`);
    saveState(db);
    res.json({ medicineId, regionCode, unitPriceBase: rounded, catalogueVersion: newVersion });
  });

  app.post('/api/v1/branches/:branchId/sales', (req, res) => {
    const sess = requireAuth(req, res);
    if (!sess) return;
    const { branchId } = req.params;
    if (!requireBranchAccess(sess, branchId, res)) return;

    const branch = db.branches.find((b) => b.id === branchId);
    if (!branch) return problem(res, 404, 'Branch Not Found', `Branch ${branchId} does not exist`);

    const { idempotencyKey, items, discountAmount, paymentMethod, prescription } = req.body ?? {};
    if (!idempotencyKey || !Array.isArray(items) || items.length === 0) {
      return problem(res, 400, 'Invalid Checkout', 'idempotencyKey and non-empty items array are required');
    }

    // Prevent duplicate checkout clicks
    const duplicateSale = db.sales.find(
      (s) => s.branchId === branchId && s.idempotencyKey === idempotencyKey
    );
    if (duplicateSale) {
      return res.status(200).json({ sale: duplicateSale, deduplicated: true });
    }

    const requiresRx = items.some((it: { medicineId: string }) => {
      const m = db.medicines.find((med) => med.id === it.medicineId);
      return Boolean(m?.prescriptionOnly);
    });

    try {
      validatePrescription(requiresRx, prescription, db.businessDate);
    } catch (err) {
      return problem(
        res,
        422,
        'Prescription Requirement Failed',
        err instanceof Error ? err.message : 'Invalid prescription data'
      );
    }

    let subtotal = 0;
    const saleItems: Sale['items'] = [];
    const batchDeductions: Array<{ batch: Batch; take: number }> = [];

    try {
      for (const reqItem of items as Array<{ medicineId: string; unitSold: UnitType; quantityInUnit: number }>) {
        const med = db.medicines.find((m) => m.id === reqItem.medicineId);
        if (!med) throw new Error(`Medicine ${reqItem.medicineId} not found`);

        const baseUnitsRequired = toBaseUnits(med, reqItem.unitSold, Number(reqItem.quantityInUnit));
        const branchBatches = db.batches.filter(
          (b) => b.branchId === branchId && b.medicineId === med.id
        );
        const allocations = allocateFefoBatches(branchBatches, baseUnitsRequired, db.businessDate);

        // Use branch's local batch selling price (which may be stale if branch is offline!)
        const firstBatch = branchBatches.find((b) => b.id === allocations[0].batchId)!;
        const unitPriceBase = firstBatch.sellingPriceBase;
        const lineTotal = roundCurrency(baseUnitsRequired * unitPriceBase);
        subtotal = roundCurrency(subtotal + lineTotal);

        for (const alloc of allocations) {
          const targetBatch = branchBatches.find((b) => b.id === alloc.batchId)!;
          batchDeductions.push({ batch: targetBatch, take: alloc.allocatedBaseUnits });
        }

        saleItems.push({
          medicineId: med.id,
          medicineName: `${med.brandName} (${med.strength})`,
          unitSold: reqItem.unitSold,
          quantityInUnit: Number(reqItem.quantityInUnit),
          baseUnitsDeducted: baseUnitsRequired,
          unitPriceBase,
          lineTotal,
          allocations,
        });
      }
    } catch (err) {
      return problem(
        res,
        409,
        'Inventory / FEFO Allocation Blocked',
        err instanceof Error ? err.message : 'Cannot fulfill stock allocation'
      );
    }

    // Atomic Unit-of-Work Commit: deduct batches, save Rx, save Sale, enqueue SyncOutbox
    for (const d of batchDeductions) {
      d.batch.availableBaseUnits -= d.take;
    }

    const discount = Math.max(0, roundCurrency(Number(discountAmount || 0)));
    const totalAmount = Math.max(0, roundCurrency(subtotal - discount));
    const saleId = `SALE-${branch.code}-${String(db.sales.length + 101)}`;
    const nowIso = new Date().toISOString();

    let prescriptionId: string | undefined;
    if (requiresRx && prescription) {
      prescriptionId = `RX-${saleId}`;
      db.prescriptions.unshift({
        id: prescriptionId,
        saleId,
        branchId,
        prescriberRegNumber: String(prescription.prescriberRegNumber).trim(),
        patientName: String(prescription.patientName).trim(),
        prescriptionDate: String(prescription.prescriptionDate).slice(0, 10),
        recordedAt: nowIso,
      });
    }

    const sale: Sale = {
      id: saleId,
      idempotencyKey,
      branchId,
      cashierId: sess.userId,
      cashierName: sess.fullName,
      items: saleItems,
      subtotalAmount: subtotal,
      discountAmount: discount,
      totalAmount,
      paymentMethod: paymentMethod || 'CASH',
      prescriptionId,
      soldAt: nowIso,
      synced: false,
    };
    db.sales.unshift(sale);

    const nextClock = (db.branchLogicalClocks[branchId] ?? 1) + 1;
    db.branchLogicalClocks[branchId] = nextClock;
    const op: SyncOperation = {
      operationId: `OP-${branch.code}-${nextClock}-${crypto.randomUUID().slice(0, 4).toUpperCase()}`,
      branchId,
      deviceId: `POS-${branchId}-01`,
      operationType: 'SALE_COMPLETED',
      entityId: saleId,
      payload: { totalAmount, itemCount: saleItems.length },
      logicalClock: nextClock,
      createdAt: nowIso,
      schemaVersion: 1,
      status: 'PENDING',
      retryCount: 0,
    };
    db.outbox.unshift(op);

    // If branch is ONLINE, sync immediately; if OFFLINE, keep queued in outbox!
    if (branch.connectionState === 'ONLINE') {
      try {
        processSyncBatchForBranch(branchId, false);
      } catch {
        // Leave in outbox on transient failure
      }
    } else {
      saveState(db);
    }

    res.status(201).json({ sale, outboxOperationId: op.operationId, deduplicated: false });
  });

  app.post('/api/v1/branches/:branchId/returns', (req, res) => {
    const sess = requireAuth(req, res);
    if (!sess) return;
    const { branchId } = req.params;
    if (!requireBranchAccess(sess, branchId, res)) return;

    const { saleId, reason } = req.body ?? {};
    const sale = db.sales.find((s) => s.id === saleId && s.branchId === branchId);
    if (!sale) return problem(res, 404, 'Sale Not Found', 'Sale does not exist in this branch');
    if (sale.returnedAmount && sale.returnedAmount > 0) {
      return problem(res, 409, 'Already Returned', 'This sale has already been returned');
    }

    for (const item of sale.items) {
      for (const alloc of item.allocations) {
        const batch = db.batches.find((b) => b.id === alloc.batchId);
        if (batch) {
          batch.availableBaseUnits += alloc.allocatedBaseUnits;
        }
      }
    }
    sale.returnedAmount = sale.totalAmount;

    const branch = db.branches.find((b) => b.id === branchId)!;
    const nextClock = (db.branchLogicalClocks[branchId] ?? 1) + 1;
    db.branchLogicalClocks[branchId] = nextClock;
    db.outbox.unshift({
      operationId: `OP-${branch.code}-${nextClock}`,
      branchId,
      deviceId: `POS-${branchId}-01`,
      operationType: 'SALE_RETURNED',
      entityId: sale.id,
      payload: { returnedAmount: sale.totalAmount, reason: reason || 'Customer return' },
      logicalClock: nextClock,
      createdAt: new Date().toISOString(),
      schemaVersion: 1,
      status: 'PENDING',
      retryCount: 0,
    });

    if (branch.connectionState === 'ONLINE') {
      processSyncBatchForBranch(branchId, false);
    } else {
      saveState(db);
    }
    res.json({ sale });
  });

  app.post('/api/v1/branches/:branchId/receiving', (req, res) => {
    const sess = requireAuth(req, res, ['SUPER_ADMIN', 'HEAD_OFFICE_MANAGER', 'BRANCH_MANAGER']);
    if (!sess) return;
    const { branchId } = req.params;
    if (!requireBranchAccess(sess, branchId, res)) return;

    const { medicineId, supplierId, batchNumber, expiryDate, receivedBaseUnits, purchasePriceBase } = req.body ?? {};
    const qty = Number(receivedBaseUnits);
    if (!medicineId || !batchNumber || !expiryDate || !Number.isInteger(qty) || qty <= 0) {
      return problem(res, 400, 'Invalid Stock Receipt', 'Medicine, batch number, expiry date, and positive quantity are required');
    }

    const branch = db.branches.find((b) => b.id === branchId)!;
    const rp = db.regionalPrices.find(
      (p) => p.medicineId === medicineId && p.regionCode === branch.regionCode
    );
    const batchId = `BAT-${crypto.randomUUID().slice(0, 6).toUpperCase()}`;
    const newBatch: Batch = {
      id: batchId,
      batchNumber: String(batchNumber).trim(),
      medicineId,
      branchId,
      supplierId: supplierId || 'SUP-01',
      manufacturingDate: db.businessDate,
      expiryDate: String(expiryDate).slice(0, 10),
      receivedBaseUnits: qty,
      availableBaseUnits: qty,
      purchasePriceBase: roundCurrency(Number(purchasePriceBase || 0.1)),
      sellingPriceBase: rp?.unitPriceBase ?? 0.2,
      status: 'ACTIVE',
    };
    db.batches.unshift(newBatch);

    const nextClock = (db.branchLogicalClocks[branchId] ?? 1) + 1;
    db.branchLogicalClocks[branchId] = nextClock;
    db.outbox.unshift({
      operationId: `OP-${branch.code}-${nextClock}`,
      branchId,
      deviceId: `POS-${branchId}-01`,
      operationType: 'STOCK_RECEIVED',
      entityId: batchId,
      payload: { medicineId, batchNumber, qty },
      logicalClock: nextClock,
      createdAt: new Date().toISOString(),
      schemaVersion: 1,
      status: 'PENDING',
      retryCount: 0,
    });

    if (branch.connectionState === 'ONLINE') {
      processSyncBatchForBranch(branchId, false);
    } else {
      saveState(db);
    }
    res.status(201).json(newBatch);
  });

  app.post('/api/v1/branches/:branchId/stock-counts', (req, res) => {
    const sess = requireAuth(req, res, ['SUPER_ADMIN', 'HEAD_OFFICE_MANAGER', 'BRANCH_MANAGER']);
    if (!sess) return;
    const { branchId } = req.params;
    if (!requireBranchAccess(sess, branchId, res)) return;

    const { batchId, countedBaseUnits, reason } = req.body ?? {};
    const counted = Number(countedBaseUnits);
    const batch = db.batches.find((b) => b.id === batchId && b.branchId === branchId);
    if (!batch || !Number.isInteger(counted) || counted < 0) {
      return problem(res, 400, 'Invalid Stock Count', 'Valid batch and non-negative integer count required');
    }

    const delta = counted - batch.availableBaseUnits;
    batch.availableBaseUnits = counted;

    for (const task of db.stockCountTasks) {
      if (task.branchId === branchId && task.batchId === batchId && task.status === 'OPEN') {
        task.status = 'COMPLETED';
      }
    }

    const branch = db.branches.find((b) => b.id === branchId)!;
    const nextClock = (db.branchLogicalClocks[branchId] ?? 1) + 1;
    db.branchLogicalClocks[branchId] = nextClock;
    db.outbox.unshift({
      operationId: `OP-${branch.code}-${nextClock}`,
      branchId,
      deviceId: `POS-${branchId}-01`,
      operationType: 'STOCK_COUNT_RECORDED',
      entityId: batch.id,
      payload: { deltaUnits: delta, countedBaseUnits: counted, reason: reason || 'Cycle count' },
      logicalClock: nextClock,
      createdAt: new Date().toISOString(),
      schemaVersion: 1,
      status: 'PENDING',
      retryCount: 0,
    });

    appendAudit(sess, branchId, 'STOCK_COUNT', 'Batch', batch.id, `Physical count set ${batch.batchNumber} to ${counted} units (delta ${delta})`);
    if (branch.connectionState === 'ONLINE') {
      processSyncBatchForBranch(branchId, false);
    } else {
      saveState(db);
    }
    res.json({ batch, delta });
  });

  app.patch('/api/v1/batches/:batchId/status', (req, res) => {
    const sess = requireAuth(req, res, ['SUPER_ADMIN', 'HEAD_OFFICE_MANAGER', 'BRANCH_MANAGER']);
    if (!sess) return;

    const batch = db.batches.find((b) => b.id === req.params.batchId);
    if (!batch) return problem(res, 404, 'Batch Not Found', 'Batch does not exist');
    if (!requireBranchAccess(sess, batch.branchId, res)) return;

    const nextStatus = req.body?.status as BatchStatus;
    try {
      batch.status = transitionBatchStatus(batch.status, nextStatus);
      appendAudit(sess, batch.branchId, 'BATCH_STATUS_CHANGED', 'Batch', batch.id, `Transitioned ${batch.batchNumber} to ${batch.status}`);
      saveState(db);
      res.json(batch);
    } catch (err) {
      return problem(res, 409, 'Illegal Batch State Transition', err instanceof Error ? err.message : 'Invalid state');
    }
  });

  app.post('/api/v1/transfers', (req, res) => {
    const sess = requireAuth(req, res, ['SUPER_ADMIN', 'HEAD_OFFICE_MANAGER', 'BRANCH_MANAGER']);
    if (!sess) return;

    const { fromBranchId, toBranchId, medicineId, batchId, dispatchedBaseUnits } = req.body ?? {};
    const qty = Number(dispatchedBaseUnits);
    if (!fromBranchId || !toBranchId || fromBranchId === toBranchId || !batchId || qty <= 0) {
      return problem(res, 400, 'Invalid Transfer', 'Valid distinct branches, batch, and positive quantity required');
    }

    const batch = db.batches.find((b) => b.id === batchId && b.branchId === fromBranchId);
    if (!batch || batch.availableBaseUnits < qty) {
      return problem(res, 409, 'Insufficient Batch Stock', 'Source batch lacks requested quantity');
    }

    const trf = {
      id: `TRF-${1000 + db.transfers.length + 1}`,
      fromBranchId,
      toBranchId,
      medicineId: batch.medicineId,
      batchId: batch.id,
      batchNumber: batch.batchNumber,
      dispatchedBaseUnits: qty,
      receivedBaseUnits: null,
      status: 'DRAFT' as const,
      dispatchedAt: null,
      receivedAt: null,
      hasDiscrepancy: false,
    };
    db.transfers.unshift(trf);
    appendAudit(sess, fromBranchId, 'TRANSFER_CREATED', 'StockTransfer', trf.id, `Draft transfer ${qty} units of ${batch.batchNumber} to ${toBranchId}`);
    saveState(db);
    res.status(201).json(trf);
  });

  app.post('/api/v1/transfers/:id/dispatch', (req, res) => {
    const sess = requireAuth(req, res, ['SUPER_ADMIN', 'HEAD_OFFICE_MANAGER', 'BRANCH_MANAGER']);
    if (!sess) return;

    const trf = db.transfers.find((t) => t.id === req.params.id);
    if (!trf) return problem(res, 404, 'Transfer Not Found', 'Stock transfer not found');
    if (!requireBranchAccess(sess, trf.fromBranchId, res)) return;

    try {
      transitionTransferStatus(trf.status, 'DISPATCHED');
    } catch (err) {
      return problem(res, 409, 'Duplicate or Illegal Dispatch', err instanceof Error ? err.message : 'Cannot dispatch');
    }

    const sourceBatch = db.batches.find((b) => b.id === trf.batchId);
    if (!sourceBatch || sourceBatch.availableBaseUnits < trf.dispatchedBaseUnits) {
      return problem(res, 409, 'Insufficient Stock', 'Source batch stock insufficient for dispatch');
    }

    sourceBatch.availableBaseUnits -= trf.dispatchedBaseUnits;
    trf.status = 'IN_TRANSIT';
    trf.dispatchedAt = new Date().toISOString();
    appendAudit(sess, trf.fromBranchId, 'TRANSFER_DISPATCHED', 'StockTransfer', trf.id, `Dispatched ${trf.dispatchedBaseUnits} units in transit to ${trf.toBranchId}`);
    saveState(db);
    res.json(trf);
  });

  app.post('/api/v1/transfers/:id/receive', (req, res) => {
    const sess = requireAuth(req, res, ['SUPER_ADMIN', 'HEAD_OFFICE_MANAGER', 'BRANCH_MANAGER']);
    if (!sess) return;

    const trf = db.transfers.find((t) => t.id === req.params.id);
    if (!trf) return problem(res, 404, 'Transfer Not Found', 'Stock transfer not found');
    if (!requireBranchAccess(sess, trf.toBranchId, res)) return;

    try {
      transitionTransferStatus(trf.status, 'RECEIVED');
    } catch (err) {
      return problem(res, 409, 'Duplicate or Illegal Receipt', err instanceof Error ? err.message : 'Cannot receive');
    }

    const receivedQty = Number(req.body?.receivedBaseUnits ?? trf.dispatchedBaseUnits);
    if (!Number.isInteger(receivedQty) || receivedQty < 0) {
      return problem(res, 400, 'Invalid Received Quantity', 'receivedBaseUnits must be a non-negative integer');
    }

    const sourceBatch = db.batches.find((b) => b.id === trf.batchId);
    const destBranch = db.branches.find((b) => b.id === trf.toBranchId)!;

    trf.status = 'RECEIVED';
    trf.receivedBaseUnits = receivedQty;
    trf.receivedAt = new Date().toISOString();
    trf.hasDiscrepancy = receivedQty !== trf.dispatchedBaseUnits;

    // Create/increment batch at receiving branch
    let destBatch = db.batches.find(
      (b) =>
        b.branchId === trf.toBranchId &&
        b.medicineId === trf.medicineId &&
        b.batchNumber === trf.batchNumber
    );
    if (destBatch) {
      destBatch.availableBaseUnits += receivedQty;
      destBatch.receivedBaseUnits += receivedQty;
    } else if (sourceBatch) {
      destBatch = {
        ...sourceBatch,
        id: `BAT-${crypto.randomUUID().slice(0, 6).toUpperCase()}`,
        branchId: trf.toBranchId,
        receivedBaseUnits: receivedQty,
        availableBaseUnits: receivedQty,
      };
      db.batches.unshift(destBatch);
    }

    if (trf.hasDiscrepancy) {
      const diff = receivedQty - trf.dispatchedBaseUnits;
      db.conflicts.unshift({
        id: `CNF-${crypto.randomUUID().slice(0, 6).toUpperCase()}`,
        branchId: trf.toBranchId,
        operationId: `OP-TRF-${trf.id}`,
        conflictType: 'TRANSFER_QUANTITY_DISCREPANCY',
        resolutionStrategy: 'TransferDiscrepancyAuditStrategy',
        detail: `Transfer ${trf.id} dispatched ${trf.dispatchedBaseUnits} units, received ${receivedQty} units (delta ${diff}).`,
        varianceAmount: diff,
        resolved: false,
        createdAt: new Date().toISOString(),
      });
    }

    appendAudit(sess, trf.toBranchId, 'TRANSFER_RECEIVED', 'StockTransfer', trf.id, `Received ${receivedQty}/${trf.dispatchedBaseUnits} units at ${destBranch.name}`);
    saveState(db);
    res.json(trf);
  });

  app.post('/api/v1/recalls', (req, res) => {
    const sess = requireAuth(req, res, ['SUPER_ADMIN', 'HEAD_OFFICE_MANAGER']);
    if (!sess) return;

    const { medicineId, batchNumber, reason } = req.body ?? {};
    if (!medicineId || !batchNumber || !reason) {
      return problem(res, 400, 'Invalid Recall', 'medicineId, batchNumber, and reason are required');
    }

    db.catalogueVersion += 1;
    const nowIso = new Date().toISOString();
    const recall = {
      id: `RCL-${crypto.randomUUID().slice(0, 6).toUpperCase()}`,
      medicineId,
      batchNumber: String(batchNumber).trim(),
      reason: String(reason).trim(),
      officialRecallAt: nowIso,
      acknowledgedBranchIds: [] as string[],
      postRecallSalesCount: 0,
    };
    db.recalls.unshift(recall);

    db.centralUpdates.unshift({
      eventId: `EVT-${String(db.catalogueVersion).padStart(3, '0')}`,
      catalogueVersion: db.catalogueVersion,
      type: 'BATCH_RECALL',
      summary: `Recall issued for batch ${recall.batchNumber}: ${recall.reason}`,
      publishedAt: nowIso,
      payload: { recallId: recall.id, batchNumber: recall.batchNumber, medicineId },
    });

    // Propagate immediately only to ONLINE branches; OFFLINE branches learn on reconnect!
    for (const branch of db.branches) {
      if (branch.connectionState === 'ONLINE') {
        applyCentralUpdatesToBranch(branch.id);
      }
    }

    appendAudit(sess, null, 'RECALL_ISSUED', 'MedicineRecall', recall.id, `Recalled batch ${recall.batchNumber}`);
    saveState(db);
    res.status(201).json(recall);
  });

  app.post('/api/v1/branches/:branchId/connection', (req, res) => {
    const sess = requireAuth(req, res);
    if (!sess) return;
    const branch = db.branches.find((b) => b.id === req.params.branchId);
    if (!branch) return problem(res, 404, 'Branch Not Found', 'Unknown branch');

    const { connectionState } = req.body ?? {};
    if (!['ONLINE', 'OFFLINE', 'SYNC_ERROR'].includes(connectionState)) {
      return problem(res, 400, 'Invalid Connection State', 'Expected ONLINE, OFFLINE, or SYNC_ERROR');
    }
    branch.connectionState = connectionState;
    appendAudit(sess, branch.id, 'CONNECTION_SIMULATED', 'Branch', branch.id, `Set branch connectivity to ${connectionState}`);
    saveState(db);
    res.json(branch);
  });

  app.post('/api/v1/branches/:branchId/sync', (req, res) => {
    const sess = requireAuth(req, res);
    if (!sess) return;
    const { branchId } = req.params;
    const branch = db.branches.find((b) => b.id === branchId);
    if (!branch) return problem(res, 404, 'Branch Not Found', 'Unknown branch');

    const simulateLostAck = Boolean(req.body?.simulateLostAck);
    if (branch.connectionState === 'OFFLINE') {
      branch.connectionState = 'ONLINE';
    }
    try {
      const result = processSyncBatchForBranch(branchId, simulateLostAck);
      appendAudit(
        sess,
        branchId,
        simulateLostAck ? 'SYNC_LOST_ACK_SIMULATED' : 'SYNC_COMPLETED',
        'SyncCheckpoint',
        branchId,
        `Processed ${result.processedCentrally} operations (${result.status})`
      );
      saveState(db);
      res.json(result);
    } catch (err) {
      return problem(res, 409, 'Sync Failed', err instanceof Error ? err.message : 'Sync error');
    }
  });

  app.post('/api/v1/branches/:branchId/simulate-offline-sale', (req, res) => {
    const sess = requireAuth(req, res);
    if (!sess) return;
    const { branchId } = req.params;
    const branch = db.branches.find((b) => b.id === branchId);
    if (!branch) return problem(res, 404, 'Branch Not Found', 'Unknown branch');

    const scenario = String(req.body?.scenario || 'STANDARD_OFFLINE');
    branch.connectionState = 'OFFLINE';

    const targetBatch =
      scenario === 'NEGATIVE_STOCK'
        ? db.batches.find((b) => b.branchId === branchId && b.status === 'ACTIVE')!
        : db.batches.find((b) => b.branchId === branchId && b.status === 'ACTIVE' && b.availableBaseUnits >= 20)!;

    const med = db.medicines.find((m) => m.id === targetBatch.medicineId)!;
    const qty = scenario === 'NEGATIVE_STOCK' ? targetBatch.availableBaseUnits + 8 : 10;
    const unitPrice = scenario === 'OUTDATED_PRICE' ? roundCurrency(targetBatch.sellingPriceBase * 0.8) : targetBatch.sellingPriceBase;

    targetBatch.availableBaseUnits -= qty;
    const saleId = `SALE-${branch.code}-SIM-${crypto.randomUUID().slice(0, 4).toUpperCase()}`;
    const total = roundCurrency(qty * unitPrice);
    const nowIso = new Date().toISOString();

    const sale: Sale = {
      id: saleId,
      idempotencyKey: `SIM-${saleId}`,
      branchId,
      cashierId: sess.userId,
      cashierName: sess.fullName,
      items: [
        {
          medicineId: med.id,
          medicineName: `${med.brandName} (${med.strength})`,
          unitSold: 'TABLET',
          quantityInUnit: qty,
          baseUnitsDeducted: qty,
          unitPriceBase: unitPrice,
          lineTotal: total,
          allocations: [{ batchId: targetBatch.id, batchNumber: targetBatch.batchNumber, allocatedBaseUnits: qty }],
        },
      ],
      subtotalAmount: total,
      discountAmount: 0,
      totalAmount: total,
      paymentMethod: 'CASH',
      soldAt: nowIso,
      synced: false,
    };
    db.sales.unshift(sale);

    const nextClock = (db.branchLogicalClocks[branchId] ?? 1) + 1;
    db.branchLogicalClocks[branchId] = nextClock;
    db.outbox.unshift({
      operationId: `OP-${branch.code}-${nextClock}-SIM`,
      branchId,
      deviceId: `POS-${branchId}-01`,
      operationType: 'SALE_COMPLETED',
      entityId: saleId,
      payload: { scenario, totalAmount: total },
      logicalClock: nextClock,
      createdAt: nowIso,
      schemaVersion: 1,
      status: 'PENDING',
      retryCount: 0,
    });

    appendAudit(sess, branchId, 'OFFLINE_SALE_SIMULATED', 'Sale', saleId, `Simulated ${scenario} sale while offline`);
    saveState(db);
    res.status(201).json({ sale, scenario });
  });

  app.post('/api/v1/conflicts/:conflictId/resolve', (req, res) => {
    const sess = requireAuth(req, res, ['SUPER_ADMIN', 'HEAD_OFFICE_MANAGER']);
    if (!sess) return;
    const conflict = db.conflicts.find((c) => c.id === req.params.conflictId);
    if (!conflict) return problem(res, 404, 'Conflict Not Found', 'Conflict record not found');
    conflict.resolved = true;
    appendAudit(sess, conflict.branchId, 'CONFLICT_RESOLVED', 'SyncConflict', conflict.id, `Marked ${conflict.conflictType} conflict resolved`);
    saveState(db);
    res.json(conflict);
  });

  app.post('/api/v1/branches', (req, res) => {
    const sess = requireAuth(req, res, ['SUPER_ADMIN']);
    if (!sess) return;
    const { code, name, regionCode, city, address } = req.body ?? {};
    if (!code || !name || !regionCode) {
      return problem(res, 400, 'Invalid Branch', 'code, name, and regionCode are required');
    }
    const id = `BR-${String(db.branches.length + 1).padStart(3, '0')}`;
    const branch = {
      id,
      code: String(code).trim().toUpperCase(),
      name: String(name).trim(),
      regionCode: String(regionCode).trim(),
      city: String(city || 'Dhaka').trim(),
      address: String(address || 'Regional Pharmacy Hub').trim(),
      connectionState: 'ONLINE' as const,
      lastSyncAt: new Date().toISOString(),
      lastAckClock: 0,
      catalogueVersion: db.catalogueVersion,
    };
    db.branches.push(branch);
    db.branchLogicalClocks[id] = 1;
    appendAudit(sess, id, 'BRANCH_CREATED', 'Branch', id, `Registered branch ${branch.name}`);
    saveState(db);
    res.status(201).json(branch);
  });

  app.post('/api/v1/users', (req, res) => {
    const sess = requireAuth(req, res, ['SUPER_ADMIN', 'BRANCH_MANAGER']);
    if (!sess) return;
    const { username, fullName, role, branchId, password } = req.body ?? {};
    if (!username || !fullName || !role) {
      return problem(res, 400, 'Invalid User', 'username, fullName, and role are required');
    }
    if (sess.role === 'BRANCH_MANAGER' && (role !== 'PHARMACIST_CASHIER' || branchId !== sess.branchId)) {
      return problem(res, 403, 'Forbidden', 'Branch managers can only create cashiers in their own branch');
    }
    if (db.users.some((u) => u.username === username)) {
      return problem(res, 409, 'Duplicate Username', 'Username already exists');
    }
    const newUser: UserAccount = {
      id: `USR-${crypto.randomUUID().slice(0, 6).toUpperCase()}`,
      username: String(username).trim(),
      fullName: String(fullName).trim(),
      role,
      branchId: branchId || null,
      active: true,
      passwordHash: hashPassword(String(password || 'pharmasync2026')),
    };
    db.users.push(newUser);
    appendAudit(sess, newUser.branchId, 'USER_CREATED', 'User', newUser.id, `Created ${newUser.role} account ${newUser.username}`);
    saveState(db);
    const { passwordHash: _omitted, ...safe } = newUser;
    res.status(201).json(safe);
  });

  app.post('/api/v1/reset-demo', (req, res) => {
    const sess = requireAuth(req, res, ['SUPER_ADMIN', 'HEAD_OFFICE_MANAGER']);
    if (!sess) return;
    const fresh = createInitialSeedState();
    const defaultHash = hashPassword('pharmasync2026');
    fresh.users = fresh.users.map((u) => ({ ...u, passwordHash: defaultHash }));
    db = fresh;
    saveState(db);
    res.json({ reset: true });
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`PharmaSync Preview Server listening on http://0.0.0.0:${PORT}`);
  });
}

bootstrap();
