import { useMemo, useState } from 'react';
import type { Batch, Medicine, Sale, UnitType } from '../types/pharma';
import {
  allocateFefoBatches,
  isBatchEligibleForSale,
  roundCurrency,
  toBaseUnits,
  validatePrescription,
} from '../utils/pharmaEngine';
import { apiClient } from '../services/apiClient';

export interface PosCartItem {
  medicine: Medicine;
  unitSold: UnitType;
  quantityInUnit: number;
  unitPriceBase: number;
}

export function usePosViewModel(params: {
  branchId: string;
  medicines: Medicine[];
  batches: Batch[];
  businessDate: string;
  onSaleSuccess: () => void;
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [cart, setCart] = useState<PosCartItem[]>([]);
  const [discountAmount, setDiscountAmount] = useState<number>(0);
  const [paymentMethod, setPaymentMethod] = useState<'CASH' | 'CARD' | 'MOBILE_PAY'>('CASH');
  const [prescriberRegNumber, setPrescriberRegNumber] = useState('');
  const [patientName, setPatientName] = useState('');
  const [prescriptionDate, setPrescriptionDate] = useState(params.businessDate);
  const [checkoutKey, setCheckoutKey] = useState(() => `CHK-${Date.now()}`);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lastReceipt, setLastReceipt] = useState<Sale | null>(null);

  const branchBatches = useMemo(
    () => params.batches.filter((b) => b.branchId === params.branchId),
    [params.batches, params.branchId]
  );

  const categories = useMemo(
    () => ['ALL', ...Array.from(new Set(params.medicines.map((m) => m.category)))],
    [params.medicines]
  );

  const getEligibleStock = (medicineId: string) =>
    branchBatches
      .filter((b) => b.medicineId === medicineId && isBatchEligibleForSale(b, params.businessDate))
      .reduce((sum, b) => sum + b.availableBaseUnits, 0);

  const getUnitPriceBase = (medicineId: string) => {
    const active = branchBatches.find(
      (b) => b.medicineId === medicineId && isBatchEligibleForSale(b, params.businessDate)
    );
    const anyBatch = branchBatches.find((b) => b.medicineId === medicineId);
    return active?.sellingPriceBase ?? anyBatch?.sellingPriceBase ?? 0.1;
  };

  const filteredMedicines = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return params.medicines.filter((m) => {
      if (selectedCategory !== 'ALL' && m.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        m.brandName.toLowerCase().includes(q) ||
        m.genericName.toLowerCase().includes(q) ||
        m.barcode.toLowerCase().includes(q) ||
        m.sku.toLowerCase().includes(q)
      );
    });
  }, [params.medicines, searchQuery, selectedCategory]);

  const addMedicineToCart = (med: Medicine, unit: UnitType = 'STRIP') => {
    setErrorMsg(null);
    const price = getUnitPriceBase(med.id);
    setCart((prev) => {
      const existing = prev.find((c) => c.medicine.id === med.id && c.unitSold === unit);
      if (existing) {
        return prev.map((c) =>
          c.medicine.id === med.id && c.unitSold === unit
            ? { ...c, quantityInUnit: c.quantityInUnit + 1 }
            : c
        );
      }
      return [...prev, { medicine: med, unitSold: unit, quantityInUnit: 1, unitPriceBase: price }];
    });
  };

  const handleBarcodeScan = (rawBarcode: string): boolean => {
    const cleaned = rawBarcode.replace(/[\r\n\t\s]+/g, '').trim();
    const match = params.medicines.find((m) => m.barcode === cleaned || m.sku.toLowerCase() === cleaned.toLowerCase());
    if (match) {
      addMedicineToCart(match, 'STRIP');
      setSearchQuery('');
      return true;
    }
    return false;
  };

  const updateCartItem = (medicineId: string, unitSold: UnitType, newUnit: UnitType, qty: number) => {
    setErrorMsg(null);
    if (qty <= 0) {
      setCart((prev) => prev.filter((c) => !(c.medicine.id === medicineId && c.unitSold === unitSold)));
      return;
    }
    setCart((prev) =>
      prev.map((c) =>
        c.medicine.id === medicineId && c.unitSold === unitSold
          ? { ...c, unitSold: newUnit, quantityInUnit: qty }
          : c
      )
    );
  };

  const removeFromCart = (medicineId: string, unitSold: UnitType) => {
    setCart((prev) => prev.filter((c) => !(c.medicine.id === medicineId && c.unitSold === unitSold)));
  };

  // Revalidate cart lines in real time (catches recalls or insufficient stock immediately)
  const cartPreview = useMemo(() => {
    return cart.map((item) => {
      const baseUnits = toBaseUnits(item.medicine, item.unitSold, item.quantityInUnit);
      const medBatches = branchBatches.filter((b) => b.medicineId === item.medicine.id);
      let allocations = [] as ReturnType<typeof allocateFefoBatches>;
      let lineError: string | null = null;
      try {
        allocations = allocateFefoBatches(medBatches, baseUnits, params.businessDate);
      } catch (e) {
        lineError = e instanceof Error ? e.message : 'Stock unavailable';
      }
      return {
        ...item,
        baseUnits,
        lineTotal: roundCurrency(baseUnits * item.unitPriceBase),
        allocations,
        lineError,
      };
    });
  }, [cart, branchBatches, params.businessDate]);

  const requiresPrescription = cart.some((c) => c.medicine.prescriptionOnly);
  const subtotal = roundCurrency(cartPreview.reduce((s, c) => s + c.lineTotal, 0));
  const total = Math.max(0, roundCurrency(subtotal - discountAmount));

  const submitCheckout = async () => {
    if (isSubmitting || cart.length === 0) return;
    setErrorMsg(null);

    try {
      if (requiresPrescription) {
        validatePrescription(
          true,
          { prescriberRegNumber, patientName, prescriptionDate },
          params.businessDate
        );
      }
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : 'Invalid prescription information');
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await apiClient.checkoutSale(params.branchId, {
        idempotencyKey: checkoutKey,
        items: cart.map((c) => ({
          medicineId: c.medicine.id,
          unitSold: c.unitSold,
          quantityInUnit: c.quantityInUnit,
        })),
        discountAmount,
        paymentMethod,
        prescription: requiresPrescription
          ? { prescriberRegNumber, patientName, prescriptionDate }
          : undefined,
      });
      setLastReceipt(result.sale);
      setCart([]);
      setDiscountAmount(0);
      setPrescriberRegNumber('');
      setPatientName('');
      setCheckoutKey(`CHK-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`);
      params.onSaleSuccess();
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : 'Checkout failed');
    } finally {
      setIsSubmitting(false);
    }
  };

  return {
    searchQuery,
    setSearchQuery,
    selectedCategory,
    setSelectedCategory,
    categories,
    filteredMedicines,
    getEligibleStock,
    getUnitPriceBase,
    cartPreview,
    requiresPrescription,
    subtotal,
    discountAmount,
    setDiscountAmount,
    total,
    paymentMethod,
    setPaymentMethod,
    prescriberRegNumber,
    setPrescriberRegNumber,
    patientName,
    setPatientName,
    prescriptionDate,
    setPrescriptionDate,
    addMedicineToCart,
    handleBarcodeScan,
    updateCartItem,
    removeFromCart,
    submitCheckout,
    isSubmitting,
    errorMsg,
    lastReceipt,
    setLastReceipt,
  };
}
