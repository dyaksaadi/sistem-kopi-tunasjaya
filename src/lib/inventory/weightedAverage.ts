/**
 * Perhitungan Harga Beli Rata-Rata Tertimbang (Moving Weighted Average Cost)
 * Sesuai spesifikasi FR-1.1 PRD UD. Tunas Jaya.
 */

export interface InventoryItemState {
  totalQuantityKg: number;
  averageCostPerKg: number;
}

export function calculateWeightedAverageCost(
  existingQtyKg: number,
  existingAvgCost: number,
  newPurchaseQtyKg: number,
  newPurchasePricePerKg: number
): InventoryItemState {
  const totalQuantityKg = existingQtyKg + newPurchaseQtyKg;
  if (totalQuantityKg <= 0) {
    return { totalQuantityKg: 0, averageCostPerKg: 0 };
  }

  const existingTotalValue = existingQtyKg * existingAvgCost;
  const newPurchaseTotalValue = newPurchaseQtyKg * newPurchasePricePerKg;
  const averageCostPerKg = (existingTotalValue + newPurchaseTotalValue) / totalQuantityKg;

  return {
    totalQuantityKg,
    averageCostPerKg,
  };
}

// ---- FR-1.1: Replay mutasi stok per tahap (harga beli rata-rata tertimbang) ----

export type StockStage = 'WET' | 'DRYING' | 'GREEN_BEAN';
export type StockEventKind =
  | 'purchase' // pembelian: masuk, harga = harga beli
  | 'process_in' // proses: masuk ke tahap tujuan, harga = costPerKg (biaya terbawa)
  | 'process_out' // proses: keluar dari tahap asal (tidak mengubah rata-rata)
  | 'sale' // penjualan: keluar (tidak mengubah rata-rata)
  | 'production'; // produksi bubuk: green bean keluar (tidak mengubah rata-rata)

export interface StockEvent {
  date: Date | string;
  kind: StockEventKind;
  stage: StockStage;
  qtyKg: number;
  costPerKg?: number; // wajib untuk kind purchase / process_in
}

export interface StockState {
  qtyKg: number;
  avgCostPerKg: number;
  totalValue: number;
}

// Urutan pada tanggal yang sama: masuk dulu (pembelian & proses masuk), baru keluar.
const KIND_ORDER: Record<StockEventKind, number> = {
  purchase: 0,
  process_in: 1,
  process_out: 2,
  sale: 3,
  production: 4
};

/**
 * Replay daftar mutasi satu tahap secara chronologis.
 * FR-1.1: pembelian & proses masuk mengubah rata-rata tertimbang;
 * proses keluar, penjualan, dan produksi TIDAK mengubah rata-rata.
 * `until` membatasi replay sampai tanggal tertentu (untuk hitung harga pokok saat transaksi lama).
 */
export function replayStock(events: StockEvent[], until?: Date): StockState {
  const ordered = events
    .filter((e) => !until || new Date(e.date) <= until)
    .slice()
    .sort(
      (a, b) =>
        new Date(a.date).getTime() - new Date(b.date).getTime() ||
        KIND_ORDER[a.kind] - KIND_ORDER[b.kind]
    );

  let qtyKg = 0;
  let avgCostPerKg = 0;

  for (const e of ordered) {
    if (e.kind === 'purchase' || e.kind === 'process_in') {
      const r = calculateWeightedAverageCost(qtyKg, avgCostPerKg, e.qtyKg, e.costPerKg ?? 0);
      qtyKg = r.totalQuantityKg;
      avgCostPerKg = r.averageCostPerKg;
    } else {
      qtyKg = Math.max(0, qtyKg - e.qtyKg);
    }
  }

  return {
    qtyKg,
    avgCostPerKg: qtyKg > 0 ? avgCostPerKg : 0,
    totalValue: qtyKg * (qtyKg > 0 ? avgCostPerKg : 0)
  };
}

/**
 * Perhitungan Susut (Shrinkage) saat Proses Perpindahan Tahap
 * Cth: Kopi Basah (Wet) -> Kopi Jemur (Drying) -> Green Bean
 */
export function calculateProcessShrinkage(
  inputKg: number,
  outputKg: number,
  currentAvgCostPerKg: number
): { shrinkageKg: number; shrinkagePct: number; newCostPerKg: number } {
  const shrinkageKg = Math.max(0, inputKg - outputKg);
  const shrinkagePct = inputKg > 0 ? (shrinkageKg / inputKg) * 100 : 0;
  
  // Biaya terbawa: total nilai input didistribusikan ke output yang tersisa (susut menaikkan harga pokok per kg)
  const totalInputCost = inputKg * currentAvgCostPerKg;
  const newCostPerKg = outputKg > 0 ? totalInputCost / outputKg : 0;

  return {
    shrinkageKg,
    shrinkagePct,
    newCostPerKg,
  };
}
