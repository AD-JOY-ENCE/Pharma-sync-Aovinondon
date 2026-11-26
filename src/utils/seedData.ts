import type {
  AuditLogEntry,
  Batch,
  Branch,
  CentralUpdateMessage,
  Medicine,
  MedicineRecall,
  PrescriptionRecord,
  RegionalPrice,
  Sale,
  StockCountTask,
  StockTransfer,
  Supplier,
  SyncConflict,
  SyncOperation,
  UserAccount,
} from '../types/pharma.ts';

export interface PreviewDatabaseState {
  businessDate: string;
  catalogueVersion: number;
  users: UserAccount[];
  branches: Branch[];
  suppliers: Supplier[];
  medicines: Medicine[];
  regionalPrices: RegionalPrice[];
  batches: Batch[];
  sales: Sale[];
  prescriptions: PrescriptionRecord[];
  transfers: StockTransfer[];
  recalls: MedicineRecall[];
  outbox: SyncOperation[];
  centralOperations: SyncOperation[];
  conflicts: SyncConflict[];
  stockCountTasks: StockCountTask[];
  centralUpdates: CentralUpdateMessage[];
  auditLogs: AuditLogEntry[];
  branchLogicalClocks: Record<string, number>;
}

const MEDICINE_CATALOG_SEED: Array<{
  generic: string;
  brand: string;
  strength: string;
  form: string;
  mfr: string;
  cat: string;
  rx: boolean;
  strips: number;
  tabs: number;
  basePrice: number;
  safety: number;
}> = [
  { generic: 'Amoxicillin + Clavulanate', brand: 'Augmentin Duo', strength: '625mg', form: 'Tablet', mfr: 'Square Pharma', cat: 'Antibiotics', rx: true, strips: 5, tabs: 6, basePrice: 0.42, safety: 120 },
  { generic: 'Azithromycin', brand: 'Zimax', strength: '500mg', form: 'Tablet', mfr: 'Incepta Pharma', cat: 'Antibiotics', rx: true, strips: 3, tabs: 6, basePrice: 0.48, safety: 90 },
  { generic: 'Cefuroxime Axetil', brand: 'Kilbac', strength: '500mg', form: 'Tablet', mfr: 'Beximco Pharma', cat: 'Antibiotics', rx: true, strips: 2, tabs: 7, basePrice: 0.65, safety: 70 },
  { generic: 'Ciprofloxacin', brand: 'Ciprocin', strength: '500mg', form: 'Tablet', mfr: 'Square Pharma', cat: 'Antibiotics', rx: true, strips: 5, tabs: 10, basePrice: 0.22, safety: 100 },
  { generic: 'Cefixime Trihydrate', brand: 'Cef-3', strength: '400mg', form: 'Capsule', mfr: 'Square Pharma', cat: 'Antibiotics', rx: true, strips: 3, tabs: 6, basePrice: 0.58, safety: 80 },
  { generic: 'Doxycycline', brand: 'Doxacil', strength: '100mg', form: 'Capsule', mfr: 'Renata Ltd', cat: 'Antibiotics', rx: true, strips: 10, tabs: 10, basePrice: 0.08, safety: 150 },
  { generic: 'Paracetamol', brand: 'Napa Extend', strength: '665mg', form: 'Tablet', mfr: 'Beximco Pharma', cat: 'Analgesics', rx: false, strips: 10, tabs: 10, basePrice: 0.04, safety: 300 },
  { generic: 'Paracetamol + Caffeine', brand: 'Ace Plus', strength: '500/65mg', form: 'Tablet', mfr: 'Square Pharma', cat: 'Analgesics', rx: false, strips: 10, tabs: 10, basePrice: 0.05, safety: 250 },
  { generic: 'Ibuprofen', brand: 'Flamex', strength: '400mg', form: 'Tablet', mfr: 'ACI Pharma', cat: 'Analgesics', rx: false, strips: 10, tabs: 10, basePrice: 0.06, safety: 180 },
  { generic: 'Naproxen Sodium', brand: 'Naprox Plus', strength: '500mg', form: 'Tablet', mfr: 'Incepta Pharma', cat: 'Analgesics', rx: true, strips: 5, tabs: 10, basePrice: 0.16, safety: 120 },
  { generic: 'Ketorolac Tromethamine', brand: 'Torax', strength: '10mg', form: 'Tablet', mfr: 'Square Pharma', cat: 'Analgesics', rx: true, strips: 5, tabs: 10, basePrice: 0.14, safety: 100 },
  { generic: 'Diclofenac Sodium', brand: 'Clofenac SR', strength: '100mg', form: 'Tablet', mfr: 'Healthcare Pharma', cat: 'Analgesics', rx: true, strips: 10, tabs: 10, basePrice: 0.09, safety: 120 },
  { generic: 'Metformin HCl', brand: 'Comet XR', strength: '500mg', form: 'Tablet', mfr: 'Square Pharma', cat: 'Antidiabetics', rx: true, strips: 10, tabs: 10, basePrice: 0.07, safety: 240 },
  { generic: 'Glimepiride', brand: 'Amaryl', strength: '2mg', form: 'Tablet', mfr: 'Sanofi Aventis', cat: 'Antidiabetics', rx: true, strips: 3, tabs: 10, basePrice: 0.18, safety: 140 },
  { generic: 'Sitagliptin + Metformin', brand: 'Janumet', strength: '50/500mg', form: 'Tablet', mfr: 'MSD Pharma', cat: 'Antidiabetics', rx: true, strips: 4, tabs: 7, basePrice: 0.72, safety: 90 },
  { generic: 'Empagliflozin', brand: 'Jardiance', strength: '10mg', form: 'Tablet', mfr: 'Boehringer', cat: 'Antidiabetics', rx: true, strips: 3, tabs: 10, basePrice: 0.85, safety: 60 },
  { generic: 'Vildagliptin', brand: 'Vildapin', strength: '50mg', form: 'Tablet', mfr: 'Incepta Pharma', cat: 'Antidiabetics', rx: true, strips: 5, tabs: 10, basePrice: 0.28, safety: 110 },
  { generic: 'Gliclazide MR', brand: 'Diamicron MR', strength: '60mg', form: 'Tablet', mfr: 'Servier', cat: 'Antidiabetics', rx: true, strips: 3, tabs: 10, basePrice: 0.24, safety: 100 },
  { generic: 'Amlodipine', brand: 'Amdocal', strength: '5mg', form: 'Tablet', mfr: 'Beximco Pharma', cat: 'Cardiovascular', rx: true, strips: 10, tabs: 10, basePrice: 0.08, safety: 200 },
  { generic: 'Losartan Potassium', brand: 'Angilock', strength: '50mg', form: 'Tablet', mfr: 'Square Pharma', cat: 'Cardiovascular', rx: true, strips: 5, tabs: 10, basePrice: 0.12, safety: 180 },
  { generic: 'Atorvastatin', brand: 'Atorva', strength: '20mg', form: 'Tablet', mfr: 'Incepta Pharma', cat: 'Cardiovascular', rx: true, strips: 5, tabs: 10, basePrice: 0.15, safety: 160 },
  { generic: 'Rosuvastatin', brand: 'Rosuva', strength: '10mg', form: 'Tablet', mfr: 'Square Pharma', cat: 'Cardiovascular', rx: true, strips: 5, tabs: 10, basePrice: 0.21, safety: 150 },
  { generic: 'Bisoprolol Fumarate', brand: 'Biso', strength: '5mg', form: 'Tablet', mfr: 'Renata Ltd', cat: 'Cardiovascular', rx: true, strips: 5, tabs: 10, basePrice: 0.13, safety: 120 },
  { generic: 'Clopidogrel', brand: 'Clopid', strength: '75mg', form: 'Tablet', mfr: 'Beximco Pharma', cat: 'Cardiovascular', rx: true, strips: 5, tabs: 10, basePrice: 0.16, safety: 140 },
  { generic: 'Telmisartan + Amlodipine', brand: 'Telsart AM', strength: '40/5mg', form: 'Tablet', mfr: 'ACI Pharma', cat: 'Cardiovascular', rx: true, strips: 5, tabs: 10, basePrice: 0.25, safety: 110 },
  { generic: 'Montelukast', brand: 'Monas', strength: '10mg', form: 'Tablet', mfr: 'ACME Labs', cat: 'Respiratory', rx: true, strips: 5, tabs: 10, basePrice: 0.19, safety: 160 },
  { generic: 'Fexofenadine', brand: 'Fexo', strength: '120mg', form: 'Tablet', mfr: 'Square Pharma', cat: 'Respiratory', rx: false, strips: 5, tabs: 10, basePrice: 0.11, safety: 200 },
  { generic: 'Cetirizine HCl', brand: 'Alatrol', strength: '10mg', form: 'Tablet', mfr: 'Square Pharma', cat: 'Respiratory', rx: false, strips: 10, tabs: 10, basePrice: 0.04, safety: 240 },
  { generic: 'Desloratadine', brand: 'Deslor', strength: '5mg', form: 'Tablet', mfr: 'Incepta Pharma', cat: 'Respiratory', rx: false, strips: 5, tabs: 10, basePrice: 0.08, safety: 160 },
  { generic: 'Salbutamol', brand: 'Sultolin', strength: '4mg', form: 'Tablet', mfr: 'Beximco Pharma', cat: 'Respiratory', rx: true, strips: 10, tabs: 10, basePrice: 0.03, safety: 150 },
  { generic: 'Doxofylline', brand: 'Doxiva', strength: '400mg', form: 'Tablet', mfr: 'Incepta Pharma', cat: 'Respiratory', rx: true, strips: 5, tabs: 10, basePrice: 0.14, safety: 100 },
  { generic: 'Omeprazole', brand: 'Seclo', strength: '20mg', form: 'Capsule', mfr: 'Square Pharma', cat: 'Gastrointestinal', rx: false, strips: 10, tabs: 10, basePrice: 0.06, safety: 300 },
  { generic: 'Esomeprazole', brand: 'Sergel', strength: '20mg', form: 'Capsule', mfr: 'Healthcare Pharma', cat: 'Gastrointestinal', rx: false, strips: 10, tabs: 10, basePrice: 0.09, safety: 280 },
  { generic: 'Pantoprazole', brand: 'Pantonyx', strength: '40mg', form: 'Tablet', mfr: 'Incepta Pharma', cat: 'Gastrointestinal', rx: false, strips: 5, tabs: 10, basePrice: 0.10, safety: 180 },
  { generic: 'Rabeprazole', brand: 'Rabe', strength: '20mg', form: 'Tablet', mfr: 'Square Pharma', cat: 'Gastrointestinal', rx: false, strips: 5, tabs: 10, basePrice: 0.11, safety: 150 },
  { generic: 'Domperidone', brand: 'Omidon', strength: '10mg', form: 'Tablet', mfr: 'Incepta Pharma', cat: 'Gastrointestinal', rx: false, strips: 10, tabs: 10, basePrice: 0.04, safety: 220 },
  { generic: 'Ondansetron', brand: 'Emistat', strength: '8mg', form: 'Tablet', mfr: 'Healthcare Pharma', cat: 'Gastrointestinal', rx: true, strips: 3, tabs: 10, basePrice: 0.15, safety: 100 },
  { generic: 'Tiemonium Methylsulphate', brand: 'Visceralgine', strength: '50mg', form: 'Tablet', mfr: 'Square Pharma', cat: 'Gastrointestinal', rx: true, strips: 5, tabs: 10, basePrice: 0.12, safety: 140 },
  { generic: 'Mebeverine HCl', brand: 'Mebever', strength: '135mg', form: 'Tablet', mfr: 'Beximco Pharma', cat: 'Gastrointestinal', rx: true, strips: 5, tabs: 10, basePrice: 0.13, safety: 90 },
  { generic: 'Fluconazole', brand: 'Flugal', strength: '150mg', form: 'Capsule', mfr: 'Square Pharma', cat: 'Dermatology', rx: true, strips: 2, tabs: 5, basePrice: 0.35, safety: 70 },
  { generic: 'Terbinafine', brand: 'Terbifin', strength: '250mg', form: 'Tablet', mfr: 'Incepta Pharma', cat: 'Dermatology', rx: true, strips: 2, tabs: 7, basePrice: 0.42, safety: 60 },
  { generic: 'Itraconazole', brand: 'Itra', strength: '100mg', form: 'Capsule', mfr: 'Beximco Pharma', cat: 'Dermatology', rx: true, strips: 3, tabs: 6, basePrice: 0.38, safety: 70 },
  { generic: 'Isotretinoin', brand: 'Isotren', strength: '20mg', form: 'Capsule', mfr: 'Renata Ltd', cat: 'Dermatology', rx: true, strips: 3, tabs: 10, basePrice: 0.55, safety: 50 },
  { generic: 'Vitamin D3 (Cholecalciferol)', brand: 'D-Rise', strength: '20000 IU', form: 'Capsule', mfr: 'Incepta Pharma', cat: 'Vitamins', rx: false, strips: 2, tabs: 10, basePrice: 0.32, safety: 120 },
  { generic: 'Calcium + Vitamin D3', brand: 'Calbo-D', strength: '500mg/200IU', form: 'Tablet', mfr: 'Square Pharma', cat: 'Vitamins', rx: false, strips: 5, tabs: 10, basePrice: 0.11, safety: 200 },
  { generic: 'Vitamin B-Complex + Zinc', brand: 'Bextram Gold', strength: 'Multi', form: 'Tablet', mfr: 'Beximco Pharma', cat: 'Vitamins', rx: false, strips: 3, tabs: 10, basePrice: 0.14, safety: 180 },
  { generic: 'Folic Acid', brand: 'Folison', strength: '5mg', form: 'Tablet', mfr: 'Opsonin Pharma', cat: 'Vitamins', rx: false, strips: 10, tabs: 10, basePrice: 0.02, safety: 200 },
  { generic: 'Ferrous Sulfate + Folic', brand: 'Fefol-CI', strength: '150/0.5mg', form: 'Capsule', mfr: 'Square Pharma', cat: 'Vitamins', rx: false, strips: 5, tabs: 10, basePrice: 0.06, safety: 160 },
  { generic: 'Mecobalamin', brand: 'Neuro-B', strength: '500mcg', form: 'Tablet', mfr: 'Square Pharma', cat: 'Vitamins', rx: false, strips: 5, tabs: 10, basePrice: 0.13, safety: 150 },
  { generic: 'Ascorbic Acid', brand: 'Ceevit', strength: '250mg', form: 'Chewable Tab', mfr: 'Square Pharma', cat: 'Vitamins', rx: false, strips: 10, tabs: 10, basePrice: 0.03, safety: 300 },
  { generic: 'Zinc Sulfate', brand: 'Zis', strength: '20mg', form: 'Tablet', mfr: 'Incepta Pharma', cat: 'Vitamins', rx: false, strips: 10, tabs: 10, basePrice: 0.03, safety: 220 },
  { generic: 'Sertraline', brand: 'Seralin', strength: '50mg', form: 'Tablet', mfr: 'Incepta Pharma', cat: 'Neurology', rx: true, strips: 3, tabs: 10, basePrice: 0.15, safety: 80 },
];

export function createInitialSeedState(): PreviewDatabaseState {
  const businessDate = '2026-11-26';

  const users: UserAccount[] = [
    { id: 'USR-ADMIN', username: 'admin', fullName: 'Dr. Tariq Hasan', role: 'SUPER_ADMIN', branchId: null, active: true },
    { id: 'USR-HO', username: 'ho.manager', fullName: 'Nadia Karim', role: 'HEAD_OFFICE_MANAGER', branchId: null, active: true },
    { id: 'USR-BM1', username: 'bm.dhaka', fullName: 'Rafiqul Islam', role: 'BRANCH_MANAGER', branchId: 'BR-001', active: true },
    { id: 'USR-BM2', username: 'bm.ctg', fullName: 'Farhana Chowdhury', role: 'BRANCH_MANAGER', branchId: 'BR-002', active: true },
    { id: 'USR-BM3', username: 'bm.syl', fullName: 'Mahmudul Haque', role: 'BRANCH_MANAGER', branchId: 'BR-003', active: true },
    { id: 'USR-PH1', username: 'cashier1', fullName: 'Sadia Afrin (RPh)', role: 'PHARMACIST_CASHIER', branchId: 'BR-001', active: true },
    { id: 'USR-PH2', username: 'cashier2', fullName: 'Tanvir Ahmed (RPh)', role: 'PHARMACIST_CASHIER', branchId: 'BR-002', active: true },
    { id: 'USR-PH3', username: 'cashier3', fullName: 'Mehedi Hasan (RPh)', role: 'PHARMACIST_CASHIER', branchId: 'BR-003', active: true },
  ];

  const branches: Branch[] = [
    {
      id: 'BR-001',
      code: 'DHK-01',
      name: 'Dhaka Central Metro',
      regionCode: 'REG-DHK',
      city: 'Dhaka',
      address: '42 Dhanmondi Road 27, Dhaka 1209',
      connectionState: 'ONLINE',
      lastSyncAt: '2026-11-26T08:15:00Z',
      lastAckClock: 42,
      catalogueVersion: 14,
    },
    {
      id: 'BR-002',
      code: 'CTG-02',
      name: 'Chattogram Port Medical',
      regionCode: 'REG-CTG',
      city: 'Chattogram',
      address: '118 Agrabad Commercial Area, Chattogram',
      connectionState: 'ONLINE',
      lastSyncAt: '2026-11-26T08:12:00Z',
      lastAckClock: 31,
      catalogueVersion: 14,
    },
    {
      id: 'BR-003',
      code: 'SYL-03',
      name: 'Sylhet Regional Care',
      regionCode: 'REG-SYL',
      city: 'Sylhet',
      address: '19 Zindabazar Medical Lane, Sylhet',
      connectionState: 'OFFLINE',
      lastSyncAt: '2026-11-26T03:40:00Z',
      lastAckClock: 18,
      catalogueVersion: 13,
    },
  ];

  const suppliers: Supplier[] = [
    { id: 'SUP-01', name: 'Square Distribution Network', leadTimeDays: 3, contactEmail: 'orders@squaredist.example' },
    { id: 'SUP-02', name: 'Incepta Supply Chain', leadTimeDays: 4, contactEmail: 'supply@incepta.example' },
    { id: 'SUP-03', name: 'Beximco Medical Logistics', leadTimeDays: 5, contactEmail: 'logistics@beximco.example' },
    { id: 'SUP-04', name: 'Renata Cold-Chain Direct', leadTimeDays: 6, contactEmail: 'dispatch@renata.example' },
    { id: 'SUP-05', name: 'Global Rx Importers', leadTimeDays: 10, contactEmail: 'imports@globalrx.example' },
    { id: 'SUP-06', name: 'Bengal Healthcare Wholesale', leadTimeDays: 4, contactEmail: 'wholesale@bengalhc.example' },
  ];

  const medicines: Medicine[] = MEDICINE_CATALOG_SEED.map((m, idx) => {
    const num = String(idx + 1).padStart(3, '0');
    return {
      id: `MED-${num}`,
      sku: `PS-${m.cat.slice(0, 3).toUpperCase()}-${num}`,
      barcode: `890123456${String(idx + 1).padStart(4, '0')}`,
      genericName: m.generic,
      brandName: m.brand,
      strength: m.strength,
      dosageForm: m.form,
      manufacturer: m.mfr,
      category: m.cat,
      prescriptionOnly: m.rx,
      active: true,
      stripsPerBox: m.strips,
      tabletsPerStrip: m.tabs,
      baseUnitName: m.form === 'Capsule' ? 'Capsule' : 'Tablet',
      safetyStockUnits: m.safety,
      preferredSupplierId: suppliers[idx % suppliers.length].id,
      catalogueVersion: 14,
    };
  });

  const regionalPrices: RegionalPrice[] = [];
  for (const med of medicines) {
    const seed = MEDICINE_CATALOG_SEED[Number(med.id.split('-')[1]) - 1];
    regionalPrices.push(
      { id: `RP-${med.id}-DHK`, medicineId: med.id, regionCode: 'REG-DHK', unitPriceBase: seed.basePrice, version: 14, effectiveFrom: '2026-11-01T00:00:00Z' },
      { id: `RP-${med.id}-CTG`, medicineId: med.id, regionCode: 'REG-CTG', unitPriceBase: Number((seed.basePrice * 1.03).toFixed(2)), version: 14, effectiveFrom: '2026-11-01T00:00:00Z' },
      { id: `RP-${med.id}-SYL`, medicineId: med.id, regionCode: 'REG-SYL', unitPriceBase: Number((seed.basePrice * 1.05).toFixed(2)), version: 13, effectiveFrom: '2026-10-15T00:00:00Z' }
    );
  }

  const batches: Batch[] = [];
  let batchSeq = 1;
  for (const branch of branches) {
    for (let i = 0; i < medicines.length; i++) {
      const med = medicines[i];
      const rp = regionalPrices.find((p) => p.medicineId === med.id && p.regionCode === branch.regionCode)!;
      const supId = med.preferredSupplierId;

      // Primary healthy batch for every medicine at every branch
      const isLowStock = (branch.id === 'BR-001' && i % 9 === 0) || (branch.id === 'BR-002' && i % 11 === 0);
      const isExpiringSoon = i % 7 === 0;
      const expiryPrimary = isExpiringSoon ? '2027-01-18' : '2028-04-30';
      const qtyPrimary = isLowStock ? Math.max(15, Math.floor(med.safetyStockUnits * 0.45)) : 320 + ((i * 37) % 450);

      batches.push({
        id: `BAT-${String(batchSeq++).padStart(4, '0')}`,
        batchNumber: `${med.sku.slice(3, 6)}-26${String((i % 9) + 1).padStart(2, '0')}A`,
        medicineId: med.id,
        branchId: branch.id,
        supplierId: supId,
        manufacturingDate: '2026-01-15',
        expiryDate: expiryPrimary,
        receivedBaseUnits: qtyPrimary + 120,
        availableBaseUnits: qtyPrimary,
        purchasePriceBase: Number((rp.unitPriceBase * 0.68).toFixed(2)),
        sellingPriceBase: rp.unitPriceBase,
        status: 'ACTIVE',
      });

      // Secondary batch for FEFO split demonstration on first 18 medicines
      if (i < 18) {
        batches.push({
          id: `BAT-${String(batchSeq++).padStart(4, '0')}`,
          batchNumber: `${med.sku.slice(3, 6)}-26${String((i % 9) + 1).padStart(2, '0')}B`,
          medicineId: med.id,
          branchId: branch.id,
          supplierId: supId,
          manufacturingDate: '2026-06-10',
          expiryDate: '2028-11-20',
          receivedBaseUnits: 400,
          availableBaseUnits: 400,
          purchasePriceBase: Number((rp.unitPriceBase * 0.68).toFixed(2)),
          sellingPriceBase: rp.unitPriceBase,
          status: 'ACTIVE',
        });
      }
    }
  }

  // Inject specific safety test batches: Expired, Expiring < 90d, Quarantined, Recalled
  batches.push(
    {
      id: 'BAT-EXP-001',
      batchNumber: 'NAP-2401E',
      medicineId: 'MED-007',
      branchId: 'BR-001',
      supplierId: 'SUP-03',
      manufacturingDate: '2024-01-10',
      expiryDate: '2026-10-15',
      receivedBaseUnits: 200,
      availableBaseUnits: 80,
      purchasePriceBase: 0.02,
      sellingPriceBase: 0.04,
      status: 'EXPIRED',
    },
    {
      id: 'BAT-EXP-002',
      batchNumber: 'OMP-2409E',
      medicineId: 'MED-032',
      branchId: 'BR-002',
      supplierId: 'SUP-01',
      manufacturingDate: '2024-09-01',
      expiryDate: '2026-11-10',
      receivedBaseUnits: 150,
      availableBaseUnits: 45,
      purchasePriceBase: 0.04,
      sellingPriceBase: 0.06,
      status: 'EXPIRED',
    },
    {
      id: 'BAT-QUA-001',
      batchNumber: 'AML-2603Q',
      medicineId: 'MED-019',
      branchId: 'BR-001',
      supplierId: 'SUP-03',
      manufacturingDate: '2026-03-01',
      expiryDate: '2027-08-30',
      receivedBaseUnits: 180,
      availableBaseUnits: 180,
      purchasePriceBase: 0.05,
      sellingPriceBase: 0.08,
      status: 'QUARANTINED',
    },
    {
      id: 'BAT-REC-001',
      batchNumber: 'AZT-2604R',
      medicineId: 'MED-002',
      branchId: 'BR-001',
      supplierId: 'SUP-02',
      manufacturingDate: '2026-04-01',
      expiryDate: '2027-10-30',
      receivedBaseUnits: 120,
      availableBaseUnits: 72,
      purchasePriceBase: 0.30,
      sellingPriceBase: 0.48,
      status: 'RECALLED',
      recalledAt: '2026-11-24T09:00:00Z',
    },
    {
      id: 'BAT-REC-002',
      batchNumber: 'AZT-2604R',
      medicineId: 'MED-002',
      branchId: 'BR-003',
      supplierId: 'SUP-02',
      manufacturingDate: '2026-04-01',
      expiryDate: '2027-10-30',
      receivedBaseUnits: 90,
      availableBaseUnits: 54,
      purchasePriceBase: 0.31,
      sellingPriceBase: 0.50,
      status: 'ACTIVE', // BR-003 is offline and hasn't synced the recall yet!
    }
  );

  // Realistic 30-day sales history across 3 branches
  const sales: Sale[] = [];
  const prescriptions: PrescriptionRecord[] = [];
  const samplePatients = [
    'Amina Rahman', 'Kamrul Hasan', 'Nusrat Jahan', 'Shafiqul Alam',
    'Tahmina Akter', 'Zahirul Islam', 'Rubina Yasmin', 'Imran Hossain',
  ];

  for (let dayOffset = 0; dayOffset < 28; dayOffset++) {
    const dayDate = new Date('2026-11-26T10:30:00Z');
    dayDate.setUTCDate(dayDate.getUTCDate() - dayOffset);
    const iso = dayDate.toISOString();

    for (let bIdx = 0; bIdx < branches.length; bIdx++) {
      const br = branches[bIdx];
      const med = medicines[(dayOffset * 3 + bIdx) % 25];
      const batch = batches.find((bt) => bt.branchId === br.id && bt.medicineId === med.id && bt.status === 'ACTIVE')!;
      const qtyUnits = 2;
      const baseDeducted = qtyUnits * med.tabletsPerStrip;
      const total = Number((baseDeducted * batch.sellingPriceBase).toFixed(2));
      const saleId = `SALE-${br.code}-${String(dayOffset + 1).padStart(3, '0')}`;
      let rxId: string | undefined;

      if (med.prescriptionOnly) {
        rxId = `RX-${saleId}`;
        prescriptions.push({
          id: rxId,
          saleId,
          branchId: br.id,
          prescriberRegNumber: `BMDC-${41200 + dayOffset * 7 + bIdx}`,
          patientName: samplePatients[(dayOffset + bIdx) % samplePatients.length],
          prescriptionDate: iso.slice(0, 10),
          recordedAt: iso,
        });
      }

      sales.push({
        id: saleId,
        idempotencyKey: `SEED-${saleId}`,
        branchId: br.id,
        cashierId: `USR-PH${bIdx + 1}`,
        cashierName: users.find((u) => u.id === `USR-PH${bIdx + 1}`)!.fullName,
        items: [
          {
            medicineId: med.id,
            medicineName: `${med.brandName} (${med.strength})`,
            unitSold: 'STRIP',
            quantityInUnit: qtyUnits,
            baseUnitsDeducted: baseDeducted,
            unitPriceBase: batch.sellingPriceBase,
            lineTotal: total,
            allocations: [{ batchId: batch.id, batchNumber: batch.batchNumber, allocatedBaseUnits: baseDeducted }],
          },
        ],
        subtotalAmount: total,
        discountAmount: 0,
        totalAmount: total,
        paymentMethod: dayOffset % 3 === 0 ? 'CARD' : 'CASH',
        prescriptionId: rxId,
        soldAt: iso,
        synced: !(br.id === 'BR-003' && dayOffset === 0),
      });
    }
  }

  const transfers: StockTransfer[] = [
    {
      id: 'TRF-1001',
      fromBranchId: 'BR-002',
      toBranchId: 'BR-001',
      medicineId: 'MED-001',
      batchId: batches.find((b) => b.branchId === 'BR-002' && b.medicineId === 'MED-001')!.id,
      batchNumber: 'ANT-2601A',
      dispatchedBaseUnits: 120,
      receivedBaseUnits: null,
      status: 'IN_TRANSIT',
      dispatchedAt: '2026-11-25T14:20:00Z',
      receivedAt: null,
      hasDiscrepancy: false,
    },
    {
      id: 'TRF-1002',
      fromBranchId: 'BR-001',
      toBranchId: 'BR-002',
      medicineId: 'MED-013',
      batchId: batches.find((b) => b.branchId === 'BR-001' && b.medicineId === 'MED-013')!.id,
      batchNumber: 'ANT-2604A',
      dispatchedBaseUnits: 200,
      receivedBaseUnits: 192,
      status: 'RECEIVED',
      dispatchedAt: '2026-11-22T09:00:00Z',
      receivedAt: '2026-11-23T16:45:00Z',
      hasDiscrepancy: true,
    },
    {
      id: 'TRF-1003',
      fromBranchId: 'BR-002',
      toBranchId: 'BR-003',
      medicineId: 'MED-026',
      batchId: batches.find((b) => b.branchId === 'BR-002' && b.medicineId === 'MED-026')!.id,
      batchNumber: 'RES-2608A',
      dispatchedBaseUnits: 100,
      receivedBaseUnits: null,
      status: 'DRAFT',
      dispatchedAt: null,
      receivedAt: null,
      hasDiscrepancy: false,
    },
  ];

  const recalls: MedicineRecall[] = [
    {
      id: 'RCL-2026-01',
      batchNumber: 'AZT-2604R',
      medicineId: 'MED-002',
      reason: 'Dissolution profile variance detected in stability lot AZT-2604R',
      officialRecallAt: '2026-11-24T09:00:00Z',
      acknowledgedBranchIds: ['BR-001'],
      postRecallSalesCount: 1,
    },
  ];

  const outbox: SyncOperation[] = [
    {
      operationId: 'OP-SYL-019',
      branchId: 'BR-003',
      deviceId: 'POS-BR003-01',
      operationType: 'SALE_COMPLETED',
      entityId: 'SALE-SYL-03-001',
      payload: { totalAmount: 9.6, medicineId: 'MED-002', batchNumber: 'AZT-2604R' },
      logicalClock: 19,
      createdAt: '2026-11-26T05:10:00Z',
      schemaVersion: 1,
      status: 'PENDING',
      retryCount: 2,
      lastError: 'Connection timeout to Head Office (Branch offline)',
    },
    {
      operationId: 'OP-SYL-020',
      branchId: 'BR-003',
      deviceId: 'POS-BR003-01',
      operationType: 'STOCK_ADJUSTED',
      entityId: 'BAT-0112',
      payload: { deltaUnits: -4, reason: 'Broken blister strip' },
      logicalClock: 20,
      createdAt: '2026-11-26T06:45:00Z',
      schemaVersion: 1,
      status: 'PENDING',
      retryCount: 1,
      lastError: 'Awaiting branch reconnection',
    },
  ];

  const centralOperations: SyncOperation[] = [
    {
      operationId: 'OP-DHK-042',
      branchId: 'BR-001',
      deviceId: 'POS-BR001-01',
      operationType: 'SALE_COMPLETED',
      entityId: 'SALE-DHK-01-001',
      payload: { totalAmount: 10.08 },
      logicalClock: 42,
      createdAt: '2026-11-26T08:14:22Z',
      schemaVersion: 1,
      status: 'ACKNOWLEDGED',
      retryCount: 0,
      serverAckSequence: 1042,
    },
    {
      operationId: 'OP-CTG-031',
      branchId: 'BR-002',
      deviceId: 'POS-BR002-01',
      operationType: 'TRANSFER_RECEIVED',
      entityId: 'TRF-1002',
      payload: { dispatched: 200, received: 192 },
      logicalClock: 31,
      createdAt: '2026-11-23T16:45:00Z',
      schemaVersion: 1,
      status: 'CONFLICT_FLAGGED',
      retryCount: 0,
      serverAckSequence: 1031,
    },
  ];

  const conflicts: SyncConflict[] = [
    {
      id: 'CNF-001',
      branchId: 'BR-003',
      operationId: 'OP-SYL-014',
      conflictType: 'OUTDATED_PRICE',
      resolutionStrategy: 'OutdatedPricePreservePaidStrategy',
      detail: 'Sold Cefuroxime 500mg at cached v13 price ($0.65) after central v14 update ($0.72). Preserved paid amount; logged variance.',
      varianceAmount: 0.98,
      resolved: false,
      createdAt: '2026-11-25T17:12:00Z',
    },
    {
      id: 'CNF-002',
      branchId: 'BR-002',
      operationId: 'OP-CTG-031',
      conflictType: 'TRANSFER_QUANTITY_DISCREPANCY',
      resolutionStrategy: 'TransferDiscrepancyAuditStrategy',
      detail: 'Transfer TRF-1002 dispatched 200 units from Dhaka Central, received 192 units at Chattogram (-8 units damaged in transit).',
      varianceAmount: -8,
      resolved: false,
      createdAt: '2026-11-23T16:45:00Z',
    },
  ];

  const stockCountTasks: StockCountTask[] = [
    {
      id: 'SCT-001',
      branchId: 'BR-002',
      medicineId: 'MED-013',
      batchId: 'TRF-1002-BAT',
      reason: 'Verify 8-unit transit discrepancy on Transfer TRF-1002',
      status: 'OPEN',
      createdAt: '2026-11-23T16:46:00Z',
    },
  ];

  const centralUpdates: CentralUpdateMessage[] = [
    {
      eventId: 'EVT-014',
      catalogueVersion: 14,
      type: 'BATCH_RECALL',
      summary: 'Class II Recall issued for Azithromycin 500mg Batch AZT-2604R',
      publishedAt: '2026-11-24T09:00:00Z',
      payload: { batchNumber: 'AZT-2604R', medicineId: 'MED-002' },
    },
    {
      eventId: 'EVT-013',
      catalogueVersion: 14,
      type: 'PRICE_UPDATE',
      summary: 'Regional price schedule v14 published for REG-DHK & REG-CTG',
      publishedAt: '2026-11-25T06:00:00Z',
      payload: { regionCode: 'REG-DHK' },
    },
  ];

  const auditLogs: AuditLogEntry[] = [
    {
      id: 'AUD-001',
      actorId: 'USR-HO',
      actorName: 'Nadia Karim',
      branchId: null,
      action: 'RECALL_ISSUED',
      entityType: 'MedicineRecall',
      entityId: 'RCL-2026-01',
      summary: 'Issued batch recall for AZT-2604R (Azithromycin 500mg)',
      createdAt: '2026-11-24T09:00:00Z',
    },
    {
      id: 'AUD-002',
      actorId: 'USR-BM1',
      actorName: 'Rafiqul Islam',
      branchId: 'BR-001',
      action: 'BATCH_QUARANTINED',
      entityType: 'Batch',
      entityId: 'BAT-QUA-001',
      summary: 'Quarantined Amlodipine 5mg Batch AML-2603Q pending blister inspection',
      createdAt: '2026-11-25T11:20:00Z',
    },
  ];

  return {
    businessDate,
    catalogueVersion: 14,
    users,
    branches,
    suppliers,
    medicines,
    regionalPrices,
    batches,
    sales,
    prescriptions,
    transfers,
    recalls,
    outbox,
    centralOperations,
    conflicts,
    stockCountTasks,
    centralUpdates,
    auditLogs,
    branchLogicalClocks: {
      'BR-001': 43,
      'BR-002': 32,
      'BR-003': 21,
    },
  };
}
